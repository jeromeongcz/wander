import {productionReview} from './creative/production-review.mjs';
// Create with AI: takes one project from its idea to an exported video, using the same functions and rules as the buttons do.
// Every step looks at what is already there, so a run that stopped goes on from where it was.
import {worldById} from './worlds/library.mjs';
import {worldReferences} from '../shared/worlds/provided.mjs';
import {randomUUID} from 'node:crypto';
import {CreativeError} from './creative/providers.mjs';
import {cardSeconds} from './creative/speech-rebalance.mjs';
import {factualKinds} from '../shared/creative.ts';
import {defaultExport,exportSizes} from '../shared/export.ts';
import {continuityLedger} from '../shared/creative-continuity.mjs';
import {joinedMembers,joinSpeakers} from '../shared/group-speaker.ts';
import {missingAppearance} from '../shared/artwork-planning.ts';
import {evaluateCreativeReadiness} from '../shared/creative-readiness.ts';
import {estimateSeconds} from '../shared/speech-timing.ts';
import {quietScenes} from '../shared/speech-duration.ts';
import {shotSilence} from '../shared/shot-silence.ts';
import {fixItems,isMust,planFindings,reframes} from '../shared/shot-check.ts';
import {blocking,findingKey,fixedStages,forAi,forStage,lookText,lowerCaptions,videoFindings,videoNames} from '../shared/video-check.ts';
import {designKey} from '../shared/stick/designs.mjs';
import {drawsPeople} from '../shared/stick/build.mjs';
import {migrateVisualConfig} from '../shared/image-generation-v2.ts';
import {readyPlaceOf} from '../shared/stick/ready-places.mjs';
import {designTargets} from './creative/stick-design.mjs';
import {createVideoCheck} from './video-check.mjs';
import {roomedIn} from '../shared/stick/design-check.mjs';
import {createShotFixes,designOf,withDesign,worseDrawing} from './shot-fixes.mjs';
import {workflowOptions,checkpointAfter} from './creative/director-workflow.mjs';

export const autopilotSteps=['script','characters','shots','references','voices','trim','music','captions','check','look','teaser','video','video-fix','approve','export'];
/** The export of a video that is finished: nothing is changed, so it only looks again when something was. */
const exportSteps=['video','approve','export'];
/** Shots and drawings the AI may change after its look in one run. */
const MAX_FIXES=8;
/** Videos made at the same time. The AI answers them together; everything else takes turns on this computer. */
const MAX_RUNS=2;
/** The steps that begin with work on this computer; the others begin by asking the AI. */
const localSteps=new Set(['voices','trim','music','captions','check','look','video','video-fix','approve','export']);
const error=(status,message)=>new CreativeError(status,message);
/** The run cannot go on by itself; the message says what a person has to do. */
class Stop extends Error{}
/** Trying the step again would not help, or is not ours to decide. */
class Final extends Stop{}
/** Noted when a run stopped at References, so it stops there only once. */
const CHOOSE='Stopped at References, so you can choose them';
/** How often a voice service that does not answer is asked again, each time after a longer wait. */
const VOICE_TRIES=6;
const sum=list=>list.reduce((n,v)=>n+v,0);
/** Whole seconds for each part: what its speech needs first, then the rest of the time given back to the parts that had it. Null when there is not enough. */
export function shareSeconds(needs,had,total){
  const out=[...needs];let left=total-sum(out);if(left<0)return null;
  for(;left>0;left--){let at=0;for(let i=1;i<out.length;i++)if(had[i]-out[i]>had[at]-out[at])at=i;out[at]++;}
  return out;
}

