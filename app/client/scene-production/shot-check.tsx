import {useEffect,useMemo,useRef,useState} from 'react';
import {AlertTriangle,Check,Circle,Minus,X} from 'lucide-react';
import {request} from '../api.ts';
import {Popup} from '../popup.tsx';
import {Progress} from '../progress.tsx';
import {AiMark} from '../ai-confirm.tsx';
import {useRemembered} from '../remember.ts';
import {checkLines,checkSignature,fixItems,isMust,planFindings,rate,type CheckResult,type CheckSheet,type Finding,type FixItem,type LineId} from '../../shared/shot-check.ts';
import {findingKey} from '../../shared/video-check.ts';
import {ShotFix} from './shot-fix.tsx';
import {FixAll,FixConfirm,useShotFixes} from './shot-fixes.tsx';
import type {ReferenceDesk} from '../production-references.tsx';
import {lookLines,useShotLook} from './shot-look.tsx';
import {runChecks} from './shot-runner.ts';
import {shotLabel} from './production-types.ts';
import type {Production} from './use-production.ts';

/** Asked for from the bottom bar: `check` opens the popup, `continue` goes on when the last check still holds. */
export type CheckAsk={open:''|'check'|'continue';allowed:boolean;close:()=>void;proceed:()=>void;/** Opens the check from inside the page. */show?:()=>void};
/** Lines the saved plan answers by itself, without drawing or listening. */
const planLines=new Set<LineId>(['scenes','references','recorded','fits','approved','music','quiet','drawn','stock','voices','captions']);
const message=(e:unknown,fallback:string)=>e instanceof Error?e.message:fallback;

