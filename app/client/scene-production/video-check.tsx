import {useEffect,useMemo,useRef,useState} from 'react';
import {AlertTriangle,Check,Circle,Undo2,Wrench} from 'lucide-react';
import {request} from '../api.ts';
import {AiMark} from '../ai-confirm.tsx';
import {Popup} from '../popup.tsx';
import {Progress} from '../progress.tsx';
import {useRemembered} from '../remember.ts';
import {resolveCaptionLook} from '../../shared/caption-look.ts';
import {fixItems,planFindings,textHash,type CheckSheet,type Finding,type FixItem} from '../../shared/shot-check.ts';
import {fixedStages,forStage,fromShotCheck,stageFindings,videoLines,type VideoFinding,type VideoLine} from '../../shared/video-check.ts';
import {ShotFix} from './shot-fix.tsx';
import {FixAll,FixConfirm,useShotFixes} from './shot-fixes.tsx';
import {useShotLook,type LookId} from './shot-look.tsx';
import {checkVideo,shotPictures,type ShotSeen} from './shot-runner.ts';
import type {CheckAsk} from './shot-check.tsx';
import type {Sheet} from './production-types.ts';
import type {Production} from './use-production.ts';

const message=(e:unknown,fallback:string)=>e instanceof Error?e.message:fallback,count=(n:number,one:string,many=one+'s')=>`${n} ${n===1?one:many}`;
const lookLine:Record<LookId,VideoLine>={place:'place',subjects:'people',action:'action',clarity:'clear',continuity:'follows',details:'clear'},sizes=/\b(big|bigger|large|larger|huge|giant|oversized|small|smaller|tiny|size|scale)\b/i;
/** Where captions go when they cover a face: under it, above the space phones put their own buttons in. */
const LOWER=.22;

/** Changes when something that is seen or heard in the shot changes; approving changes nothing. */
function signsOf(sheet:Sheet){
  const {approved:_a,requests:_r,...designs}=(sheet.stickDesigns??{}) as {approved?:unknown;requests?:unknown},all=textHash(JSON.stringify([sheet.renderingStyle,sheet.world3d??null,designs,sheet.captions.enabled,sheet.captions.styles]));
  return new Map(sheet.shots.map(q=>[q.id,textHash(JSON.stringify([all,q.stage,q.seconds,q.sequences.map(s=>[s.id,s.start,s.end,s.description]),sheet.audio.filter(a=>a.shotId===q.id).map(a=>[a.id,a.pending?.assetId??a.assetId,a.duration,a.mix?.gain]),sheet.captions.cues.filter(c=>c.shotId===q.id)]))]));
}