export function createAutopilot({store,creative,sculta,sequences,shotLook,teaserPick,exporter,gates,autoMusic,publish,withPage,watermark=()=>null,pause=400}){
  const {all,get,run}=store,active=new Map();
  // Work on this computer belongs to one run at a time, first come first served. A run keeps it until it asks the AI again or ends, so the first video is not held up by every step of the second.
  let turn=null;const line=[];
  const letGo=ctx=>{if(turn===ctx)turn=null;const at=line.indexOf(ctx);if(at>=0)line.splice(at,1);};
  store.exec(`CREATE TABLE IF NOT EXISTS autopilot_runs(project_id TEXT PRIMARY KEY REFERENCES projects(id), state TEXT NOT NULL, step TEXT NOT NULL, detail TEXT NOT NULL,
    requests INTEGER NOT NULL, budget INTEGER NOT NULL, log TEXT NOT NULL, export_id TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL)`);
  if(!all('PRAGMA table_info(autopilot_runs)').some(c=>c.name==='export_only'))store.exec('ALTER TABLE autopilot_runs ADD COLUMN export_only INTEGER NOT NULL DEFAULT 0');
  if(!all('PRAGMA table_info(autopilot_runs)').some(c=>c.name==='workflow'))store.exec(`ALTER TABLE autopilot_runs ADD COLUMN workflow TEXT NOT NULL DEFAULT '{"mode":"autopilot","checkpoints":[],"passed":[],"pending":null}'`);
  // A run belongs to this process: one left running by a closed app waits for Continue.
  run("UPDATE autopilot_runs SET state='stopped',detail=CASE export_only WHEN 1 THEN 'The app was closed. Press Export the video to go on.' ELSE 'The app was closed. Press Continue to go on.' END,updated=? WHERE state='running'",Date.now());
  const read=id=>creative.read(id);
  const videoCheck=createVideoCheck({store,sequences,shotLook}),{kept,keep}=videoCheck;
  const view=r=>({projectId:r.project_id,state:r.state,step:r.step,detail:r.detail,requests:r.requests,budget:r.budget,log:JSON.parse(r.log),exportId:r.export_id,exportOnly:!!r.export_only,workflow:JSON.parse(r.workflow),choosing:r.state==='paused'&&JSON.parse(r.log).at(-1)?.text===CHOOSE,pausing:!!active.get(r.project_id)?.ctx.pausing,doing:active.get(r.project_id)?.ctx.doing??'',since:active.get(r.project_id)?.ctx.since??null,updated:r.updated});
  const stagesOf=draft=>draft.scenes.flatMap(s=>s.production?.shots??[]).map(q=>q.stage).filter(Boolean);
  const scenesOf=draft=>draft.scenes.map(s=>({id:s.production.id,title:s.title,shotIds:s.production.shots.map(q=>q.id)}));

  /** What the planned shots draw that nobody has designed yet. */
  function undesigned(draft,style,config={}){
    const town=config.town==='built-in-isidro'&&draft.projectTown?draft.projectTown:config.town&&worldById(store,config.town),provided=worldReferences(draft,config,town),inTown=new Set([...Object.keys(provided.environments),...Object.keys(provided.objects)]);
    const used=JSON.stringify(stagesOf(draft)),designs=draft.stickDesigns??{},targets=designTargets(draft);
    const places=new Set(draft.scenes.map(s=>draft.environments.find(e=>e.name===s.environment)?.identity?.id).filter(Boolean).map(id=>'place-'+id));
    const have=new Set([...(designs.characters??[]),...(designs.models??[])].map(d=>d.id));
    return [...(drawsPeople(style)?[]:targets.characters.filter(t=>designs.looks?.[t.id]===undefined&&used.includes(t.id))),
      ...targets.models.filter(t=>!inTown.has(t.id)&&readyPlaceOf(t.id,designs)===undefined&&(places.has(t.id)||used.includes(t.id)))].map(t=>t.id).filter(id=>!have.has(id));
  }
  /** Places and objects a person can still choose a saved design for. */
  const choosable=(draft,config={})=>{const designs=draft.stickDesigns??{},world=config.town==='built-in-isidro'&&draft.projectTown?draft.projectTown:config.town&&worldById(store,config.town),provided=worldReferences(draft,config,world),inTown=new Set([...Object.keys(provided.environments),...Object.keys(provided.objects)]);return designTargets(draft).models.map(t=>t.id).filter(id=>!inTown.has(id)&&!designs.models?.some(m=>m.id===id)&&readyPlaceOf(id,designs)===undefined);};
  const asked=id=>JSON.parse(get('SELECT log FROM autopilot_runs WHERE project_id=?',id)?.log??'[]').some(l=>l.text===CHOOSE);
  /** How many AI requests a run may use, and anything that stops it from starting. `again` counts a new version, made from nothing but the brief. */
  function estimate(id,again=false){
    const project=get('SELECT * FROM projects WHERE id=?',id);if(!project)throw error(404,'Project not found.');
    const saved=read(id),c=again?{...saved,draft:null,approved:null}:saved,route=creative.routes().default??null,reviewer=creative.reviewRoute(),looks=!!reviewer&&reviewer.provider!=='OpenRouter Free';
    const problem=!route?'Choose an AI in Settings first.'
      :!get('SELECT 1 AS found FROM creative_plans WHERE project_id=?',id)?'Open this project and save its production brief first.'
      :c.config.mode==='Manual'?'This project is in Manual mode, which never asks an AI. Change its mode first.'
      :!project.premise.trim()&&!c.draft?'Write the idea first: open the project and add it to the brief.'
      :factualKinds.has(project.kind)?'This kind of video states facts, so a person has to check its sources. Create it step by step.'
      :c.draft&&!c.draft.stagedPlanning?'This project was planned in the older way. Create it step by step.':'';
    const scenes=c.draft?.scenes.length||c.config.sceneCount||(c.config.autoLength?12:Math.max(3,Math.min(24,Math.round(c.config.duration/12))));
    const unplanned=c.draft?(c.approved?0:(c.staging?.scenes??[]).filter(s=>!s.planned).length):scenes;
    const designs=c.draft&&!unplanned?undesigned(c.draft,migrateVisualConfig(c.config).renderingStyle,c.config).length:Math.min(24,Math.ceil(scenes*1.5));
    // A place that is drawn new takes two requests, and the saved designs are looked through once.
    const places=c.draft?undesigned(c.draft,migrateVisualConfig(c.config).renderingStyle,c.config).filter(one=>one.startsWith('place-')).length:Math.min(24,scenes),extra=places?1+places:0;
    const likely=(c.draft?0:c.config.storyPlan?3+scenes:1)+unplanned+designs+extra+(looks?scenes:0)+(!again&&get('SELECT 1 FROM project_teasers WHERE project_id=?',id)?0:1);
    return {problem,route,scenes,references:again||!asked(id)&&(!c.draft||choosable(c.draft,c.config).length>0),seconds:c.config.autoLength&&!c.draft?null:c.config.duration,language:c.config.language,looks,likely,budget:likely+(looks?MAX_FIXES*2:0)+4+(c.config.storyPlan?scenes+1:0),songs:autoMusic.list().length};
  }

  const save=(ctx,values)=>{
    Object.assign(ctx,values);if(ctx.byHand){ctx.told?.();return;}
    run('UPDATE autopilot_runs SET step=?,detail=?,requests=?,log=?,export_id=?,updated=? WHERE project_id=?',ctx.step,ctx.detail,ctx.requests,JSON.stringify(ctx.log.slice(-100)),ctx.exportId??null,Date.now(),ctx.id);publish();
  };
  /** What the run is doing now, and since when. The state of the job it waits for is told beside it, not in its place. */
  const say=(ctx,detail)=>save(ctx,{detail,doing:detail,since:Date.now()});
  const note=(ctx,text)=>save(ctx,{log:[...ctx.log,{step:ctx.step,text,at:Date.now()}]});
  const sleep=(ctx,ms=pause)=>new Promise((done,fail)=>{
    const stop=()=>{clearTimeout(timer);fail(new Final('Cancelled.'));},timer=setTimeout(()=>{ctx.signal.removeEventListener('abort',stop);done();},ms);
    if(ctx.signal.aborted)stop();else ctx.signal.addEventListener('abort',stop,{once:true});
  });
  const media=()=>!!get("SELECT 1 AS busy FROM jobs WHERE state='running' UNION ALL SELECT 1 FROM export_jobs WHERE state IN ('running','queued') LIMIT 1");
  const asking=ctx=>!!get("SELECT 1 AS busy FROM creative_jobs WHERE project_id=? AND state='running'",ctx.id)||!!read(ctx.id).designing;
  /** Pause takes effect here: before anything new is started. */
  const halt=ctx=>{if(ctx.pausing)throw new Final('Paused.');};
  async function wait(ctx,ready,why){
    for(let told=false;halt(ctx),!ready();told=true){
      if(!told)save(ctx,{detail:why()});
      await sleep(ctx);
    }
    if(ctx.signal.aborted)throw new Final('Cancelled.');
  }
  /** Waits until this run may work on this computer: no other run does, and nobody is recording, exporting or asking the AI about this video. */
  async function quiet(ctx){
    if(turn!==ctx&&!line.includes(ctx))line.push(ctx);
    await wait(ctx,()=>(turn===ctx||!turn&&line[0]===ctx)&&!media()&&!asking(ctx),()=>turn&&turn!==ctx?'Waiting for the other video to finish its step on this computer':'Waiting for another job to finish');
    if(turn!==ctx){line.shift();turn=ctx;}
  }
  async function finished(ctx,table,job){
    ctx.job=job;
    try{for(;;){
      const row=get(`SELECT * FROM ${table} WHERE id=?`,job);
      if(!row||!['running','queued','paused'].includes(row.state))return row;
      if(row.stage&&row.stage!==ctx.detail)save(ctx,{detail:row.stage});
      await sleep(ctx);
    }}finally{ctx.job=null;}
  }
  /** One paid step. Nothing is sent past the number of requests the person agreed to. */
  async function ai(ctx,count,start){
    if(ctx.requests+count>ctx.budget)throw new Final(`This needs more AI requests than the ${ctx.budget} you agreed to. Press Continue to allow more.`);
    letGo(ctx);
    // What the other run records or exports does not hold up a question to the AI.
    await wait(ctx,()=>(turn||!media())&&creative.free(ctx.id)&&!asking(ctx),()=>creative.free(ctx.id)?'Waiting for another job to finish':'Waiting for the AI to finish another request');
    let budgetStop;
    const beforeRequest=()=>{
      ctx.signal.throwIfAborted();
      letGo(ctx);
      if(ctx.requests>=ctx.budget){
        budgetStop=new Final(`This needs more AI requests than the ${ctx.budget} you agreed to. Press Continue to allow more.`);
        throw budgetStop;
      }
      save(ctx,{requests:ctx.requests+1});
    };
    if(count)save(ctx,{requests:ctx.requests+count});
    const begun=await start(beforeRequest);if(!begun?.id)return {ok:true,detail:''};
    const row=await finished(ctx,'creative_jobs',begun.id);
    if(budgetStop)throw budgetStop;
    if(row?.state==='limit')throw new Final('Your AI limit was reached. Press Continue when it is available again.');
    return {ok:row?.state==='completed',detail:row?.detail??''};
  }
  async function record(ctx,start){await quiet(ctx);const begun=await start();return begun?.id?finished(ctx,'jobs',begun.id):null;}
  /** Audio jobs for these lines. One job takes up to 100. */
  async function lines(ctx,rows,start){let row=null;for(let i=0;i<rows.length;i+=100)row=await record(ctx,()=>start(rows.slice(i,i+100).map(a=>a.id)));return row;}
  const edit=(ctx,change)=>{const c=read(ctx.id),draft=change(structuredClone(c.draft));return draft?creative.saveDraft(ctx.id,{version:c.version,draft}):c;};

  /** Gives every scene and shot room for its words: first by sharing seconds, then with a longer video. */
  function fitWords(ctx){
    const fits=()=>{const {sceneSpeech,shotSpeech}=evaluateCreativeReadiness({scenes:read(ctx.id).draft.scenes,scriptApproved:false});return !sceneSpeech.length&&!shotSpeech.length;};
    for(const scope of ['all','lengthen']){
      if(fits())return;
      let c=read(ctx.id),plan;
      // Shots that cannot give up the seconds are left as they are: the video becomes longer instead.
      try{plan=creative.speechRebalance(ctx.id,{version:c.version,scope});}catch(e){if(scope==='lengthen'||!e?.status)throw e;continue;}
      if(!plan.changed)continue;
      if(plan.requiresScriptReapproval){c=creative.unlockScript(ctx.id,{version:c.version,confirm:true});plan=creative.speechRebalance(ctx.id,{version:c.version,scope});}
      const before=c.config.duration,after=creative.speechRebalance(ctx.id,{version:c.version,scope,confirm:true,proposal:plan.proposal});
      if(after.config.duration!==before)note(ctx,`The words need more time, so the video is now ${after.config.duration} seconds instead of ${before}.`);
    }
    if(!fits())throw new Stop('Some scenes have more words than time. Shorten them in Script Writing, then press Continue.');
  }
  /** Approves the script, every planned scene and the whole plan. */
  function approvePlan(ctx){
    let c=read(ctx.id);if(c.approved)return;
    if(!c.staging.scriptApproved)c=creative.approveScript(ctx.id,{version:c.version});
    if(c.staging.scenes.some(s=>!s.planned))c=creative.confirmScenePlans(ctx.id,{version:c.version,confirm:true});
    const open=c.staging.scenes.find(s=>!s.planned);
    if(open)throw new Stop(`The shots of “${open.title}” need planning again. Do that in Scene & Shot Planning, then press Continue.`);
    for(const s of c.staging.scenes)if(!s.approved)c=creative.approveScene(ctx.id,{version:c.version,sceneId:s.id});
    creative.approve(ctx.id,{version:c.version,continue:true});
  }
  const openPlan=ctx=>{const c=read(ctx.id);if(c.approved)creative.unlock(ctx.id,{version:c.version});};

  async function script(ctx){
    if(!read(ctx.id).draft?.scenes?.length){
      say(ctx,'Writing the story');let out;
      for(let tries=0;tries<2;tries++){out=await ai(ctx,0,beforeProviderRequest=>creative.generate(ctx.id,{version:read(ctx.id).version,stage:'script',beforeProviderRequest}));if(out.ok)break;}
      if(!out.ok)throw new Stop('The story could not be written: '+out.detail);
    }
    if(read(ctx.id).approved)return;
    const written=read(ctx.id).draft,viewer=written.stagedPlanning?.storyPlan;
    if(viewer&&viewer.reader?.length!==written.scenes.length){
      if(!ctx.resumeIncompleteReview)throw new Stop('The first-viewer screenplay review did not finish. Press Continue to keep the saved script and proceed, or review its pacing in Creative Studio.');
      note(ctx,'First-viewer review was incomplete. Continuing with the saved script; review its pacing in Creative Studio.');
    }
    for(const person of read(ctx.id).draft.characters)if(joinedMembers(read(ctx.id).draft,person.name).length)edit(ctx,d=>joinSpeakers(d,person.name));
    fitWords(ctx);const c=read(ctx.id);if(!c.staging.scriptApproved)creative.approveScript(ctx.id,{version:c.version});
    note(ctx,`“${c.draft.title}” · ${c.draft.scenes.length} scenes`);
    const quiet=quietScenes(c.draft.scenes);if(quiet.length)note(ctx,`Little is said in ${quiet.length===1?'one scene':quiet.length+' scenes'}, so there will be silence: ${quiet.map(q=>q.title).join(', ')}.`);
  }
  async function characters(ctx){
    if(read(ctx.id).approved)return;
    for(const person of read(ctx.id).draft.characters){
      const missing=missingAppearance(person.identity?.fields);if(!missing.length)continue;
      say(ctx,'Describing '+person.name);
      const out=await ai(ctx,0,beforeProviderRequest=>creative.generate(ctx.id,{beforeProviderRequest,version:read(ctx.id).version,target:{type:'identity',kind:'character',id:person.identity.id,instruction:`Fill in ${missing.join(', ')} so this person can be drawn. Keep what the story says.`}}));
      if(out.ok)note(ctx,'Described '+person.name);
    }
    const bare=read(ctx.id).draft.characters.find(p=>missingAppearance(p.identity?.fields).length);
    if(bare)throw new Stop(`${bare.name} has no complete description. Fill it in under Visual Identity, then press Continue.`);
    const yes=spec=>spec&&!spec.locked?{...spec,approved:true}:spec;
    edit(ctx,d=>({...d,artDirection:yes(d.artDirection),characters:d.characters.map(x=>({...x,identity:yes(x.identity)})),environments:d.environments.map(x=>({...x,identity:yes(x.identity)})),props:(d.props??[]).map(yes)}));
  }
  async function shots(ctx){
    if(read(ctx.id).approved)return;
    // Build reusable references before planning shots. Unsupported objects retain the existing workflow.
    if(sculta&&!ctx.choose&&read(ctx.id).staging.scenes.every(s=>!s.planned)){
      say(ctx,'Preparing story object references');
      await sculta.automatic(ctx.id,message=>note(ctx,message),ctx.signal);
    }
    // Somebody who wants to choose does so once Video Production is open, so no place is drawn ahead of them.
    if(!ctx.choose&&read(ctx.id).staging.scenes.every(s=>!s.planned))await references(ctx,true);
    let out={detail:''};
    for(let tries=0;tries<2;tries++){
      const missing=read(ctx.id).staging.scenes.filter(s=>!s.planned).map(s=>s.id);if(!missing.length)break;
      say(ctx,`Planning ${missing.length} ${missing.length===1?'scene':'scenes'}`);
      out=await ai(ctx,0,beforeProviderRequest=>creative.generate(ctx.id,{beforeProviderRequest,version:read(ctx.id).version,stage:'scene-shots',...(missing.length===1?{sceneId:missing[0]}:{sceneIds:missing,sceneBatch:'missing'})}));
    }
    if(read(ctx.id).staging.scenes.some(s=>!s.planned))throw new Stop('Some scenes could not be planned: '+out.detail);
    fitWords(ctx);approvePlan(ctx);note(ctx,stagesOf(read(ctx.id).draft).length+' shots planned');
  }
  /** Every place comes from a saved design that fits, or is made from the closest one, or is drawn new and then from a corner. With `only` just the places, before any shot is planned, so the shots know the room. */
  async function references(ctx,only=false){
    if(ctx.choose){
      ctx.choose=false;const now_=read(ctx.id),ids=choosable(now_.draft,now_.config);
      if(ids.length){
        // An empty choice: what the person leaves open is drawn new, not taken from the saved designs they just looked through.
        edit(ctx,d=>({...d,stickDesigns:{characters:[],models:[],movements:[],effects:[],approved:{},...d.stickDesigns,picks:{...Object.fromEntries(ids.map(id=>[id,{saved:''}])),...d.stickDesigns?.picks}}}));
        note(ctx,CHOOSE);ctx.chosen=true;throw new Final('Stopped at References, as you asked. Choose the ones you want, then press Continue. The AI draws every one you leave empty.');
      }
    }
    const open=()=>{const c=read(ctx.id),designs=c.draft.stickDesigns,places=c.draft.environments.flatMap(e=>e.identity&&designs?.picks?.['place-'+e.identity.id]?['place-'+e.identity.id]:[]);
      return creative.designSteps(ctx.id,[...new Set([...undesigned(c.draft,migrateVisualConfig(c.config).renderingStyle,c.config),...places])].filter(id=>!only||id.startsWith('place-')).slice(0,24));};
    const tried=new Map();
    for(;;){
      const steps=open(),step=steps.find(s=>(tried.get(JSON.stringify(s))??0)<2);if(!step)break;
      const key=JSON.stringify(step);tried.set(key,(tried.get(key)??0)+1);
      const {draft:story}=read(ctx.id),names=new Map([...story.characters,...story.environments].map(x=>[x.identity?.id,x.name]).concat((story.props??[]).map(x=>[x.id,x.name]))),
        what=step.ids.map(id=>names.get(id.replace(/^place-/,''))).filter(Boolean).join(', ')||(only?'a place':'a reference'),how=step.view?' from a corner':'';
      say(ctx,step.pick?'Looking through your saved designs':`Drawing ${what}${how}, ${steps.length} left`);
      const out=await ai(ctx,0,beforeProviderRequest=>creative.generate(ctx.id,{beforeProviderRequest,version:read(ctx.id).version,stage:'stick-design',designIds:step.ids,instruction:'',...(step.view?{view:true}:step.pick?{}:{placed:true})}));
      if(step.pick&&out.ok){const {draft}=read(ctx.id),from=step.ids.filter(id=>draft.stickDesigns?.picks?.[id]?.saved).length;if(from)note(ctx,`${from} of ${step.ids.length} ${step.ids.length===1?'reference comes':'references come'} from your saved designs`);}
      if(!step.pick)note(ctx,out.ok?`Drew ${what}${how}`:`Could not draw ${what}${how}: ${out.detail}`);
      // Without an answer about the saved designs nothing is drawn in their place.
      if(step.pick&&!out.ok&&tried.get(key)>1)throw new Stop('Your saved designs could not be looked through: '+out.detail);
    }
    const c=read(ctx.id),left=undesigned(c.draft,migrateVisualConfig(c.config).renderingStyle,c.config).length;
    if(left)note(ctx,`${left} ${left===1?'reference was':'references were'} not drawn; the app’s own drawing is used.`);
    edit(ctx,d=>{
      const s=d.stickDesigns;if(!s)return null;
      const approved=Object.fromEntries([...(s.characters??[]),...(s.models??[]),...(s.effects??[])].map(x=>[x.id,designKey(x)]));
      return JSON.stringify(approved)===JSON.stringify(s.approved)?null:{...d,stickDesigns:{...s,approved}};
    });
  }

  const sheetOf=ctx=>sequences.inspect(ctx.id);
  async function voices(ctx){
    for(const v of sheetOf(ctx).sharedVoices??[])try{sequences.setVoice(ctx.id,{sequenceId:v.sequenceId,voice:v.voice});}catch{/* the shared voice still works */}
    let row=null;const left=()=>sheetOf(ctx).audio.filter(a=>!a.hasAudio&&!a.pending);
    const silent=()=>/did not answer|returned no audio/.test(row?.detail??'');
    for(let tries=0,todo=left();tries<(silent()?VOICE_TRIES:2)&&todo.length;tries++,todo=left()){
      // A voice service on the internet that is away is usually back in a few minutes. The chosen voice is kept.
      if(silent()){letGo(ctx);say(ctx,'The voice service did not answer. Trying again in a moment');await sleep(ctx,pause*25*2**(tries-1));}
      say(ctx,`Recording ${todo.length} ${todo.length===1?'line':'lines'}`);row=await lines(ctx,todo,sequenceIds=>sequences.prepareAudio(ctx.id,{sequenceIds}));if(row?.state==='completed')note(ctx,`Recorded ${todo.length} ${todo.length===1?'line':'lines'}`);
    }
    if(left().length)throw new Final('Some lines could not be recorded: '+(row?.detail??'the voice did not answer.'));
  }
  /** Moves seconds to the shots whose recordings are still too long. When the video has none left it becomes longer, unless a person is fitting by hand. False when there is no time to give. */
  function giveTime(ctx){
    const sheet=sheetOf(ctx),{draft}=read(ctx.id),words=q=>[q.narration??q.fields?.Narration??'',...(q.dialogue??[]).map(x=>x.line)].join(' ');
    const need=q=>{
      const own=sheet.shots.find(x=>x.id===q.id),cues=sheet.audio.filter(a=>a.shotId===q.id&&a.hasAudio&&['narration','dialogue'].includes(a.kind));
      const most=Math.max(0,...cues.map(a=>{const seq=own?.sequences.find(x=>x.id===a.id);return seq?a.duration/Math.max(.1,seq.end-seq.start):0;}));
      return Math.max(cardSeconds(q),Math.ceil(q.seconds*most-.02),Math.ceil(estimateSeconds(words(q))));
    };
    const needs=draft.scenes.map(s=>s.production.shots.map(need)),had=draft.scenes.map(s=>s.seconds);
    const floor=needs.map((n,i)=>Math.max(sum(n),Math.ceil(estimateSeconds(words(draft.scenes[i])))));
    let lengths=shareSeconds(floor,had,sum(had));const longer=!lengths&&!ctx.byHand;
    if(longer)lengths=[floor.map((n,i)=>Math.max(n,had[i])),floor].find(l=>sum(l)<=600);
    if(!lengths)return false;
    // Whatever happens in between, the plan is approved again afterwards.
    openPlan(ctx);
    const apply=body=>{const c=read(ctx.id),plan=creative.speechRebalance(ctx.id,{version:c.version,...body});if(plan.changed)creative.speechRebalance(ctx.id,{version:c.version,...body,confirm:true,proposal:plan.proposal});};
    let moved=true;
    try{
      if(lengths.some((v,i)=>v!==had[i])){creative.unlockScript(ctx.id,{version:read(ctx.id).version,confirm:true});apply({targets:lengths,...(longer?{lengthen:true}:{})});if(longer)note(ctx,`The recordings need more time, so the video is now ${sum(lengths)} seconds instead of ${sum(had)}.`);}
      for(const [i,scene] of read(ctx.id).draft.scenes.entries()){
        const now=scene.production.shots.map(q=>q.seconds),next=shareSeconds(needs[i],now,scene.seconds);
        if(next&&next.some((v,k)=>v!==now[k]))apply({sceneIndex:i,shotTargets:next});
      }
    }catch(e){if(!e?.status)throw e;moved=false;note(ctx,'Some shots could not be given more time: '+e.message);}
    finally{approvePlan(ctx);}
    return moved;
  }
  async function trim(ctx){
    const untrimmed=sheetOf(ctx).audio.filter(a=>['narration','dialogue'].includes(a.kind)&&a.pending&&!a.pending.trimmed);
    if(untrimmed.length){say(ctx,'Trimming silence');await lines(ctx,untrimmed,sequenceIds=>sequences.fitAudio(ctx.id,{waiting:true,sequenceIds}));}
    await quiet(ctx);
    for(const a of sheetOf(ctx).audio)if(a.pending)sequences.acceptAudio(ctx.id,{sequenceId:a.id,assetId:a.pending.assetId});
    await fitLong(ctx);
  }
  /** Makes every approved line fit: a little less silence, a little faster, then more time for its shot. */
  async function fitLong(ctx){
    const long=()=>sheetOf(ctx).audio.filter(a=>a.hasAudio&&a.overlong);if(!long().length)return;
    say(ctx,'Fitting the voices to their shots');await lines(ctx,long(),sequenceIds=>sequences.fitAudio(ctx.id,{auto:true,sequenceIds}));
    for(let tries=0;tries<3&&long().length;tries++){await quiet(ctx);say(ctx,'Giving long lines more time');if(!giveTime(ctx))break;}
    const left=long();
    if(left.length)throw new Final(`${left.length} voice ${left.length===1?'line is':'lines are'} too long for the video (${left.slice(0,3).map(a=>a.title).join(', ')}). Shorten the words or make the video longer, then press Continue.`);
    note(ctx,'Every voice line fits its shot');
  }
  async function chooseMusic(ctx){
    say(ctx,'Choosing music');const m=await autoMusic.choose(ctx.id);
    note(ctx,m.kept?`Kept the music already chosen: ${m.name}`:m.own?`No song of yours fits, so the app made its own beat: ${m.mood}${m.filipino?', harana style':''}`:`Music: ${m.name}${m.credit?' · credit: '+m.credit:''}`);
  }
  const captionAt=(sheet,scope,targetId)=>sheet.captions?.styles?.find(s=>s.scope===scope&&s.targetId===targetId);
  const styleCaptions=(ctx,sheet,scope,targetId,change)=>{const now=captionAt(sheet,scope,targetId);sequences.saveCaptionStyle(ctx.id,{scope,targetId,revision:now?.revision??0,style:{...now?.style,...change}});};
  async function captions(ctx){
    const sheet=sheetOf(ctx);if(read(ctx.id).config.captions!==false&&!sheet.captions?.enabled)styleCaptions(ctx,sheet,'project','',{enabled:true});
  }

  const page=ctx=>({projectId:ctx.id,format:get('SELECT format FROM projects WHERE id=?',ctx.id).format,fps:sheetOf(ctx).selectedFps??30});
  // One scene, one shot or the recordings per question: the hidden browser gives up on an answer after three minutes, and a 3D shot takes seconds to draw.
  /** Asks about these shots. A shot this run saw before is not drawn again while everything it is drawn from is the same; the page compares. */
  async function seeing(ctx,ask,name,shotIds,argument){
    ctx.looks??={};const answer=await ask(name,{...page(ctx),...argument,looks:Object.fromEntries(shotIds.filter(id=>ctx.looks[id]).map(id=>[id,ctx.looks[id]]))});
    Object.assign(ctx.looks,answer.looks);return answer;
  }
  /** Looks at every scene and listens to every recording. With `only` just those scenes; `before` is an earlier result that keeps the rest. */
  const inspectShots=(ctx,only,before)=>withPage(ctx.signal,async ask=>{
    const scenes=scenesOf(read(ctx.id).draft).filter(s=>!only||only.includes(s.id)),found=new Map(before?.found);
    for(const [i,scene] of scenes.entries()){say(ctx,`Checking scene ${i+1} of ${scenes.length}${before?' that changed':''}`);found.set(scene.id,(await seeing(ctx,ask,'check',scene.shotIds,{scenes:[scene],pictures:true})).findings);}
    if(!only){say(ctx,'Listening to the recordings');found.set('sound',(await ask('check',{...page(ctx),scenes:[]})).findings);}
    return {found,findings:[...found.values()].flat()};
  });
  /** Another framing for each of these shots that shows the main face, found on this computer. */
  async function framings(ctx,shotIds){
    const found=await withPage(ctx.signal,async ask=>{const out=[];for(const id of shotIds)out.push(...await ask('framing',{...page(ctx),shotIds:[id]}));return out;}),stages=new Map(sheetOf(ctx).shots.map(q=>[q.id,q.stage]));
    return found.map(q=>({shotId:q.shotId,stage:reframes(stages.get(q.shotId),q.main)[q.pick]}));
  }
  async function check(ctx){
    const meant=new Set(kept(ctx.id)),bad=f=>!meant.has(findingKey(f));
    const continuity=continuityLedger(read(ctx.id).draft);
    if(continuity.problems.length)throw new Final('Shot '+continuity.problems[0].shotId+': '+continuity.problems[0].text+' Open it in Scene Production.');
    for(const move of continuity.transitions.filter(t=>!t.explained).slice(0,6))note(ctx,`Review continuity: ${move.instance} changes holder between shots ${move.fromShotId} and ${move.shotId}. This may be an intentional cut.`);
    await quiet(ctx);say(ctx,'Checking every shot');let result=await inspectShots(ctx);
    // Another framing or caption place changes only the scene it is in, and no recording.
    const again=async shotIds=>{const own=new Set(shotIds);result=await inspectShots(ctx,[...new Set(sheetOf(ctx).shots.filter(q=>own.has(q.id)).map(q=>q.sceneId))],result);};
    // A face out of the picture or behind something needs another framing, not another AI request.
    const unseen=()=>[...new Set(result.findings.filter(f=>['framed','covered'].includes(f.line)&&f.tab!=='Captions'&&bad(f)).map(f=>f.shotId))];
    if(unseen().length){
      say(ctx,'Bringing faces into view');
      const found=await framings(ctx,unseen());for(const q of found)sequences.setStickStage(ctx.id,q);
      if(found.length){await again(found.map(q=>q.shotId));note(ctx,`Reframed ${found.length} ${found.length===1?'shot':'shots'} so the face can be seen`);}
    }
    const over=()=>[...new Set(result.findings.filter(f=>f.line==='covered'&&f.tab==='Captions'&&bad(f)).map(f=>f.shotId))];
    // Captions over a face are moved out of the way: to the bottom first, then to the top.
    for(const position of ['bottom','top']){
      const shots=over();if(!shots.length)break;
      const sheet=sheetOf(ctx);for(const id of shots)styleCaptions(ctx,sheet,'shot',id,{position});
      await again(shots);const moved=shots.length-over().length;if(moved>0)note(ctx,`Moved captions off faces in ${moved} ${moved===1?'shot':'shots'}`);
    }
    ctx.drawn=result;return result;
  }
  async function look(ctx){
    const list=shotLook.list(ctx.id);
    if(!list.route||list.route.provider==='OpenRouter Free'){note(ctx,'AI look was skipped: the chosen AI cannot see pictures.');await redraw(ctx,[]);return;}
    const wanted=list.scenes.filter(s=>!s.current).map(s=>s.sceneId);
    if(wanted.length){
      say(ctx,'Drawing pictures for the AI');
      const order=list.scenes.map(s=>s.sceneId),pictures=await withPage(ctx.signal,async ask=>{const out=[];for(const id of wanted)out.push(...await ask('pictures',{...page(ctx),order,wanted:[id]}));return out;});
      const out=await ai(ctx,wanted.length,()=>shotLook.start(ctx.id,{confirm:true,route:list.route,scenes:pictures}));
      if(!out.ok)note(ctx,'AI look did not finish: '+out.detail);
    }
    // The worst first. A wrong place, person or action, or a break with the shot before, is changed on its own; an unclear picture only with something else.
    const weight={place:9,subjects:4,details:3,continuity:3,action:3,clarity:2};
    const meant=new Set(kept(ctx.id)),own=placesOf(ctx),seen=shotLook.list(ctx.id).scenes.filter(s=>s.current&&s.shots).flatMap(s=>s.shots.map((q,i)=>({sceneId:s.sceneId,shotId:s.shotIds[i],problems:q.problems.filter(p=>p.level!=='note'&&!meant.has(findingKey({shotId:s.shotIds[i],text:lookText(p)})))})));
    // A bare or wrong drawing of a place is drawn again once, for every shot in it.
    const drawn=await redraw(ctx,seen.flatMap(q=>q.problems.filter(p=>p.about==='place'&&own.has(q.shotId)).map(p=>({line:'framed',look:true,tab:'References',designId:own.get(q.shotId),text:p.what+' '+p.fix}))));
    const inside=(ctx.drawn?.findings??[]).filter(f=>f.line==='apart'&&!meant.has(findingKey(f)));
    const flagged=seen.map(q=>({...q,problems:[...q.problems.filter(p=>!(p.about==='place'&&own.has(q.shotId))),...inside.filter(f=>f.shotId===q.shotId).map(f=>({check:'details',what:f.text,fix:'Give each person room of their own.'}))]})).map(q=>({...q,score:sum(q.problems.map(p=>weight[p.check]))}))
      .filter(q=>q.score>=3).sort((a,b)=>b.score-a.score);
    if(!flagged.length){note(ctx,'AI look found nothing serious');return;}
    const todo=flagged.slice(0,Math.max(0,Math.min(MAX_FIXES-drawn,ctx.budget-ctx.requests)));
    if(!todo.length){note(ctx,`${flagged.length} shots have remarks, but no AI requests are left to change them`);return;}
    const {done,broken}=await redo(ctx,todo.map(q=>({...q,instruction:q.problems.map(p=>p.what+' '+p.fix).join(' ')})));
    note(ctx,`Changed ${done-broken} of ${flagged.length} ${flagged.length===1?'shot':'shots'} the AI had serious remarks about`);
  }
  /** The designed place each shot shows. A ready-made place cannot be drawn again. */
  const placesOf=ctx=>{const {draft}=read(ctx.id),models=draft.stickDesigns?.models??[];return new Map(sheetOf(ctx).shots.filter(q=>models.some(m=>m.id===q.stage?.place)).map(q=>[q.id,q.stage.place]));};
  /** Draws again what the check or the AI look found wrong with a drawing: each drawing once in the life of the project, however often the run is continued. */
  async function redraw(ctx,remarks,limit=MAX_FIXES/2){
    const c=read(ctx.id),things=new Map(designTargets(c.draft).models.map(t=>[t.id,t])),said=id=>`Drew “${things.get(id).name}” again`,outside=id=>`“${things.get(id).name}” is outdoors, so it is no longer drawn as a room`,once=id=>roomedIn(designOf(c.draft,id))?outside(id):said(id);
    const meant=kept(ctx.id).map(k=>k.slice(k.indexOf(' ')+1)),faults=planFindings(sheetOf(ctx),[]).filter(f=>f.line==='drawn'&&!meant.includes(f.text)&&c.draft.stickDesigns?.models?.some(m=>m.id===f.designId));
    const todo=fixItems([...faults,...remarks]).filter(i=>things.has(i.designId)&&!ctx.log.some(l=>l.text.startsWith(once(i.designId)))).slice(0,Math.max(0,Math.min(MAX_FIXES/2,limit,ctx.budget-ctx.requests)));
    for(const i of todo){
      say(ctx,'Drawing '+things.get(i.designId).name+' again');const old=designOf(read(ctx.id).draft,i.designId);
      // Changing such a drawing would leave its walls, so it is made from the front of the house instead.
      if(roomedIn(old)){
        edit(ctx,d=>creative.outdoors(d,i.designId));await references(ctx);
        const made=designOf(read(ctx.id).draft,i.designId),ok=made&&!roomedIn(made);if(!ok)edit(ctx,d=>withDesign(d,i.designId,old));
        note(ctx,outside(i.designId)+(ok?'':', but the new drawing could not be used and the old one was kept'));continue;
      }
      const out=await ai(ctx,0,beforeProviderRequest=>creative.generate(ctx.id,{beforeProviderRequest,version:read(ctx.id).version,stage:'stick-design',designIds:[i.designId],instruction:('Fix this: '+i.text).slice(0,490)}));
      const made=designOf(read(ctx.id).draft,i.designId),worse=out.ok&&worseDrawing(old,made,things.get(i.designId).use);
      if(worse)edit(ctx,d=>withDesign(d,i.designId,old));
      note(ctx,said(i.designId)+(worse?', but it had another fault, so the old drawing was kept':out.ok?': '+i.text.slice(0,160):', but the answer could not be used'));
    }
    if(todo.length)await references(ctx);
    return todo.length;
  }
  /** Asks the AI to change these shots, and takes back what got worse. */
  async function redo(ctx,todo){
    const before=new Map(sheetOf(ctx).shots.map(q=>[q.id,q.stage]));let done=0;
    await quiet(ctx);openPlan(ctx);
    try{
      for(const [i,q] of todo.entries()){
        say(ctx,`Fixing shot ${i+1} of ${todo.length}`);
        const instruction=q.instruction.slice(0,490);
        const out=await ai(ctx,0,beforeProviderRequest=>creative.generate(ctx.id,{beforeProviderRequest,version:read(ctx.id).version,target:{type:'shot',sceneId:q.sceneId,shotId:q.shotId,instruction}}));if(out.ok)done++;
      }
    }finally{fitWords(ctx);approvePlan(ctx);}
    await references(ctx);
    // A change that made a shot worse in a way the app can measure is taken back.
    const after=await check(ctx),broken=[...new Set(after.findings.filter(isMust).map(f=>f.shotId))].filter(id=>before.get(id)&&todo.some(q=>q.shotId===id));
    for(const id of broken)try{sequences.setStickStage(ctx.id,{shotId:id,stage:before.get(id)});}catch{/* the new one stays and is reported */}
    if(broken.length)await check(ctx);
    return {done,broken:broken.length};
  }
  /** One request, once: a teaser somebody chose or turned off is left alone, and the video is finished without one when it cannot be picked. */
  async function teaser(ctx){
    const t=teaserPick.view(ctx.id);if(t.shotId||t.off)return;
    if(!t.offered.length){note(ctx,'No teaser: the video is too short for one');return;}
    if(ctx.requests>=ctx.budget){note(ctx,'No teaser: no AI requests are left');return;}
    say(ctx,'Picking a teaser');const out=await ai(ctx,1,()=>teaserPick.start(ctx.id,{confirm:true,route:t.route})),now=teaserPick.view(ctx.id);
    note(ctx,now.shotId?`Teaser: “${sheetOf(ctx).shots.find(q=>q.id===now.shotId).title}”. ${now.reason}`:'No teaser: '+out.detail);
  }
  /** What the check says must be right before the video can be made. */
  // What somebody keeps as it is, in Check shots or Check video, does not stop the run. A missing file cannot be kept.
  const mustFix=ctx=>{const meant=new Set(kept(ctx.id));return [...planFindings(sheetOf(ctx),scenesOf(read(ctx.id).draft)).filter(f=>isMust(f)&&f.line!=='approved'),...(ctx.drawn?.findings??[]).filter(f=>isMust(f)&&!(f.line!=='plays'&&meant.has(findingKey(f))))];};
  /** Puts right what the app or the AI can: missing or long recordings, references, and shots that are empty, broken or show no face. */
  async function mend(ctx){
    const has=(...lines)=>mustFix(ctx).some(f=>lines.includes(f.line));
    if(has('references'))await references(ctx);
    if(has('recorded'))await voices(ctx);
    if(has('recorded','fits')){await trim(ctx);await check(ctx);}
    const shots=new Map();for(const f of mustFix(ctx))if(['visible','framed','plays'].includes(f.line)&&f.shotId&&f.sceneId)shots.set(f.shotId,{shotId:f.shotId,sceneId:f.sceneId,instruction:[shots.get(f.shotId)?.instruction,f.text].filter(Boolean).join(' ')});
    const todo=[...shots.values()].slice(0,Math.max(0,Math.min(MAX_FIXES,ctx.budget-ctx.requests)));
    if(todo.length)await redo(ctx,todo.map(q=>({...q,instruction:'Put this right and keep what happens in the shot: '+q.instruction})));
  }
  async function repair(ctx){
    const found=mustFix(ctx).length;
    if(found){say(ctx,'Fixing what the check found');await mend(ctx);const left=mustFix(ctx).length;if(left<found)note(ctx,`Fixed ${found-left} of ${found} ${found===1?'thing':'things'} the check found`);}
    const wrong=mustFix(ctx);
    if(wrong.length)throw new Final(`${wrong.length} ${wrong.length===1?'thing needs':'things need'} you: ${wrong.slice(0,3).map(f=>f.text).join(' ')} Open Check shots, then press Continue.`);
  }
  /** What Check video says now, in the same words and by the same rules as its popup. Only the shots that changed are drawn again. */
  async function watch(ctx,seen,only){
    // The silence this run left in on purpose stays meant when it changes the same shot later on.
    if(ctx.silent?.length)keep(ctx.id,[...kept(ctx.id),...ctx.silent]);
    const sheet=sheetOf(ctx),scenes=[...new Set(sheet.shots.map(q=>q.sceneId))];
    await withPage(ctx.signal,async ask=>{
      for(const [i,sceneId] of scenes.entries()){
        const shotIds=sheet.shots.filter(q=>q.sceneId===sceneId&&(!only||only.has(q.id))).map(q=>q.id);if(!shotIds.length)continue;
        say(ctx,`Checking scene ${i+1} of ${scenes.length}, shot by shot`);for(const [id,q] of Object.entries((await seeing(ctx,ask,'video',shotIds,{shotIds})).shots))seen.set(id,q.findings);
      }
    });
    return videoFindings(sheet,{seen:sheet.shots.flatMap(q=>seen.get(q.id)??[]),look:shotLook.list(ctx.id),kept:kept(ctx.id)});
  }
  /** The fixes that need no AI, each tried once. Returns the shots to look at again, `all` when any may have changed, or null when there was nothing to do. */
  async function fixHere(ctx,left,tried){
    const hidden=f=>!f.fix&&!f.source?.look&&f.source?.tab!=='Captions'&&['framed','covered'].includes(f.source?.line);
    const todo=left.filter(f=>(f.fix||hidden(f))&&!tried.has(findingKey(f)));if(!todo.length)return null;
    for(const f of todo)tried.add(findingKey(f));
    say(ctx,'Fixing what Check video found');await quiet(ctx);
    // The app's own small changes leave what somebody kept as it is; only a change by the AI or by hand asks about it again.
    const meant=kept(ctx.id),carry=()=>{if(meant.length)keep(ctx.id,meant);};
    const sheet=sheetOf(ctx),changed=new Set(),has=kind=>todo.filter(f=>f.fix?.do===kind);
    for(const [shotId,stage] of fixedStages(sheet.shots,videoNames(sheet),todo.filter(f=>forStage(f.fix)),true,kept(ctx.id)))try{sequences.setStickStage(ctx.id,{shotId,stage});changed.add(shotId);}catch(e){if(!e?.status)throw e;/* it stays on the list */}
    const faces=[...new Set(todo.filter(hidden).map(f=>f.shotId))];if(faces.length)for(const q of await framings(ctx,faces)){sequences.setStickStage(ctx.id,q);changed.add(q.shotId);}
    if(has('captions').length)try{sequences.fitCaptions(ctx.id);for(const f of has('captions'))changed.add(f.shotId);}catch(e){if(!e?.status)throw e;}
    for(const f of has('lower')){styleCaptions(ctx,sheet,'shot',f.shotId,{position:lowerCaptions});changed.add(f.shotId);}
    carry();if(!has('trim').length)return {changed};
    try{note(ctx,takeSilence(ctx));}catch(e){if(!e?.status)throw e;if(!e.message.startsWith('What is shown'))return {changed,all:true};}
    // The shots that are still long show something that needs the time, such as a card to read.
    const still=videoFindings(sheetOf(ctx),{kept:kept(ctx.id)}).filter(f=>f.fix?.do==='trim');
    if(still.length){ctx.silent=[...ctx.silent??[],...still.map(findingKey)];keep(ctx.id,[...kept(ctx.id),...ctx.silent]);note(ctx,`Kept the silence in ${still.length} ${still.length===1?'shot':'shots'}: what is shown there needs the time`);}
    return {changed,all:true};
  }
  /** One request for each shot or drawing that is still wrong. False when nothing could be asked. */
  async function askFixes(ctx,left,limit=MAX_FIXES,round=1){
    const sceneOf=new Map(sheetOf(ctx).shots.map(q=>[q.id,q.sceneId])),items=fixItems(left.filter(f=>!['sound','captions'].includes(f.line)).map(f=>forAi(f,sceneOf.get(f.shotId))));
    const drawn=await redraw(ctx,items.filter(i=>i.designId).map(i=>({line:'framed',look:true,tab:'References',designId:i.designId,text:i.text})),limit);
    const todo=items.filter(i=>i.shotId).slice(0,Math.max(0,Math.min(limit-drawn,ctx.budget-ctx.requests)));
    if(todo.length)await redo(ctx,todo.map(i=>({shotId:i.shotId,sceneId:i.sceneId,instruction:(round>1?'The previous fix did not pass. Use a different staging or camera solution. ':'')+'Put this right and keep what happens in the shot: '+i.text})));
    return drawn+todo.length>0;
  }
  function passed(ctx){videoCheck.pass(ctx.id,videoCheck.signatureOf(sheetOf(ctx)));}
  const openCheck=ctx=>run('UPDATE projects SET step=2,updated=? WHERE id=?',Date.now(),ctx.id);
  function refused(ctx,left){
    const titles=new Map(sheetOf(ctx).shots.map(q=>[q.id,q.title]));
    return new Final(`Not exported: ${left.length} ${left.length===1?'thing needs':'things need'} you. ${left.slice(0,3).map(f=>`“${titles.get(f.shotId)}”: ${f.text}`).join(' ')} Open Check video in Video Production and fix or keep ${left.length===1?'it':'them'}, then press Continue.`);
  }
  /** Before an export by itself: says what is wrong and changes nothing. */
  async function recheck(ctx){
    const continuity=continuityLedger(read(ctx.id).draft);
    if(continuity.problems.length)throw new Final('Not exported: '+continuity.problems[0].text+' Open the named shot in Scene Production.');
    const stale=read(ctx.id).staging?.scenes.find(s=>!s.planned);
    if(stale)throw new Final('Not exported: '+stale.title+' needs its scene plan checked again. Open Scene & Shot Planning, then press Continue.');
    if(!read(ctx.id).approved)throw new Final('Not exported: the plan is open for changes. Approve it in Creative Studio, then press Continue.');
    if(!mustFix(ctx).length&&videoCheck.passed(ctx.id)){note(ctx,'Nothing changed since Check video passed');return;}
    say(ctx,'Checking every shot');ctx.drawn=await inspectShots(ctx);const wrong=mustFix(ctx);
    if(wrong.length)throw new Final(`Not exported: ${wrong.length} ${wrong.length===1?'thing needs':'things need'} you. ${wrong.slice(0,3).map(f=>f.text).join(' ')} Open Check shots in Scene Production, then press Continue.`);
    const left=blocking(await watch(ctx,new Map()));if(left.length){openCheck(ctx);throw refused(ctx,left);}
    passed(ctx);note(ctx,'Every shot passed');
  }
  /** Check video and hand the findings to the next step. */
  async function video(ctx){
    const seen=new Map(),left=await watch(ctx,seen);
    ctx.videoReview={seen,left};
    note(ctx,`Check video found ${blocking(left).length} blocking issues`);
  }
  /** Fix only affected shots, recheck after each change and stop at the agreed budget. */
  async function videoFix(ctx){
    if(!ctx.videoReview)await video(ctx);
    const {seen}=ctx.videoReview,tried=new Set();
    let left=ctx.videoReview.left,aiRounds=0,used=0;
    const found=left.length,needsRepair=mustFix(ctx).length>0;
    if(needsRepair){await repair(ctx);left=await watch(ctx,seen);}
    for(let round=0;left.length&&round<16;round++){
      let next=await fixHere(ctx,left,tried);
      if(!next){
        if(used>=MAX_FIXES||ctx.requests>=ctx.budget||aiRounds>=3)break;
        const before=ctx.requests;
        say(ctx,`Video Fix: asking AI to repair ${blocking(left).length} blocking issues`);
        if(!await askFixes(ctx,blocking(left),MAX_FIXES-used,aiRounds+1))break;
        aiRounds++;
        used+=ctx.requests-before;
        await repair(ctx);next={all:true};
      }
      left=await watch(ctx,seen,next.all?null:next.changed);
    }
    const fixed=found-left.length;left=blocking(left);
    if(!left.length){note(ctx,fixed>0?`Every shot passed, after ${fixed} ${fixed===1?'thing was':'things were'} put right`:'Every shot passed');passed(ctx);return;}
    // The shots are approved, so Video Production opens and Check video can be used there. The video itself is not approved.
    try{await approveReady(ctx);openCheck(ctx);}catch(e){if(ctx.signal.aborted||!(e instanceof Stop)&&!e?.status)throw e;}
    throw refused(ctx,left);
  }
  async function approveReady(ctx){
    await quiet(ctx);const fps=sheetOf(ctx).selectedFps??30,open=()=>sequences.approvalStatus(ctx.id,fps).shots.filter(q=>!q.approved),list=open();
    for(const [i,q] of list.entries()){
      if(!q.ready)continue;
      // Each approval works the video out again, so the app gets a moment to answer in between.
      if(i%5===0)say(ctx,`Approving shot ${i+1} of ${list.length}`);await sleep(ctx,20);
      if(!q.motionReviewed&&q.motionBasis)sequences.confirmShotMotion(ctx.id,{shotId:q.id,fps,basis:q.motionBasis,confirmed:true});
      sequences.approveShots(ctx.id,{shotId:q.id,fps,expectedVersions:{[q.id]:q.fingerprint}});
    }
    const left=open();if(left.length)throw new Stop(`${left.length} ${left.length===1?'shot is':'shots are'} not ready: ${left[0].reason??'open Check shots to see why.'}`);
    return fps;
  }
  async function approve(ctx){gates.approveCompose(ctx.id,{fps:await approveReady(ctx)});}
  async function render(ctx){
    let row,job;
    // A render can fail because the computer was busy or short of memory; the second time it usually goes through.
    for(let tries=0;tries<2;tries++){
      if(tries){note(ctx,'The video did not render, so it was started again: '+(row?.detail??row?.stage??'no reason was given.'));await approve(ctx);}
      say(ctx,'Rendering the video');
      job=await exporter.start(ctx.id,{...defaultExport,...ctx.output,fps:sheetOf(ctx).selectedFps??30,captions:ctx.output?.captions??(read(ctx.id).config.captions===false?'off':'embedded'),watermark:watermark(ctx.id)??undefined});
      row=await finished(ctx,'export_jobs',job.id);
      if(row?.state!=='failed'||/disk space|Install the local|HYPERFRAMES_BROWSER_PATH/.test(row.detail??''))break;
    }
    if(row?.state!=='completed')throw new Final('The video could not be rendered: '+(row?.detail??row?.stage??'no reason was given.'));
    run('UPDATE projects SET step=3,updated=? WHERE id=?',Date.now(),ctx.id);save(ctx,{exportId:job.id});
  }
  const work={script,characters,shots,references,voices,trim,music:chooseMusic,captions,check,look,teaser,video,'video-fix':videoFix,approve,export:render};

  /** One step. Every step looks at what is already there, so after an error it can simply go on from that point, once. */
  async function attempt(ctx,step){
    const go=async()=>{if(localSteps.has(step))await quiet(ctx);await (ctx.exportOnly&&step==='video'?recheck:work[step])(ctx);};
    try{await go();}
    catch(e){
      if(ctx.signal.aborted||ctx.pausing||e instanceof Final)throw e;
      if(!(e instanceof Stop)&&!e?.status)console.error('[WanderHub] Create with AI tries a step again:',e);
      note(ctx,'Tried again after an error'+(e instanceof Stop||e?.status?': '+e.message:'.'));await sleep(ctx,pause*5);await go();
    }
  }
  function allowAgain(){
    for(const process of ['plan','identity','scene-shots','shot','review']){const ai=creative.routeOf(process)?.provider;if(ai&&get('SELECT 1 FROM creative_limits WHERE provider=?',ai))creative.clearLimit(ai);}
  }
  /** What a run needs before it may start; returns its estimate. */
  function agreed(id,body,again=false){
    if(body?.confirm!==true)throw error(400,'Confirm before the AI makes this video by itself.');
    workflowOptions(body.workflow);
    if(body.output&&(!exportSizes.includes(body.output.resolution)||!['off','embedded','srt'].includes(body.output.captions)))
      throw error(400,'Choose a valid resolution and caption mode.');
    if([body.stopBeforeExport,body.stopAtReferences,body.exportOnly,body.resumeCheckpoint].some(v=>typeof (v??false)!=='boolean'))throw error(400,'Choose whether to stop at References and before the export.');
    if(!again&&(active.has(id)||fixes.running(id)))throw error(409,'This video is already being made.');
    if(active.size>=MAX_RUNS)throw error(409,'Two videos are already being made. Wait for one of them, or cancel it first.');
    if(body.exportOnly){if(!get('SELECT 1 FROM projects WHERE id=?',id))throw error(404,'Project not found.');if(!read(id).draft)throw error(409,'There is no video to export yet.');return {budget:0};}
    const plan=estimate(id,again);if(plan.problem)throw error(409,plan.problem);
    if(body.budget!==plan.budget)throw error(409,'The project changed. Look at the number of AI requests again.');
    return plan;
  }
  /** A new project from the same brief, made from the beginning. The project it came from is not touched. */
  function recreate(id,body){
    agreed(id,body,true);
    const p=get('SELECT * FROM projects WHERE id=?',id),{config}=read(id),next=randomUUID();
    store.tx(()=>{
      // The old name is only a placeholder: the AI names the new version, so the two can be told apart.
      run('INSERT INTO projects (id,title,format,kind,premise,step,updated,title_custom) VALUES (?,?,?,?,?,0,?,0)',next,p.title,p.format,p.kind,p.premise,Date.now());
      sequences.startAudio(next);
      creative.initialize(next,{...config,details:{...config.details,fields:{...config.details?.fields,'Production plan format':'Sequences'}}});
    });
    return {id:next,...start(next,{...body,budget:estimate(next).budget})};
  }
  function start(id,body){
    const plan=agreed(id,body),{exportOnly=false}=body,stopBeforeExport=!exportOnly&&body.stopBeforeExport!==false,steps=exportOnly?exportSteps:autopilotSteps;
    // The person just confirmed this run, so an AI that was paused after a usage limit may be asked again.
    if(!exportOnly)allowAgain();
    const controller=new AbortController(),old=get('SELECT log,state,step,detail,workflow FROM autopilot_runs WHERE project_id=?',id);
    const prior=old?JSON.parse(old.workflow):null;
    const options=body.workflow===undefined&&prior?workflowOptions(prior):workflowOptions(body.workflow);
    const same=prior&&prior.mode===options.mode&&JSON.stringify(prior.checkpoints)===JSON.stringify(options.checkpoints);
    const workflow={...options,passed:same&&old.state!=='completed'?[...(prior.passed??[])]:[],pending:null};
    if(body.resumeCheckpoint===true&&same&&prior.pending&&!workflow.passed.includes(prior.pending))workflow.passed.push(prior.pending);
    const saveWorkflow=()=>{run('UPDATE autopilot_runs SET workflow=?,updated=? WHERE project_id=?',JSON.stringify(workflow),Date.now(),id);publish();};
    const ctx={id,exportOnly,output:body.output,resumeIncompleteReview:old?.state==='stopped'&&old?.step==='script'&&old?.detail?.includes('first-viewer screenplay review did not finish'),signal:controller.signal,step:steps[0],detail:'Starting',requests:0,budget:plan.budget,log:old?JSON.parse(old.log):[],exportId:null,drawn:null,job:null,choose:!!body.stopAtReferences&&!!plan.references};
    run(`INSERT INTO autopilot_runs(project_id,state,step,detail,requests,budget,log,export_id,created,updated,export_only) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET state='running',export_only=excluded.export_only,step=excluded.step,detail=excluded.detail,requests=0,budget=excluded.budget,export_id=NULL,updated=excluded.updated`,
      id,'running',ctx.step,ctx.detail,0,ctx.budget,JSON.stringify(ctx.log),null,Date.now(),Date.now(),exportOnly?1:0);
    saveWorkflow();
    const task={controller,ctx,promise:null};active.set(id,task);publish();
    task.promise=(async()=>{
      let state='completed',detail=stopBeforeExport?'Ready to render. Every shot passed Check video. Start the export when your laptop is ready.':'Your video is ready.';
      try{for(const step of steps){if(step==='export'&&stopBeforeExport)break;if(ctx.signal.aborted)throw new Stop('Cancelled.');halt(ctx);save(ctx,{step,detail:'',doing:'',since:Date.now()});await attempt(ctx,step);
        const checkpoint=checkpointAfter[step];
        if(checkpoint&&workflow.mode==='guided'&&workflow.checkpoints.includes(checkpoint)&&!workflow.passed.includes(checkpoint)){
          workflow.pending=checkpoint;saveWorkflow();ctx.chosen=true;
          throw new Final('Paused for '+checkpoint+' review. Edit any tab, then continue when ready.');
        }
      }}
      catch(e){
        state=controller.signal.aborted?'cancelled':ctx.pausing||ctx.chosen?'paused':'stopped';
        detail=ctx.chosen&&workflow.pending?e.message:state==='cancelled'?'Cancelled. Everything made so far is kept.':state==='paused'&&!ctx.chosen?'Paused. Everything made so far is kept. Press Continue to go on from here.':e instanceof Stop||e?.status?e.message:'Something went wrong in this step. Press Continue to try it again.';
        if(!(e instanceof Stop)&&!e?.status&&!controller.signal.aborted)console.error('[WanderHub] Create with AI stopped:',e);
      }
      letGo(ctx);if(exportOnly)detail=detail.replace('press Continue','press Export the video').replace('Press Continue','Press Export the video');
      try{run('UPDATE autopilot_runs SET state=?,detail=?,updated=? WHERE project_id=?',state,detail,Date.now(),id);}catch{/* the app is closing */}
      active.delete(id);publish();
    })();
    return {started:true};
  }
  /** The same fitting for someone working by hand. */
  async function fitVoices(id){
    if(active.has(id)||fixes.running(id))throw error(409,'This video is being made. Wait for it, or cancel it first.');
    const ctx={id,byHand:true,signal:new AbortController().signal,step:'trim',detail:'',requests:0,budget:0,log:[],job:null};
    try{await fitLong(ctx);}catch(e){throw e instanceof Stop?error(409,e.message.replace(', then press Continue','')):e;}finally{letGo(ctx);}
    return {message:'Every voice line fits its shot. Shots whose length changed need approving again.'};
  }
  /** Takes silent seconds out of the shots, so the video gets shorter. The words and the recordings stay, and the plan is approved again.
   * With `preview` it only says what would change. */
  function trimSilence(id,{preview=false}={}){
    if(active.has(id)||fixes.running(id))throw error(409,'This video is being made. Wait for it, or cancel it first.');
    const done=takeSilence({id},preview);return preview?done:{message:done};
  }
  function takeSilence(ctx,preview=false){
    const {id}=ctx,sheet=sheetOf(ctx),before=read(id).config.duration,shots={};
    if(!read(id).approved)throw error(409,'Approve the plan first.');
    // Silence somebody wants as it is stays.
    const meant=kept(id),still=new Set(meant.length?videoFindings(sheet,{}).filter(f=>f.fix?.do==='trim'&&meant.includes(findingKey(f))).map(f=>f.shotId):[]);
    for(const q of sheet.shots){if(still.has(q.id))continue;const quiet=shotSilence(q,sheet.audio);if(quiet&&quiet.shortest<q.seconds)shots[q.id]=quiet.shortest;}
    if(!Object.keys(shots).length)throw error(409,'There is no silent time to take out.');
    const plan=()=>{const c=read(id);return creative.speechRebalance(id,{version:c.version,scope:'trim',shots});};
    const first=plan();
    if(!first.changed)throw error(409,'What is shown in the silent shots, such as a card to read, needs the time it has. Give those shots more words instead.');
    const changed=first.changes.length,after=before-first.changes.reduce((n,x)=>n+x.from-x.to,0);
    if(preview)return {before,after,shots:changed};
    const lost=sequences.keepApproved(id,()=>{openPlan(ctx);try{
      if(read(id).staging?.scriptApproved)creative.unlockScript(id,{version:read(id).version,confirm:true});
      const next=plan();
      creative.speechRebalance(id,{version:next.version,scope:'trim',shots,confirm:true,proposal:next.proposal});
    }catch(e){throw e instanceof Stop?error(409,e.message):e;}
    finally{approvePlan(ctx);}});
    if(meant.length)keep(id,meant);
    return `The video is now ${after} seconds instead of ${before}. ${changed} ${changed===1?'shot is':'shots are'} shorter.${lost?` ${lost} approved ${lost===1?'shot needs':'shots need'} approving again.`:''}`;
  }
  /** What the project has by now, counted from the project itself. */
  function made(id){
    if(!get('SELECT 1 FROM projects WHERE id=?',id))throw error(404,'Project not found.');
    const {draft,staging,config,approved}=read(id),scenes=draft?.scenes??[],plans=staging?.scenes??[];
    const continuity=continuityLedger(draft);
    let fps=defaultExport.fps,audioCheck=null,preflight=null;
    const audioByShot=new Map();
    try{
      const sheet=sequences.inspect(id);fps=sheet.selectedFps??fps;
      for(const cue of sheet.audio??[]){
        if(!audioByShot.has(cue.shotId))audioByShot.set(cue.shotId,[]);
        audioByShot.get(cue.shotId).push({title:cue.title,kind:cue.kind,voice:cue.voiceName??cue.voice??null,recorded:!!cue.hasAudio,pending:!!cue.pending,seconds:Number.isFinite(cue.duration)?Math.round(cue.duration*10)/10:null});
      }
      const audioLines=new Set(['recorded','fits','music','voices','captions','quiet']);
      const allFindings=planFindings(sheet,scenesOf(draft)),findings=allFindings.filter(f=>audioLines.has(f.line));
      const blocking=allFindings.filter(isMust).map(f=>f.text).concat(continuity.problems.map(p=>p.text));
      if(sheet.approvals?.compose===false)blocking.push('Approve the final video composition in Video Production before rendering.');
      if(sheet.staleClips?.length)blocking.push(sheet.staleClips.length+' source clips no longer match the current shots. Review them in Scene Production.');
      for(const finding of sheet.preflight?.findings??[])if(finding.severity==='blocking')blocking.push(finding.detail);
      preflight={blockers:blocking.length,findings:blocking.slice(0,5)};
      audioCheck={blockers:findings.filter(isMust).length,notes:findings.filter(f=>!isMust(f)).length,findings:findings.slice(0,5).map(f=>f.text)};
    }catch{/* An unfinished draft may have no production sheet. */
      preflight={blockers:1,findings:['The production sheet is unavailable. Open Check shots and finish the scene plan before rendering.']};
    }
    let renderHistory=null;
    try{
      const prior=get("SELECT result,options FROM export_jobs WHERE project_id=? AND state='completed' ORDER BY updated DESC LIMIT 1",id);
      const result=prior&&JSON.parse(prior.result),settings=prior&&JSON.parse(prior.options);
      if(Number.isFinite(result?.quality?.wallSeconds)&&result.quality.wallSeconds>0&&Number.isFinite(result.seconds))
        renderHistory={seconds:Math.round(result.quality.wallSeconds),videoSeconds:Math.round(result.seconds),resolution:settings?.resolution??'unknown'};
    }catch{/* Saved older jobs may lack readable measurements. */}
    const storyboard=scenes.map(scene=>({id:scene.production?.id??'',title:scene.title,seconds:scene.seconds,narration:scene.narration??'',shots:(scene.production?.shots??[]).map(shot=>({id:shot.id,title:shot.title,seconds:shot.seconds,purpose:shot.stage?.intent??scene.production?.objective??'',camera:shot.stage?.camera??shot.camera??'',actions:[...new Set((shot.stage?.actions??[]).map(a=>a.kind))].slice(0,8),speech:(shot.sequences??[]).filter(q=>q.kind==='dialogue'||q.kind==='narration').length,audio:audioByShot.get(shot.id)??[]}))}));
    return {storyboard,audioCheck,preflight,renderHistory,disk:exporter.capacity?.()??null,approved:!!approved,staleScenes:plans.filter(s=>!s.planned).length,output:{resolution:defaultExport.resolution,fps,captions:config.captions===false?'off':'embedded'},scenes:scenes.length,shots:scenes.reduce((n,s)=>n+(s.production?.shots?.length??0),0),seconds:scenes.reduce((n,s)=>n+s.seconds,0),characters:(draft?.characters??[]).map(c=>c.name),planned:plans.filter(s=>s.planned).length,continuityNotes:continuity.transitions.filter(t=>!t.explained).length+continuity.untracked.length,continuityUntracked:continuity.untracked.length,continuityBlockers:continuity.problems.length};
  }
  /** Read-only review. This never requests AI work or starts a render. */
  function review(id){
    if(!get('SELECT 1 FROM projects WHERE id=?',id))throw error(404,'Project not found.');
    const {draft,staging,approved}=read(id);
    let sheet=null,unavailable=false;
    if(draft)try{sheet=sequences.inspect(id);}catch{unavailable=true;}
    return productionReview({draft,staging,approved,sheet,unavailable});
  }
  function cancel(id){
    const task=active.get(id);if(!task)return {cancelled:false};
    const job=task.ctx.job;task.controller.abort();
    if(job)creative.cancel(job)||sequences.cancel(job)||exporter.cancel(job);
    return {cancelled:true};
  }
  /** Stops at the next safe point. What the AI is working on is finished and saved, because it is already used; work of this computer stops at once and is done again later. */
  function pauseRun(id){
    const task=active.get(id);if(!task)return {pausing:false};
    const {ctx}=task;ctx.pausing=true;
    if(ctx.job)creative.finishEarly(ctx.job)||sequences.cancel(ctx.job)||exporter.cancel(ctx.job);
    publish();return {pausing:true};
  }
  const fixes=createShotFixes({store,creative,sequences,publish,tools:{quiet,ai,letGo,openPlan,approvePlan,allowAgain,inspect:inspectShots,framing:framings,busy:id=>active.has(id),isStop:e=>e instanceof Stop}});
  return {fixes,estimate,start,recreate,cancel,pause:pauseRun,made,review,fitVoices,trimSilence,videoCheck,running:id=>active.has(id),list:()=>all('SELECT * FROM autopilot_runs ORDER BY updated DESC').map(view),
    async close(){await fixes.close();for(const t of active.values())t.controller.abort();await Promise.allSettled([...active.values()].map(t=>t.promise));}};
}
