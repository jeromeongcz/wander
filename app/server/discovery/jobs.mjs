// Story Discovery requests. One runs at a time, independently of the planning job. The provider is called exactly once
// per request: no retry and no switch of provider or model without the user.
import {randomUUID} from 'node:crypto';
import {CreativeError} from '../creative/providers.mjs';
import {exactRoute,routeFor} from '../creative/engine.mjs';
import {confirmKey,discoveryModes,researchProviders} from '../../shared/discovery.ts';
import {DiscoveryError} from './conversations.mjs';
import {readReply,replyPrompt,replySchema,researchSchema,storyReplySchema,storyResearchSchema,wantsStory} from './replies.mjs';

/** A chat reply is small. The planning limit of twenty minutes would be far too long to leave one running. */
const replyMinutes=5,researchMinutes=10;
const interrupted='The server stopped while this reply was being written. Your message was kept. Check provider usage before asking again.';

export function createDiscoveryJobs({store,publish,conversations,creative,adapters}){
  const {get,all,run,tx}=store;
  const active=new Map();
  const notice=(job,title,detail)=>run('INSERT INTO discovery_notices VALUES (?,?,?,?,?,0)',randomUUID(),job,title,detail,Date.now());
  const end=(job,state,stage,detail,title)=>{
    run('UPDATE discovery_jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',state,stage,detail,Date.now(),job);
    notice(job,title,detail);
  };

  async function write(job,route,conversation,mode,controller){
    const update=stage=>{run('UPDATE discovery_jobs SET stage=?,updated=? WHERE id=?',stage,Date.now(),job);publish();};
    const research=mode==='research',minutes=research?researchMinutes:replyMinutes;
    const deadline=AbortSignal.timeout(minutes*60_000),signal=AbortSignal.any([controller.signal,deadline]);
    try{
      exactRoute(await creative.catalog(route.provider),route);
      signal.throwIfAborted();
      update(research?'Searching the web with '+route.provider:'Waiting for '+route.provider);
      const history=conversations.messages(conversation),config=conversations.settings(conversation),full=wantsStory(history,config);
      // Full stories are several times longer than plain cards, so they get a larger output budget.
      const answer=await adapters[route.provider][research?'research':'generate'](route,replyPrompt(history,mode,config),
        full?(research?storyResearchSchema:storyReplySchema):(research?researchSchema:replySchema),route.provider==='OpenRouter Free'?(full?12000:4000):null,signal);
      // Keep the answer before reading it, so a paid reply is never lost to a later fault.
      run('UPDATE discovery_jobs SET result=?,result_meta=?,updated=? WHERE id=?',
        typeof answer.result==='string'?answer.result:JSON.stringify(answer.result??null),
        JSON.stringify({actualModel:answer.actualModel??null,actualReasoning:answer.actualReasoning??null,usage:answer.usage??null,...(research?{sources:answer.sources??[]}:{})}),Date.now(),job);
      signal.throwIfAborted();
      const reply=readReply(answer.result,research?{hits:answer.sources??[]}:{});
      // The first answer of an Intelligent Discovery holds no more ideas than were asked for.
      if(config&&history.length===1)reply.cards=reply.cards.slice(0,config.count);
      tx(()=>{
        conversations.addReply(conversation,reply,{origin:'ai',route,usage:answer.usage??null});
        end(job,'completed','Reply saved',reply.plain?'The answer was saved as text.':`${reply.cards.length} story idea${reply.cards.length===1?'':'s'} saved.`,'Story ideas ready');
      });
    }catch(error){
      const state=controller.signal.aborted?'cancelled':error.code==='limit'?'limit':'failed';
      const detail=state==='cancelled'?'Reply cancelled. Your message was kept.'
        :deadline.aborted?`${route.provider} was still writing after ${minutes} minutes, so WanderHub stopped it.`
        :error instanceof CreativeError?error.message:'The provider attempt failed. No fallback or automatic retry was used.';
      tx(()=>{
        if(state==='limit')run('INSERT OR REPLACE INTO creative_limits VALUES (?,?)',route.provider,Date.now());
        end(job,state,state==='limit'?'Usage limit reached':state==='cancelled'?'Cancelled':'Reply not saved',detail,
          state==='limit'?'Provider limit reached':state==='cancelled'?'Story reply cancelled':'Story reply failed');
      });
    }finally{active.delete(job);publish();}
  }

  return {
    /** Asks for a reply to the last message, which must not have one yet. */
    ask(conversation,body){
      const row=conversations.found(conversation);
      const mode=body.mode??'auto';
      if(!discoveryModes.includes(mode))throw new DiscoveryError(400,'Choose a supported mode.');
      const last=conversations.messages(conversation).at(-1);
      if(last?.role!=='user')throw new DiscoveryError(409,'This message already has a reply.');
      const route=routeFor(creative.routes(),'discovery');
      if(!route)throw new DiscoveryError(400,'Choose a default AI or a Story Discovery override in Settings first.');
      // No other provider or mode is used instead.
      if(mode==='research'&&!(researchProviders.includes(route.provider)&&typeof adapters[route.provider]?.research==='function'))
        throw new DiscoveryError(400,'Live research needs Claude Code. Choose it for Story Discovery in Settings, or use Copy Discovery Prompt with an assistant that can search.');
      if(get("SELECT 1 FROM discovery_jobs WHERE state='running'"))throw new DiscoveryError(409,'Another Story Discovery reply is still being written.');
      const key=confirmKey(route,mode);
      if(row.confirmed_route!==key&&body.confirmRoute!==key)throw new DiscoveryError(409,`Confirm sending this conversation to ${route.provider} · ${route.model}.`);
      const locked=get('SELECT 1 FROM creative_limits WHERE provider=?',route.provider);
      if(locked&&body.confirmLimit!==true)throw new DiscoveryError(429,'Provider is paused after a usage limit. Confirm a new attempt.');
      const job=randomUUID(),controller=new AbortController(),now=Date.now();
      tx(()=>{
        if(locked)run('DELETE FROM creative_limits WHERE provider=?',route.provider);
        run('UPDATE discovery_conversations SET confirmed_route=? WHERE id=?',key,conversation);
        run(`INSERT INTO discovery_jobs(id,conversation_id,message_id,state,stage,route,mode,created,updated)
          VALUES (?,?,?,'running','Checking provider',?,?,?,?)`,job,conversation,last.id,JSON.stringify(route),mode,now,now);
      });
      const state={controller};active.set(job,state);publish();
      state.promise=write(job,route,conversation,mode,controller);
      return {jobId:job};
    },
    cancel(job){const state=active.get(job);if(!state)return false;state.controller.abort();return true;},
    stats(){
      return {
        jobs:all('SELECT * FROM discovery_jobs ORDER BY created DESC LIMIT 50').map(j=>({id:j.id,scene_id:null,conversation_id:j.conversation_id,process:'discovery',name:'Story Discovery',
          state:j.state,stage:j.stage,route:JSON.parse(j.route),resultMeta:j.result_meta&&JSON.parse(j.result_meta),done:null,total:null,created:j.created,updated:j.updated,detail:j.detail})),
        notices:all('SELECT * FROM discovery_notices ORDER BY created DESC LIMIT 50'),
        unread:get('SELECT count(*) AS n FROM discovery_notices WHERE seen=0').n,
      };
    },
    mark(id){if(id)run('UPDATE discovery_notices SET seen=1 WHERE id=?',id);else run('UPDATE discovery_notices SET seen=1');},
    recover(){
      tx(()=>{for(const {id} of all("SELECT id FROM discovery_jobs WHERE state='running'"))end(id,'interrupted','Interrupted',interrupted,'Story reply interrupted');});
    },
    async close(){
      const running=[...active.values()];
      for(const state of running)state.controller.abort();
      await Promise.allSettled(running.map(state=>state.promise));
    },
  };
}