export function ShotCheck({production,ask,references}:{production:Production;ask:CheckAsk;references?:ReferenceDesk}){
  const {project,base,fps,planning,sheet,setScene,setShot,onPlanShots,reload,busy,act,setAsking}=production;
  const [saved,setSaved]=useRemembered<CheckResult|null>(project.id+'.shotCheck',null,v=>!!v&&Array.isArray((v as CheckResult).findings));
  const [work,setWork]=useState<{label:string;done:number;total:number}|null>(null),[error,setError]=useState('');
  const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const [fixing,setFixing]=useState<(Finding&{note?:string})|null>(null);
  const scenes=useMemo(()=>!sheet?[]:planning?.scenes.length?planning.scenes.map(s=>({id:s.id,title:s.title})):[...new Map(sheet.shots.map(q=>[q.sceneId,{id:q.sceneId,title:q.sceneTitle}])).values()],[sheet,planning]);
  const signature=useMemo(()=>sheet?checkSignature(sheet as unknown as CheckSheet):'',[sheet]);
  // What the plan and approvals say is always current; what was drawn and listened to holds until something in it changes.
  const plan=useMemo(()=>sheet?planFindings(sheet as unknown as CheckSheet,scenes):[],[sheet,scenes]);
  // What somebody keeps as it is stays kept until that shot changes. Check video reads the same list.
  const [kept,setKept]=useState<string[]>([]);
  useEffect(()=>{request<{kept:string[]}>('/projects/'+project.id+'/video-check').then(r=>{if(live.current)setKept(r.kept);},e=>{if(live.current)setError(message(e,'What you kept could not be read.'));});},[project.id,ask.open]);
  const result=saved?.signature===signature?saved:null,drawn=result?.findings??[],shown=drawn.filter(f=>!(f.shotId&&kept.includes(findingKey(f)))),hidden=drawn.filter(f=>!shown.includes(f)).map(findingKey),all=[...plan,...shown],must=all.filter(isMust).length,ready=!!result&&!must&&ask.allowed;
  // Straight through when the last check passed and nothing changed since.
  const [opened,setOpened]=useState(false),was=useRef<{scene:string;shot:string}|null>(null);
  useEffect(()=>{if((!fixing||!ask.open)&&was.current){setScene(was.current.scene);setShot(was.current.shot);was.current=null;}},[fixing,ask.open]);
  useEffect(()=>{if(ask.open==='continue'&&ready){ask.close();ask.proceed();}else{setOpened(!!ask.open);setFixing(null);}},[ask.open]);
  const {look,error:lookError,sending,looking,stale,targets,found,seen,remarks,ask:askLook,confirm:lookConfirm}=useShotLook(production,opened,signature);
  const [asking,setAskingFix]=useState<FixItem[]|null>(null);
  // What the AI changed is checked again at once, so the list shows what is left.
  const fixes=useShotFixes(project.id,opened,()=>void reload().then(()=>check()));
  if(!opened||!sheet)return null;

  const where=(f:{sceneId?:string;shotId?:string})=>f.shotId?shotLabel(sheet,f.shotId):f.sceneId?'Scene '+(scenes.findIndex(s=>s.id===f.sceneId)+1):'';

  async function check(){
    setError('');
    try{
      const next=await runChecks({base,format:project.format,fps,scenes,step:(label,done,total)=>{if(!live.current)throw new Error('stopped');setWork({label,done,total});}});
      if(!live.current)return;
      setSaved(next);await reload();
    }catch(e){if(live.current)setError(message(e,'The check did not finish.'));}
    finally{if(live.current)setWork(null);}
  }
  /** Asks what would change, shows it, and does it only on a yes. */
  async function trim(){
    production.setError('');production.setStatus('');
    try{
      const path='/projects/'+project.id+'/trim-silence',would=await request<{before:number;after:number;shots:number}>(path,{preview:true});
      if(live.current)setAsking({title:'Trim silent time?',confirm:'Trim silent time',lines:[`The video becomes ${would.after} seconds instead of ${would.before}.`,`${would.shots} ${would.shots===1?'shot gets':'shots get'} shorter. The words and the recordings stay the same, and no AI is used.`,'You approve those shots again, then export the video again.'],
        run:()=>void act('Trimming silent time',path,{}).then(done=>{if(done)void check();})});
    }catch(e){if(live.current)production.setError(message(e,'The silent time could not be measured.'));}
  }
  async function keep(next:string[]){
    setError('');
    try{const r=await request<{kept:string[]}>('/projects/'+project.id+'/video-check',{kept:next});if(live.current)setKept(r.kept);}catch(e){if(live.current)setError(message(e,'That could not be saved.'));}
  }
  /** Only what was seen in a drawn shot and is a matter of looks; a missing file is not. */
  const keepable=(f:Finding)=>!!f.shotId&&f.line!=='plays'&&shown.includes(f)&&checkLines.some(l=>l.id===f.line&&l.group==='Quality of each shot');
  const fix=(f:Finding&{note?:string})=>{
    if(f.line==='scenes'){ask.close();const at=scenes.findIndex(s=>s.id===f.sceneId);onPlanShots?.(at<0?undefined:at);return;}
    production.setError('');production.setStatus('');
    // Only the caption editor reads the page's own scene and shot; what was selected comes back afterwards.
    if(f.tab==='Captions'){was.current??={scene:production.scene,shot:production.shot};if(f.sceneId)setScene(f.sceneId);setShot(f.shotId??'');}
    setFixing(f);
  };
  const back=()=>{setFixing(null);if(saved&&!result&&!busy)void check();};
  const nextShot=()=>{const order=sheet.approvals.shots,at=order.findIndex(q=>q.id===fixing?.shotId),next=[...order.slice(at+1),...order.slice(0,at)].find(q=>q.ready&&!q.approved);
    if(next)fix({line:'approved',tab:'Motion & Animation',sceneId:next.sceneId,shotId:next.id,text:shotLabel(sheet,next.id)});else back();};

  const items=fixItems([...all.filter(f=>f.line!=='stock'||f.designId),...remarks]),failed=new Map(fixes.data?.run?.items.filter(i=>i.state==='not-fixed').map(i=>[i.key,i.reason])),busyNow=!!work||!!sending||looking||busy||!production.online;
  const item=(key:string,f:Finding&{note?:string},remark?:Finding)=>{const key0=fixItems([remark??f])[0]?.key,ai=key0?items.find(i=>i.key===key0):undefined;return <li key={key}><span>{where(f)&&<strong>{where(f)}: </strong>}{f.text}{f.note&&<small className="muted"> {f.note}</small>}{ai&&failed.has(ai.key)&&<small className="warn-text"> Not fixed by the AI: {failed.get(ai.key)}</small>}</span>{ai&&<button type="button" className="ai-button" disabled={busyNow||fixes.running||!fixes.data} onClick={()=>setAskingFix([ai])}><AiMark/> Fix with AI</button>}<button type="button" onClick={()=>fix(f)}>{f.line==='approved'?'Review':f.line==='scenes'?'Open':'Fix'}</button>{keepable(f)&&<button type="button" disabled={!!work} onClick={()=>void keep([...kept,findingKey(f)])}>Keep as it is</button>}</li>;};
  /** What can be done about a whole line at once. */
  const together=(id:LineId)=>{
    if(id==='fits'&&plan.some(f=>f.line==='fits'&&f.cueId)){const waiting=sheet.audio.some(a=>a.pending?.overlong&&!a.pending.trimmed),kept=sheet.audio.some(a=>a.hasAudio&&a.overlong&&!a.pending);
      return waiting||kept?<button type="button" className="primary" disabled={busy} onClick={()=>void act(waiting?'Trimming silence':'Fitting the lines to their shots',waiting?'/audio-fit':'/projects/'+project.id+'/fit-voices',waiting?{waiting:true}:{})}>{waiting?'Trim silence from the waiting lines':'Fit every line automatically'}</button>:null;}
    if(id==='references'){const first=plan.find(f=>f.line===id);return first?<button type="button" className="primary" onClick={()=>fix({...first,sceneId:undefined,shotId:undefined,text:'Look at each reference and approve it.'})}>See and approve them here</button>:null;}
    if(id==='recorded'){const first=plan.find(f=>f.line===id),waiting=sheet.audio.filter(a=>a.pending).length;
      return first?<>{waiting>0&&<button type="button" className="primary" disabled={busy} onClick={()=>void act('Approving every recording','/audio-accept',{all:true})}>Approve all {waiting}</button>}<button type="button" onClick={()=>fix({...first,sceneId:undefined,shotId:undefined,text:'Hear the new recordings and approve them.'})}>Hear them here</button></>:null;}
    if(id==='quiet')return <><button type="button" className="primary" disabled={busy||!!work||fixes.running} onClick={()=>void trim()}>Trim silent time</button><small className="muted">Makes these shots shorter. You see how much before anything changes.</small></>;
    if(id==='readable')return <><button type="button" className="primary" disabled={busy||!!work} onClick={()=>void act('Giving captions more time','/caption-fit',{}).then(done=>{if(done)void check();})}>Fix All</button><small className="muted">Quick captions get more time; the words stay the same. A shot you had approved needs approving again.</small></>;
    if(id==='approved'){const ready=sheet.approvals.shots.filter(q=>q.ready),open=ready.filter(q=>!q.approved),first=open[0];
      return first?<><button type="button" className="primary" disabled={busy} onClick={()=>setAsking({title:`Approve ${open.length} ${open.length===1?'shot':'shots'} without watching?`,confirm:'Approve all',lines:['Every shot that is ready is approved as it is now.','You can still watch the whole video before you export it.'],
        run:()=>void act('Approving every shot','/approve-all-shots',{fps,expectedVersions:Object.fromEntries(ready.map(q=>[q.id,q.fingerprint]))})})}>Approve all {open.length}</button>
        <button type="button" onClick={()=>fix({line:'approved',tab:'Motion & Animation',sceneId:first.sceneId,shotId:first.id,text:shotLabel(sheet,first.id)})}>Review one by one</button></>:null;}
    return null;
  };
  const row=(id:string,label:string,state:'todo'|'pass'|'fail'|'warn'|'skip',note:string,rows:React.ReactNode[],action?:React.ReactNode)=>{
    const Icon={todo:Circle,pass:Check,fail:X,warn:AlertTriangle,skip:Minus}[state],word={todo:'Not checked',pass:'Passed',fail:'Must fix',warn:'Look again',skip:'Not checked'}[state];
    const head=<><i data-state={state}><Icon size={14} aria-hidden="true"/></i><span>{label}</span><small className="muted">{note||(rows.length?rows.length+' to '+(state==='fail'?'fix':'look at'):state==='todo'?'':word)}</small></>;
    return <li key={id} className="check-line" aria-label={label+': '+word}>{rows.length?<details><summary>{head}</summary>{action&&<div className="check-together">{action}</div>}<ul>{rows}</ul></details>:<div>{head}</div>}</li>;
  };
  const groups=[...new Set(checkLines.map(l=>l.group))],ratings=result?sheet.shots.map(q=>({q,rating:rate(all,q.id)})):[],count=(r:string)=>ratings.filter(x=>x.rating===r).length;
  if(fixing)return <Popup title={where(fixing)||'Fix it here'} className="check-popup" onClose={ask.close}><ShotFix production={production} finding={fixing} note={fixing.note} references={references} onBack={back} onNext={nextShot}/></Popup>;
  return <Popup title="Ready for Video Production?" className="check-popup" onClose={ask.close}>
    <div className="shot-check">
      <p className="muted" role="status">{result?must?`${must} ${must===1?'thing':'things'} must be fixed first.`:ask.allowed?'Everything that must pass has passed.':'The check passed, but Video Production is still locked.':saved?'Something changed since the last check. Check again.':'Check shots goes through every scene on this device. It uses no AI.'}</p>
      {(production.work||production.active)&&!work&&<Progress label={production.work||production.active!.stage}/>}{production.error&&<p role="alert" className="error">{production.error}</p>}
      {groups.map(group=><section key={group} aria-label={group}><h3>{group}</h3><ul>{checkLines.filter(l=>l.group===group).map(l=>{
        const own=all.filter(f=>f.line===l.id),off=result?.skipped[l.id];
        return row(l.id,l.label,!saved&&!result||!result&&!planLines.has(l.id)?'todo':own.length?l.must?'fail':'warn':off?'skip':'pass',own.length?'':off??(result&&l.id==='music'&&!sheet.placements?.length&&!sheet.stickSounds?.music?'No music added':''),saved||result?own.map((f,i)=>item(l.id+i,f)):[],together(l.id));})}</ul></section>)}
      {result&&<details className="check-shots"><summary><strong>Each shot</strong><small className="muted">{count('Good')} good · {count('Look again')} to look at · {count('Must fix')} to fix</small></summary>
        <ul>{ratings.map(({q,rating})=><li key={q.id}><button type="button" onClick={()=>{const worst=all.filter(f=>f.shotId===q.id&&f.line!=='approved'&&f.line!=='recorded').sort((a,b)=>Number(isMust(b))-Number(isMust(a)))[0];fix(worst??{line:'approved',tab:'Motion & Animation',sceneId:q.sceneId,shotId:q.id,text:q.title});}}><span>{shotLabel(sheet,q.id)} · {q.title}</span><span className="vi-pill" data-rating={rating}>{rating}</span></button></li>)}</ul></details>}
      {hidden.length>0&&<button type="button" disabled={!!work} onClick={()=>void keep(kept.filter(k=>!hidden.includes(k)))}>Show what I kept ({hidden.length})</button>}
      <FixAll fixes={fixes} items={items} blocked={busyNow} onAsk={setAskingFix} base={base} fps={fps} format={project.format} sheet={sheet}/>
      {error&&<p role="alert" className="error">{error}</p>}
      {work?<Progress label={work.label} done={work.done} total={work.total}/>:<button type="button" className={result?'':'primary'} disabled={fixes.running} onClick={()=>void check()}>{result?'Check again':'Check shots'}</button>}
      <section aria-label="AI look" className="check-ai"><h3>AI look</h3>
        <p className="muted">An AI compares pictures of your shots with the story. It is advice only and can be wrong, so still watch each shot.</p>
        <ul>{lookLines.map(([id,label])=>{const own=found.filter(p=>p.check===id),unsure=seen.reduce((n,s)=>n+s.shots!.filter(q=>q[id]==='unsure').length,0);
          return row('look-'+id,label,!seen.length?'todo':own.length?'warn':'pass',own.length?'':seen.length?unsure?`Passed · unsure about ${unsure}`:'':'',own.map((p,i)=>item(id+i,{line:'framed',tab:remarks[found.indexOf(p)]!.tab,sceneId:p.sceneId,shotId:p.shotId,text:p.what,note:p.fix?'Try: '+p.fix:undefined},remarks[found.indexOf(p)])));})}</ul>
        {seen.length>0&&stale.length>0&&!looking&&<p className="muted">{stale.length} {stale.length===1?'scene has':'scenes have'} changed or not been looked at.</p>}
        {look?.job&&!looking&&look.job.state!=='completed'&&<p role="alert" className="error">{look.job.detail}</p>}
        {lookError&&<p role="alert" className="error">{lookError}</p>}
        {sending?<Progress label={sending}/>:looking?<Progress label={look!.job!.stage}/>:<button type="button" disabled={!look||!targets.length||!production.online||!!work||fixes.running} onClick={askLook}><AiMark/> {seen.length&&!stale.length?'Look again':'AI look'} ({targets.length} {targets.length===1?'request':'requests'})</button>}
      </section>
    </div>
    <div className="check-actions"><button type="button" onClick={ask.close}>Close</button><button type="button" className="primary" disabled={!ready} title={ready?undefined:!ask.allowed?'Every shot must be approved first.':'Check the shots first.'} onClick={()=>{ask.close();ask.proceed();}}>Continue to Video Production</button></div>
    {asking&&fixes.data&&<FixConfirm fixes={fixes} items={asking} onClose={()=>setAskingFix(null)}/>}
    {lookConfirm}
  </Popup>;
}
