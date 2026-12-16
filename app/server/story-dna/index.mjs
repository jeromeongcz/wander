// Story DNA: reusable storytelling profiles built from reference texts. A profile holds references; building it reads each new or
// changed reference once (cached by its text) and combines the readings into a numbered version. Versions are never overwritten.
import {createHash,randomUUID} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {CreativeError} from '../creative/providers.mjs';
import {exactRoute,routeFor} from '../creative/engine.mjs';
import {routeKey} from '../../shared/discovery.ts';
import {dnaLimits as limits} from '../../shared/story-dna.ts';
import {createReferenceMedia} from './media.mjs';
import {analysisPrompt,analysisSchema,analysisVersion,combinePrompt,combineSchema} from './prompts.mjs';

export class StoryDnaError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new StoryDnaError(status,message);};
const requestMinutes=5;
const hash=value=>createHash('sha256').update(value).digest('hex');
const keyOf=text=>hash(analysisVersion+'\0'+text);
const number=n=>n.toLocaleString('en-US');

// Text that is too long is refused, never shortened.
function line(value,what,max){
  if(typeof value!=='string'||!value.trim()||/[\x00-\x1f]/.test(value))fail(400,`Enter ${what}.`);
  if(value.trim().length>max)fail(400,`Keep ${what} under ${number(max)} characters.`);
  return value.trim();
}
function body(value,title){
  if(typeof value!=='string'||!value.trim()||value.includes('\0'))fail(400,`“${title}” has no text.`);
  const text=value.replace(/\r\n?/g,'\n').trim();
  if(text.length>limits.text)fail(400,`“${title}” is ${number(text.length)} characters. One reference can be up to ${number(limits.text)}. Split it into smaller references.`);
  return text;
}
function dnaText(value,list){
  if(typeof value!=='string'||!value.trim()||value.includes('\0'))fail(400,'Write the storytelling guidance first.');
  if(value.length>limits.guidance)fail(400,`Keep the guidance under ${number(limits.guidance)} characters.`);
  if(!Array.isArray(list)||list.some(x=>typeof x!=='string'||x.includes('\0')))fail(400,'The do-not-copy list must be lines of text.');
  const items=list.map(x=>x.trim()).filter(Boolean);
  if(items.length>limits.doNotCopy||items.some(x=>x.length>300))fail(400,`Keep the do-not-copy list to ${limits.doNotCopy} lines of up to 300 characters.`);
  return {guidance:value.trim(),doNotCopy:items};
}
function read(answer,schema){
  let value=answer;
  if(typeof value==='string')try{value=JSON.parse(value);}catch{value=null;}
  const ok=value&&typeof value==='object'&&Object.entries(schema.properties).every(([k,t])=>t.type==='array'
    ?Array.isArray(value[k])&&value[k].every(x=>typeof x==='string'):typeof value[k]==='string');
  if(!ok)throw new CreativeError(502,'The answer did not arrive in the expected form. Try again.','provider');
  return Object.fromEntries(Object.keys(schema.properties).map(k=>[k,value[k]]));
}