/** Goes through the video scene by scene and shot by shot, says what does not sit right, and puts it right. */
export function VideoCheck({production,ask}:{production:Production;ask:CheckAsk}){
  const onClose=ask.close;
  const {project,base,fps,reload,busy,act}=production,sheet=production.sheet!;
  const [saved,setSaved]=useRemembered<Record<string,ShotSeen>>(project.id+'.videoCheck',{},v=>!!v&&typeof v==='object'&&!Array.isArray(v));
  // What the check found and the user wants as it is: it counts as passed until they take that back.
  const [kept,setKept]=useRemembered<string[]>(project.id+'.videoCheckKept',[],v=>Array.isArray(v)&&v.every(k=>typeof k==='string'));
  const [work,setWork]=useState<{label:string;done?:number;total?:number}|null>(null),[error,setError]=useState(''),[note,setNote]=useState('');
  const [fixing,setFixing]=useState<Finding|null>(null),[asking,setAsking]=useState<FixItem[]|null>(null),[undo,setUndo]=useState<{shotId:string;stage:unknown}[]>([]),[onlyWrong,setOnlyWrong]=useState(false);
  const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const signs=useMemo(()=>signsOf(sheet),[sheet]),open=sheet.shots.filter(q=>saved[q.id]?.sign!==signs.get(q.id)),signature=useMemo(()=>[...signs.values()].join(),[signs]);
  const names=useMemo(()=>({person:(id:string)=>sheet.stickCast?.find(c=>c.id===id)?.name??'Someone',thing:(id:string)=>(sheet.stickDesigns?.models as {id:string;name?:string}[]|undefined)?.find(m=>m.id===id)?.name??'Something'}),[sheet]);
  const look=useShotLook(production,true,signature),fixes=useShotFixes(project.id,true,()=>void reload());
  const every=useMemo(()=>{
    const scenes=[...new Map(sheet.shots.map(q=>[q.sceneId,{id:q.sceneId,title:q.sceneTitle}])).values()],showing=(id?:string)=>sheet.shots.find(q=>JSON.stringify(q.stage??null).includes(id!))?.id;
    const plan=planFindings(sheet as unknown as CheckSheet,scenes).filter(f=>['quiet','fits','captions','stock','drawn'].includes(f.line)).flatMap(f=>fromShotCheck(f,f.shotId??(f.designId?showing(f.designId):undefined)));
    const late=sheet.captions.cues.filter(c=>c.late).map((c):VideoFinding=>({line:'captions',shotId:c.shotId,text:'The captions do not keep up with the voice.',fix:{do:'captions'}}));
    const seen=sheet.shots.flatMap(q=>saved[q.id]?.sign===signs.get(q.id)?saved[q.id]!.findings:[]);
    const told=look.found.map((p,i):VideoFinding=>({line:p.check==='details'&&sizes.test(p.what)?'size':lookLine[p.check],shotId:p.shotId,text:p.what+(p.fix?' Try: '+p.fix:''),source:look.remarks[i]!}));
    return [...stageFindings(sheet.shots,names),...plan,...late,...seen,...told];
  },[sheet,saved,signs,names,look.look]),keyOf=(f:VideoFinding)=>f.shotId+' '+f.text,findings=every.filter(f=>!kept.includes(keyOf(f))),keptHere=every.length-findings.length;

  async function check(shotIds=open.map(q=>q.id)){
    if(!shotIds.length)return;setError('');
    try{
      const next=await checkVideo({base,format:project.format,fps,sheet,signs,shotIds,step:(label,done,total)=>{if(!live.current)throw new Error('stopped');setWork({label:'Checking '+label,done,total});}});
      if(live.current)setSaved(old=>({...Object.fromEntries(Object.entries(old).filter(([id])=>signs.has(id))),...next}));
    }catch(e){if(live.current)setError(message(e,'The check did not finish.'));}
    finally{if(live.current)setWork(null);}
  }
  // What is new or changed is looked at by itself, once.
  const tried=useRef('');
  useEffect(()=>{if(!fixing&&!work&&!busy&&!fixes.running&&open.length&&tried.current!==signature){tried.current=signature;void check();}},[signature,fixing,work,busy,fixes.running]);

  async function save(changes:{shotId:string;stage:unknown}[],label:string){
    let done=0;const refused:string[]=[];
    for(const change of changes){
      setWork({label,done,total:changes.length});
      try{await request(base+'/stick-stage',change);}catch(e){refused.push(message(e,'A shot could not be changed.'));}
      done++;
    }
    production.setPreview(null);await reload();setWork(null);return refused;
  }
  async function fix(own:VideoFinding[],all:boolean){
    setError('');setNote('');
    try{
      const stages=fixedStages(sheet.shots,names,own.filter(f=>forStage(f.fix)),all);
      if(stages.size){
        const before=[...stages.keys()].map(shotId=>{const q=sheet.shots.find(q=>q.id===shotId)!;return {shotId,stage:q.stageEdited?q.stage:null};});
        const refused=await save([...stages].map(([shotId,stage])=>({shotId,stage})),'Fixing the shots');setUndo(before);
        if(refused.length)setError(refused.join(' '));setNote(`${count(stages.size-refused.length,'shot')} changed.`);
      }
      if(own.some(f=>f.fix?.do==='captions')&&!await act('Fixing the captions','/caption-fit',{}))return;
      if(own.some(f=>f.fix?.do==='lower')){
        const level=sheet.captions.styles.find(s=>s.scope==='project');
        await act('Moving the captions down','/caption-style',{scope:'project',targetId:'',revision:level?.revision??0,style:{...level?.style,position:LOWER}});
      }
    }catch(e){setWork(null);setError(message(e,'The fix could not be saved.'));}
  }
  async function trim(){
    production.setError('');
    try{
      const path='/projects/'+project.id+'/trim-silence',would=await request<{before:number;after:number;shots:number}>(path,{preview:true});
      production.setAsking({title:'Trim silent time?',confirm:'Trim silent time',lines:[`The video becomes ${would.after} seconds instead of ${would.before}.`,`${count(would.shots,'shot gets','shots get')} shorter. The words and the recordings stay the same, and no AI is used.`,'You approve those shots again, then export the video again.'],run:()=>void act('Trimming silent time',path,{})});
    }catch(e){if(live.current)setError(message(e,'The silent time could not be measured.'));}
  }

  const sceneOf=(id:string)=>sheet.shots.find(q=>q.id===id)!.sceneId,forAi=(f:VideoFinding):Finding=>f.source&&fixItems([f.source]).length?f.source:{line:'moves',tab:'Motion & Animation',look:true,text:f.text,shotId:f.shotId,sceneId:sceneOf(f.shotId)};
  const moved=resolveCaptionLook([sheet.captions.styles.find(s=>s.scope==='project')?.style]).position===LOWER,usable=(f:VideoFinding)=>!!f.fix&&f.fix.do!=='trim'&&!(f.fix.do==='lower'&&moved);
  const here=findings.filter(usable),items=fixItems(findings.filter(f=>!f.fix&&f.line!=='sound'&&f.line!=='captions').map(forAi)),blocked=!!work||busy||fixes.running||look.looking||!!look.sending||!production.online;
  const ready=sheet.approvals.shots.filter(q=>q.ready),waiting=ready.filter(q=>!q.approved),wrong=new Set(findings.map(f=>f.shotId)),done=!open.length;
  const passed=done&&!findings.length&&!waiting.length&&ask.allowed&&!blocked&&!!(look.look||look.error);
  // Straight through when everything passed before and nothing changed since.
  const through=useRef(ask.open==='continue');
  useEffect(()=>{if(!through.current||!(look.look||look.error))return;through.current=false;if(passed)ask.proceed();},[look.look,look.error]);
  const review=(shotId:string)=>setFixing({line:'approved',tab:'Motion & Animation',shotId,sceneId:sceneOf(shotId),text:sheet.shots.find(q=>q.id===shotId)!.title});
  const nextShot=()=>{const at=waiting.findIndex(q=>q.id===fixing?.shotId),next=[...waiting.slice(at+1),...waiting.slice(0,Math.max(0,at))][0];if(next&&next.id!==fixing?.shotId)review(next.id);else setFixing(null);};
  const where=(shotId?:string)=>{const q=sheet.shots.find(q=>q.id===shotId);return q?q.title:'';};
  if(fixing)return <Popup title={where(fixing.shotId)||'Fix it here'} className="check-popup" onClose={onClose}><ShotFix production={production} finding={fixing} onBack={()=>setFixing(null)} onNext={nextShot}/></Popup>;

  const problem=(f:VideoFinding,key:number)=>{
    const ai=usable(f)||f.fix?undefined:items.find(i=>i.key===fixItems([forAi(f)])[0]?.key),byHand=f.source??{line:'moves' as const,tab:'Motion & Animation' as const,shotId:f.shotId,sceneId:sceneOf(f.shotId),text:f.text};
    return <li key={key}><span>{f.text}</span>
      {f.fix?.do==='trim'?<button type="button" className="primary" disabled={blocked} onClick={()=>void trim()}>Trim silent time</button>
      :usable(f)?<button type="button" className="primary" disabled={blocked} onClick={()=>void fix([f],false)}>Fix</button>
      :ai&&<button type="button" className="ai-button" disabled={blocked||!fixes.data} onClick={()=>setAsking([ai])}><AiMark/> Fix with AI</button>}
      {byHand.tab!=='References'&&<button type="button" disabled={!!work} onClick={()=>setFixing(byHand)}>Change by hand</button>}
      <button type="button" disabled={!!work} onClick={()=>setKept(old=>[...old,keyOf(f)])}>Keep as it is</button></li>;
  };
  const scenes=[...new Set(sheet.shots.map(q=>q.sceneId))];
  return <Popup title="Check video" className="check-popup" onClose={onClose}>
    <div className="shot-check video-check">
      <p role="status">{work?'Going through every scene and shot. Nothing is changed.':!done?'Some shots are not checked yet.':wrong.size?`${count(wrong.size,'shot')} of ${sheet.shots.length} could be better.`:look.seen.length&&!look.stale.length?'Every shot looks right.':'Nothing wrong found on this device. The AI look can still judge sizes, actions and places.'}</p>
      {work?<Progress label={work.label} done={work.done} total={work.total}/>:production.work&&<Progress label={production.work}/>}
      {(error||production.error)&&<p role="alert" className="error">{error||production.error}</p>}
      {!work&&(note||production.status)&&<p className="muted">{note||production.status}</p>}
      <div className="video-check-tools">
        {here.length>0&&<button type="button" className="primary" disabled={blocked} onClick={()=>void fix(here,true)}><Wrench size={15} aria-hidden="true"/> Fix all ({here.length})</button>}
        {undo.length>0&&<button type="button" disabled={blocked} onClick={()=>void save(undo,'Putting the shots back').then(refused=>{setUndo([]);setNote('The shots are back as they were.');if(refused.length)setError(refused.join(' '));})}><Undo2 size={15} aria-hidden="true"/> Undo shot changes</button>}
        <button type="button" disabled={blocked} onClick={()=>void check(sheet.shots.map(q=>q.id))}>Check again</button>
        <label><input type="checkbox" checked={onlyWrong} onChange={e=>setOnlyWrong(e.target.checked)}/> Only shots to fix</label>
        {keptHere>0&&<button type="button" disabled={!!work} onClick={()=>setKept([])}>Show what I kept ({keptHere})</button>}
      </div>
      {waiting.length>0&&!work&&<section aria-label="Approve" className="video-check-approve"><p><strong>{count(waiting.length,'shot needs','shots need')} your approval</strong> before you can export. If you close this first, you find {waiting.length===1?'it':'them'} in Scene Production.</p>
        <div className="video-check-tools"><button type="button" onClick={()=>review(waiting[0]!.id)}>Watch and approve</button>
          <button type="button" disabled={blocked} onClick={()=>production.setAsking({title:`Approve ${count(waiting.length,'shot')} without watching?`,confirm:'Approve all',lines:['Every shot that is ready is approved as it is now.','You can still watch the whole video before you export it.'],run:()=>void act('Approving every shot','/approve-all-shots',{fps,expectedVersions:Object.fromEntries(ready.map(q=>[q.id,q.fingerprint]))})})}>Approve all {waiting.length}</button></div></section>}
      <section aria-label="AI look" className="check-ai"><h3>AI look</h3>
        <p className="muted">{look.seen.length&&!look.stale.length?'What the AI noticed is in the lists below.':'This device cannot judge whether a thing is too big for the story, or an action is the wrong one. An AI can: it compares pictures of each shot with the script.'} It can be wrong, so watch the shot too.</p>
        {look.look?.job&&!look.looking&&look.look.job.state!=='completed'&&<p role="alert" className="error">{look.look.job.detail}</p>}{look.error&&<p role="alert" className="error">{look.error}</p>}
        {look.sending?<Progress label={look.sending}/>:look.looking?<Progress label={look.look!.job!.stage}/>:<button type="button" className="ai-button" disabled={blocked||!look.targets.length} onClick={look.ask}><AiMark/> {look.seen.length&&!look.stale.length?'Look again':'AI look'} ({count(look.targets.length,'request')})</button>}
      </section>
      <FixAll fixes={fixes} items={items} blocked={blocked} onAsk={setAsking} base={base} fps={fps} format={project.format} sheet={sheet}/>
      {scenes.map((id,n)=>{
        const own=sheet.shots.filter(q=>q.sceneId===id),shown=own.filter(q=>!onlyWrong||wrong.has(q.id));if(!shown.length)return null;
        return <section key={id} aria-label={'Scene '+(n+1)}><h3>Scene {n+1} · {own[0]!.sceneTitle}</h3><ul>{shown.map(q=>{
          const mine=findings.filter(f=>f.shotId===q.id),checked=saved[q.id]?.sign===signs.get(q.id),asked=look.seen.some(s=>s.shotIds.includes(q.id)),picture=shotPictures.get(q.id),title=`Shot ${own.indexOf(q)+1} · ${q.title}`;
          return <li key={q.id}><details className="check-shots video-check-shot"><summary>{picture&&<span className="video-check-thumb"><img src={picture} alt=""/></span>}<span><strong>{title}</strong><small className="muted">{mine.length?mine.map(f=>f.text).join(' '):q.seconds+' seconds'}</small></span>
            <span className="vi-pill" data-rating={!checked&&!mine.length?undefined:mine.length?'Look again':'Good'}>{mine.length?`${mine.length} to fix`:checked?'Good':'Not checked'}</span></summary>
            {picture&&<img className="video-check-picture" src={picture} alt={`${title}: near the start, in the middle and near the end`}/>}
            <ul>{videoLines.map(l=>{
              const rows=mine.filter(f=>f.line===l.id),state=rows.length?'warn':l.id==='place'?asked?'pass':'todo':checked?'pass':'todo',Icon=state==='warn'?AlertTriangle:state==='pass'?Check:Circle;
              return <li key={l.id} className="check-line" aria-label={l.label+': '+(state==='warn'?'Look again':state==='pass'?'Passed':'Not checked')}><div><i data-state={state}><Icon size={14} aria-hidden="true"/></i><span>{l.label}</span><small className="muted">{state==='todo'?l.id==='place'?'Needs the AI look':'Not checked':state==='pass'&&!asked&&(l.id==='size'||l.id==='action')?'Basic check only':''}</small></div>{rows.length>0&&<ul className="video-check-problems">{rows.map(problem)}</ul>}</li>;})}</ul>
            <button type="button" disabled={!!work} onClick={()=>setFixing({line:'moves',tab:'Motion & Animation',shotId:q.id,sceneId:q.sceneId,text:'Watch the shot and change what you like.'})}>Watch and change this shot</button>
          </details></li>;})}</ul></section>;})}
    </div>
    <div className="check-actions"><small className="muted">{passed?sheet.approvals.compose?'':'Everything passed. Continue also approves the composition.':work||!done?'Publish & Export opens when the check has passed.':findings.length?`Publish & Export opens when ${findings.length===1?'the last thing is':`all ${findings.length} things are`} fixed or kept.`:waiting.length?'Publish & Export opens when every shot is approved.':''}</small><button type="button" onClick={onClose}>Close</button><button type="button" className="primary" disabled={!passed} onClick={ask.proceed}>Continue to Publish &amp; Export</button></div>
    {asking&&fixes.data&&<FixConfirm fixes={fixes} items={asking} onClose={()=>setAsking(null)}/>}
    {look.confirm}
  </Popup>;
}