export async function createStoryDna({store,dir,publish,creative,adapters,recognizer,lock,limits:mediaLimits}){
  const {get,all,run,tx}=store;
  if(!get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='dna_profiles'")&&get('SELECT 1 FROM projects LIMIT 1')){
    const folder=join(dir,'db-backups');
    await mkdir(folder,{recursive:true,mode:0o700});
    await store.backup(join(folder,'before-story-dna-'+randomUUID()+'.sqlite'));
  }
  store.exec(`
    CREATE TABLE IF NOT EXISTS dna_profiles(
      id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', archived INTEGER NOT NULL DEFAULT 0,
      created INTEGER NOT NULL, updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS dna_references(
      id TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES dna_profiles(id), seq INTEGER NOT NULL,
      title TEXT NOT NULL, original TEXT NOT NULL, edited TEXT, excluded INTEGER NOT NULL DEFAULT 0, error TEXT, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS dna_analyses(key TEXT PRIMARY KEY, analysis TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS dna_revisions(
      id TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES dna_profiles(id), number INTEGER NOT NULL,
      guidance TEXT NOT NULL, do_not_copy TEXT NOT NULL, origin TEXT NOT NULL, fingerprint TEXT NOT NULL, created INTEGER NOT NULL,
      UNIQUE(profile_id,number)
    );
    CREATE TABLE IF NOT EXISTS dna_jobs(
      id TEXT PRIMARY KEY, profile_id TEXT NOT NULL REFERENCES dna_profiles(id), state TEXT NOT NULL, stage TEXT NOT NULL, route TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL, detail TEXT, usage TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_dna_job ON dna_jobs(state) WHERE state='running';
    CREATE TABLE IF NOT EXISTS dna_notices(
      id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES dna_jobs(id),
      title TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0
    );
  `);
  const media=createReferenceMedia({store,dir,recognizer,lock,limits:mediaLimits,publish,fail});
  const active=new Map();
  const found=id=>get('SELECT * FROM dna_profiles WHERE id=?',id)??fail(404,'Story DNA profile not found.');
  const reference=(id,ref)=>get('SELECT * FROM dna_references WHERE id=? AND profile_id=?',ref,id)??fail(404,'That reference is no longer in this profile.');
  const touch=id=>run('UPDATE dna_profiles SET updated=? WHERE id=?',Date.now(),id);
  const references=id=>all('SELECT * FROM dna_references WHERE profile_id=? ORDER BY seq',id);
  const included=id=>references(id).filter(r=>!r.excluded&&(r.edited??r.original)).map(r=>({...r,key:keyOf(r.edited??r.original)}));
  const fingerprint=id=>hash(JSON.stringify(included(id).map(r=>r.key).sort()));
  const analysisFor=key=>get('SELECT analysis FROM dna_analyses WHERE key=?',key)?.analysis;
  const current=id=>get('SELECT * FROM dna_revisions WHERE profile_id=? ORDER BY number DESC LIMIT 1',id);
  const lastJob=id=>get('SELECT id,state,stage,detail,done,total FROM dna_jobs WHERE profile_id=? ORDER BY created DESC,rowid DESC LIMIT 1',id)??null;
  const statusOf=(row,revision,job)=>row.archived?'archived':job?.state==='running'?'processing'
    :revision?(revision.fingerprint===fingerprint(row.id)?'ready':'needs-update'):job&&['failed','limit'].includes(job.state)?'failed':'draft';
  const addRevision=(id,{guidance,doNotCopy},origin,print)=>{
    run('INSERT INTO dna_revisions VALUES (?,?,(SELECT coalesce(max(number),0)+1 FROM dna_revisions WHERE profile_id=?),?,?,?,?,?)',
      randomUUID(),id,id,guidance,JSON.stringify(doNotCopy),origin,print,Date.now());
    touch(id);
  };
  const view=row=>({id:row.id,number:row.number,guidance:row.guidance,doNotCopy:JSON.parse(row.do_not_copy),origin:row.origin,created:row.created});
  /** Readings of texts that no profile holds any more are deleted with them. */
  const forgetUnused=()=>{
    const used=new Set(all('SELECT original,edited FROM dna_references').flatMap(r=>[keyOf(r.original),...(r.edited===null?[]:[keyOf(r.edited)])]));
    for(const {key} of all('SELECT key FROM dna_analyses'))if(!used.has(key))run('DELETE FROM dna_analyses WHERE key=?',key);
  };
  const notice=(job,title,detail)=>run('INSERT INTO dna_notices VALUES (?,?,?,?,?,0)',randomUUID(),job,title,detail,Date.now());
  const end=(job,state,stage,detail,title)=>{
    run('UPDATE dna_jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',state,stage,detail,Date.now(),job);
    notice(job,title,detail);
  };

  async function work(job,profile,route,todo,combine,controller){
    const stage=(text,done)=>{run('UPDATE dna_jobs SET stage=?,done=?,updated=? WHERE id=?',text,done,Date.now(),job);publish();};
    const used={input:0,output:0};
    const ask=async(prompt,schema)=>{
      const deadline=AbortSignal.timeout(requestMinutes*60_000);
      try{
        const answer=await adapters[route.provider].generate(route,prompt,schema,route.provider==='OpenRouter Free'?4000:null,AbortSignal.any([controller.signal,deadline]));
        used.input+=answer.usage?.input??0;used.output+=answer.usage?.output??0;
        run('UPDATE dna_jobs SET usage=? WHERE id=?',JSON.stringify(used),job);
        controller.signal.throwIfAborted();
        return read(answer.result,schema);
      }catch(error){
        if(deadline.aborted&&!controller.signal.aborted)throw new CreativeError(504,`${route.provider} was still writing after ${requestMinutes} minutes, so WanderHub stopped it.`,'timeout');
        throw error;
      }
    };
    const reason=error=>error instanceof CreativeError?error.message:'The provider attempt failed. No fallback or automatic retry was used.';
    try{
      exactRoute(await creative.catalog(route.provider),route);
      let done=0,failed=0;
      for(const [i,ref] of todo.entries()){
        controller.signal.throwIfAborted();
        stage(`Reading reference ${i+1} of ${todo.length}`,done);
        try{
          const analysis=await ask(analysisPrompt(ref.edited??ref.original),analysisSchema);
          tx(()=>{
            run('INSERT OR REPLACE INTO dna_analyses VALUES (?,?,?)',ref.key,JSON.stringify(analysis),Date.now());
            run('UPDATE dna_references SET error=NULL WHERE id=?',ref.id);
          });
        }catch(error){
          if(controller.signal.aborted||error.code==='limit')throw error;
          failed++;
          run('UPDATE dna_references SET error=? WHERE id=?',reason(error),ref.id);
        }
        done++;
      }
      const inputs=included(profile),missing=inputs.filter(r=>!analysisFor(r.key));
      if(failed)return end(job,'failed','Not finished',`${failed} reference${failed===1?'':'s'} could not be read. The others were kept. Retry ${failed===1?'it':'them'} to finish.`,'Story DNA not finished');
      if(missing.length||fingerprint(profile)!==combine.fingerprint)return end(job,'failed','Not applied','The references changed while this was running. Nothing was replaced. Build it again.','Story DNA not finished');
      stage('Combining into one profile',done);
      const result=await ask(combinePrompt(inputs.map(r=>JSON.parse(analysisFor(r.key)))),combineSchema);
      tx(()=>{
        if(fingerprint(profile)!==combine.fingerprint||(current(profile)?.id??null)!==combine.revision)
          return end(job,'failed','Not applied','The profile changed while this was running. Nothing was replaced. Build it again.','Story DNA not finished');
        const guidance=result.guidance.trim(),doNotCopy=result.doNotCopy.map(x=>x.trim()).filter(Boolean);
        if(!guidance)throw new CreativeError(502,'The answer had no guidance in it. Try again.','provider');
        addRevision(profile,{guidance,doNotCopy},'ai',combine.fingerprint);
        run('UPDATE dna_jobs SET done=total WHERE id=?',job);
        end(job,'completed','Profile saved',`Version ${current(profile).number} is ready.`,'Story DNA ready');
      });
    }catch(error){
      const state=controller.signal.aborted?'cancelled':error.code==='limit'?'limit':'failed';
      tx(()=>{
        if(state==='limit')run('INSERT OR REPLACE INTO creative_limits VALUES (?,?)',route.provider,Date.now());
        end(job,state,state==='limit'?'Usage limit reached':state==='cancelled'?'Cancelled':'Not finished',
          state==='cancelled'?'Cancelled. References that were already read are kept.':reason(error),
          state==='limit'?'Provider limit reached':state==='cancelled'?'Story DNA cancelled':'Story DNA not finished');
      });
    }finally{active.delete(job);publish();}
  }

  return {
    /** The newest finished DNA of a profile, for Intelligent Discovery, or null. */
    ready(id){
      const row=get('SELECT * FROM dna_profiles WHERE id=? AND archived=0',id),revision=row&&current(id);
      return revision?{id,name:row.name,version:revision.number,guidance:revision.guidance,doNotCopy:JSON.parse(revision.do_not_copy)}:null;
    },
    list(){
      return {profiles:all('SELECT * FROM dna_profiles ORDER BY archived,updated DESC,rowid DESC').map(row=>({id:row.id,name:row.name,description:row.description,
        references:get('SELECT count(*) AS n FROM dna_references WHERE profile_id=?',row.id).n,version:current(row.id)?.number??null,status:statusOf(row,current(row.id),lastJob(row.id))}))};
    },
    read(id){
      const row=found(id),revision=current(id),job=lastJob(id);
      return {id,name:row.name,description:row.description,status:statusOf(row,revision,job),job,
        references:references(id).map(r=>({id:r.id,title:r.title,text:r.edited??r.original,original:r.original,edited:r.edited!==null,excluded:!!r.excluded,error:r.error,analyzed:!!analysisFor(keyOf(r.edited??r.original)),media:media.view(r.id)})),
        revision:revision?view(revision):null,
        revisions:all('SELECT * FROM dna_revisions WHERE profile_id=? ORDER BY number DESC',id).map(view)};
    },
    create(input){
      const name=line(input.name,'a profile name',limits.name);
      const description=input.description?line(input.description,'a description',limits.description):'';
      const id=randomUUID(),now=Date.now();
      run('INSERT INTO dna_profiles(id,name,description,created,updated) VALUES (?,?,?,?,?)',id,name,description,now,now);
      return {id};
    },
    change(id,input){
      const row=found(id);
      const name=input.name===undefined?row.name:line(input.name,'a profile name',limits.name);
      const description=input.description===undefined?row.description:input.description===''?'':line(input.description,'a description',limits.description);
      run('UPDATE dna_profiles SET name=?,description=?,archived=?,updated=? WHERE id=?',name,description,input.archived===undefined?row.archived:input.archived?1:0,Date.now(),id);
      return {id};
    },
    remove(id){
      found(id);
      if(get("SELECT 1 FROM dna_jobs WHERE profile_id=? AND state='running'",id))fail(409,'This profile is being built. Cancel that before deleting it.');
      tx(()=>{
        media.forget(references(id).map(r=>r.id));
        run('DELETE FROM dna_notices WHERE job_id IN (SELECT id FROM dna_jobs WHERE profile_id=?)',id);
        for(const table of ['dna_jobs','dna_revisions','dna_references'])run(`DELETE FROM ${table} WHERE profile_id=?`,id);
        run('DELETE FROM dna_profiles WHERE id=?',id);
        forgetUnused();
      });
      media.sweep();
      return {id};
    },
    duplicate(id){
      const row=found(id),copy=randomUUID(),now=Date.now();
      tx(()=>{
        run('INSERT INTO dna_profiles(id,name,description,created,updated) VALUES (?,?,?,?,?)',copy,(row.name+' copy').slice(0,limits.name),row.description,now,now);
        for(const r of references(id)){const twin=randomUUID();run('INSERT INTO dna_references VALUES (?,?,?,?,?,?,?,NULL,?)',twin,copy,r.seq,r.title,r.original,r.edited,r.excluded,now);media.copy(r.id,twin);}
        const revision=current(id);
        if(revision)addRevision(copy,{guidance:revision.guidance,doNotCopy:JSON.parse(revision.do_not_copy)},revision.origin,revision.fingerprint);
      });
      return {id:copy};
    },
    addReferences(id,input){
      found(id);
      if(!Array.isArray(input.items)||!input.items.length)fail(400,'Add at least one reference.');
      const items=input.items.map(item=>{const title=line(item?.title,'a title for each reference',limits.title);return {title,text:body(item.text,title)};});
      if(references(id).length+items.length>limits.references)fail(400,`A profile can hold up to ${limits.references} references.`);
      tx(()=>{
        let seq=get('SELECT coalesce(max(seq),0) AS n FROM dna_references WHERE profile_id=?',id).n;
        for(const item of items)run('INSERT INTO dna_references(id,profile_id,seq,title,original,created) VALUES (?,?,?,?,?,?)',randomUUID(),id,++seq,item.title,item.text,Date.now());
        touch(id);
      });
      return {id};
    },
    upload(id,input){
      found(id);
      return media.upload(id,{...input,add:title=>{
        if(references(id).length>=limits.references)fail(400,`A profile can hold up to ${limits.references} references.`);
        const ref=randomUUID();
        run("INSERT INTO dna_references(id,profile_id,seq,title,original,created) VALUES (?,?,(SELECT coalesce(max(seq),0)+1 FROM dna_references WHERE profile_id=?),?,'',?)",ref,id,id,title,Date.now());
        touch(id);return ref;
      }});
    },
    transcribe(id,ref,input){return media.transcribe(ref,input,reference(id,ref).edited!==null);},
    cancelReference(id,ref){reference(id,ref);return media.cancel(ref);},
    deleteMedia(id,ref){reference(id,ref);return media.deleteFile(ref);},
    changeReference(id,ref,input){
      const row=reference(id,ref);
      const title=input.title===undefined?row.title:line(input.title,'a title',limits.title);
      let edited=row.edited;
      if(input.reset===true)edited=null;
      else if(input.text!==undefined){const text=body(input.text,title);edited=text===row.original?null:text;}
      run('UPDATE dna_references SET title=?,edited=?,excluded=?,error=CASE WHEN ?2 IS edited THEN error ELSE NULL END WHERE id=?',title,edited,input.excluded===undefined?row.excluded:input.excluded?1:0,ref);
      touch(id);
      return {id};
    },
    removeReference(id,ref){
      reference(id,ref);
      tx(()=>{media.forget([ref]);run('DELETE FROM dna_references WHERE id=?',ref);touch(id);forgetUnused();});
      media.sweep();
      return {id};
    },
    edit(id,input){
      found(id);
      const revision=current(id)??fail(409,'Build this profile before editing its DNA.');
      addRevision(id,dnaText(input.guidance,input.doNotCopy),'edited',revision.fingerprint);
      return {id};
    },
    restore(id,revisionId){
      found(id);
      const row=get('SELECT * FROM dna_revisions WHERE id=? AND profile_id=?',revisionId,id)??fail(404,'That version no longer exists.');
      addRevision(id,{guidance:row.guidance,doNotCopy:JSON.parse(row.do_not_copy)},'restored',row.fingerprint);
      return {id};
    },
    /** Reads what has not been read yet, then combines. `referenceId` retries one reference; `recombine` asks for a new version from the same readings. */
    build(id,input){
      found(id);
      const route=routeFor(creative.routes(),'discovery');
      if(!route)fail(400,'Choose a default AI or a Story Discovery override in Settings first.');
      if(get("SELECT 1 FROM dna_jobs WHERE state='running'"))fail(409,'A Story DNA profile is already being built.');
      const inputs=included(id);
      if(!inputs.length)fail(400,'Add at least one reference, or include one that is switched off.');
      const revision=current(id),print=fingerprint(id);
      let todo=[...new Map(inputs.filter(r=>input.reanalyze===true||!analysisFor(r.key)).map(r=>[r.key,r])).values()];
      if(input.referenceId)todo=[...todo].sort((a,b)=>(b.id===input.referenceId)-(a.id===input.referenceId));
      if(!todo.length&&revision?.fingerprint===print&&input.recombine!==true)fail(409,'This profile is already up to date.');
      if(input.confirmRoute!==routeKey(route))fail(409,`Confirm sending these references to ${route.provider} · ${route.model}.`);
      const locked=get('SELECT 1 FROM creative_limits WHERE provider=?',route.provider);
      if(locked&&input.confirmLimit!==true)fail(429,'Provider is paused after a usage limit. Confirm a new attempt.');
      const job=randomUUID(),controller=new AbortController(),now=Date.now();
      tx(()=>{
        if(locked)run('DELETE FROM creative_limits WHERE provider=?',route.provider);
        run("INSERT INTO dna_jobs(id,profile_id,state,stage,route,total,created,updated) VALUES (?,?,'running','Checking provider',?,?,?,?)",job,id,JSON.stringify(route),todo.length+1,now,now);
      });
      const state={controller};active.set(job,state);publish();
      state.promise=work(job,id,route,todo,{fingerprint:print,revision:revision?.id??null},controller);
      return {jobId:job};
    },
    cancel(job){if(media.cancelJob(job))return true;const state=active.get(job);if(!state)return false;state.controller.abort();return true;},
    stats(){
      return {
        jobs:all('SELECT * FROM dna_jobs ORDER BY created DESC LIMIT 50').map(j=>({id:j.id,scene_id:null,process:'story-dna',name:'Story DNA',state:j.state,stage:j.stage,route:JSON.parse(j.route),
          resultMeta:j.usage&&{usage:JSON.parse(j.usage)},done:j.done,total:j.total,created:j.created,updated:j.updated,detail:j.detail})),
        notices:all('SELECT * FROM dna_notices ORDER BY created DESC LIMIT 50'),
        unread:get('SELECT count(*) AS n FROM dna_notices WHERE seen=0').n,
      };
    },
    mark(id){if(id)run('UPDATE dna_notices SET seen=1 WHERE id=?',id);else run('UPDATE dna_notices SET seen=1');},
    recover(){
      media.recover();
      tx(()=>{for(const {id} of all("SELECT id FROM dna_jobs WHERE state='running'"))end(id,'interrupted','Interrupted','WanderHub stopped while this profile was being built. References that were already read are kept. Build it again to finish.','Story DNA interrupted');});
    },
    async close(){
      const running=[...active.values()];
      for(const state of running)state.controller.abort();
      await Promise.allSettled([media.close(),...running.map(state=>state.promise)]);
    },
  };
}
