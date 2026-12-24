import {useEffect,useMemo,useRef,useState} from 'react';
import {AlertTriangle,Check,Circle,Minus,X} from 'lucide-react';
import {request} from '../api.ts';
import {Popup} from '../popup.tsx';
import {Progress} from '../progress.tsx';
import {AiConfirmDialog,AiMark} from '../ai-confirm.tsx';
import {useRemembered} from '../remember.ts';
import {drawSequence} from '../../shared/sequence-frame.ts';
import {checkLines,checkSignature,isMust,planFindings,rate,type CheckResult,type CheckSheet,type Finding,type LineId} from '../../shared/shot-check.ts';
import {ShotFix} from './shot-fix.tsx';
import type {ReferenceDesk} from '../production-references.tsx';
import {hurriedCaption,moments,nothingHappens,pictureFindings,voiceLevel,type DrawnShot} from './shot-quality.ts';
import {media,shotLabel,type Preview,type Sheet} from './production-types.ts';
import type {Production} from './use-production.ts';

/** Asked for from the bottom bar: `check` opens the popup, `continue` goes on when the last check still holds. */
export type CheckAsk={open:''|'check'|'continue';allowed:boolean;close:()=>void;proceed:()=>void};
const lookLines=[['place','The place matches the story'],['subjects','The right people and things are there'],['action','Actions and expressions match the words'],['clarity','The shot is clear and well arranged'],['continuity','It follows on from the shot before']] as const;
type LookId=typeof lookLines[number][0];
type LookShot=Record<LookId,'good'|'problem'|'unsure'>&{problems:{check:LookId;what:string;fix:string}[]};
type Look={route:{provider:string;model:string;reasoning?:string}|null;job:{id:string;state:string;stage:string;detail:string|null}|null;scenes:{sceneId:string;title:string;current:boolean;shotIds:string[];shots:LookShot[]|null}[]};
/** Lines the saved plan answers by itself, without drawing or listening. */
const planLines=new Set<LineId>(['scenes','references','recorded','fits','approved','music','stock','voices','captions']);
const pause=()=>new Promise(done=>setTimeout(done,0));
const message=(e:unknown,fallback:string)=>e instanceof Error?e.message:fallback;

export function ShotCheck({production,ask,references}:{production:Production;ask:CheckAsk;references?:ReferenceDesk}){
  const {project,base,fps,planning,sheet,setScene,setShot,onPlanShots,reload,busy,act}=production;
  const [saved,setSaved]=useRemembered<CheckResult|null>(project.id+'.shotCheck',null,v=>!!v&&Array.isArray((v as CheckResult).findings));
  const [work,setWork]=useState<{label:string;done:number;total:number}|null>(null),[error,setError]=useState('');
  const [look,setLook]=useState<Look|null>(null),[lookError,setLookError]=useState(''),[confirming,setConfirming]=useState(false),[sending,setSending]=useState('');
  const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const [fixing,setFixing]=useState<(Finding&{note?:string})|null>(null);
  const scenes=useMemo(()=>!sheet?[]:planning?.scenes.length?planning.scenes.map(s=>({id:s.id,title:s.title})):[...new Map(sheet.shots.map(q=>[q.sceneId,{id:q.sceneId,title:q.sceneTitle}])).values()],[sheet,planning]);
  const signature=useMemo(()=>sheet?checkSignature(sheet as unknown as CheckSheet):'',[sheet]);
  // What the plan and approvals say is always current; what was drawn and listened to holds until something in it changes.
  const plan=useMemo(()=>sheet?planFindings(sheet as unknown as CheckSheet,scenes):[],[sheet,scenes]);
  const result=saved?.signature===signature?saved:null,all=[...plan,...(result?.findings??[])],must=all.filter(isMust).length,ready=!!result&&!must&&ask.allowed;
  // Straight through when the last check passed and nothing changed since.
  const [opened,setOpened]=useState(false),was=useRef<{scene:string;shot:string}|null>(null);
  useEffect(()=>{if((!fixing||!ask.open)&&was.current){setScene(was.current.scene);setShot(was.current.shot);was.current=null;}},[fixing,ask.open]);
  useEffect(()=>{if(ask.open==='continue'&&ready){ask.close();ask.proceed();}else{setOpened(!!ask.open);setFixing(null);}},[ask.open]);
  const loadLook=async()=>{try{const next=await request<Look>('/projects/'+project.id+'/shot-look');if(live.current){setLook(next);setLookError('');}return next;}catch(e){if(live.current)setLookError(message(e,'The AI look could not be read.'));return null;}};
  useEffect(()=>{if(opened)void loadLook();},[opened,signature]);
  const looking=look?.job?.state==='running';
  useEffect(()=>{if(!looking)return;const timer=setInterval(()=>void loadLook(),2500);return()=>clearInterval(timer);},[looking]);
  if(!opened||!sheet)return null;

  const names=new Map((sheet.stickCast??[]).map(c=>[c.id,c.name])),nameOf=(id:string)=>names.get(id)??'Someone';
  const where=(f:{sceneId?:string;shotId?:string})=>f.shotId?shotLabel(sheet,f.shotId):f.sceneId?'Scene '+(scenes.findIndex(s=>s.id===f.sceneId)+1):'';

  async function check(){
    setError('');const findings:Finding[]=[],skipped:CheckResult['skipped']={};
    try{
      const fresh=await request<Sheet>(base),own=scenes.filter(s=>fresh.shots.some(q=>q.sceneId===s.id)),voices=fresh.audio.filter(a=>['narration','dialogue'].includes(a.kind)&&(a.assetId||a.pending)),total=fresh.shots.length+voices.length;
      let done=0;const step=async(label:string)=>{if(!live.current)throw new Error('stopped');setWork({label,done,total});await pause();};
      for(const scene of own){
        await step('Checking '+scene.title);let data:Preview;
        try{data=await request<Preview>(base+'/preview',{sceneId:scene.id,fps,visualOnly:true});}
        catch(e){findings.push({line:'plays',sceneId:scene.id,tab:'Motion & Animation',text:message(e,'This scene could not be played.')});done+=fresh.shots.filter(q=>q.sceneId===scene.id).length;continue;}
        for(const shot of data.shots as DrawnShot[]){
          const at={sceneId:scene.id,shotId:shot.id};
          try{
            const seen=pictureFindings(shot,project.format,nameOf);findings.push(...seen.findings.map(f=>({...f,...at})));
            if(!seen.faces&&shot.stick)skipped.framed=skipped.covered='Not checked while a 3D world is on.';
            if(nothingHappens(shot,fresh.audio.some(a=>a.shotId===shot.id&&a.kind==='dialogue')))findings.push({...at,line:'moves',tab:'Motion & Animation',text:'Nobody does anything here; only the picture drifts.'});
            const quick=hurriedCaption(shot);if(quick)findings.push({...at,line:'readable',tab:'Captions',text:quick});
          }catch(e){findings.push({...at,line:'plays',tab:'Motion & Animation',text:message(e,'This shot could not be drawn.')});}
          done++;await step('Checking '+scene.title);
        }
      }
      const listen=new OfflineAudioContext(1,1,44100);
      for(const cue of voices){
        const at={shotId:cue.shotId,sceneId:fresh.shots.find(q=>q.id===cue.shotId)?.sceneId,cueId:cue.id,tab:'Audio' as const},id=cue.pending?.assetId??cue.assetId!;
        await step('Listening to '+cue.title);
        try{
          const file=await fetch(media(id));if(!file.ok)throw new Error();
          const sound=await listen.decodeAudioData(await file.arrayBuffer()),{db,clipped}=voiceLevel(sound.getChannelData(0),sound.sampleRate),level=db+20*Math.log10(Math.max(1e-3,cue.pending?1:cue.mix.gain));
          if(level<-36)findings.push({...at,line:'voice',text:cue.title+' is very quiet.'});if(clipped>.0005)findings.push({...at,line:'voice',text:cue.title+' sounds distorted.'});
        }catch{findings.push({...at,line:'plays',text:'The recording for '+cue.title+' could not be opened.'});}
        done++;
      }
      for(const id of new Set((fresh.placements??[]).map(p=>p.assetId))){const file=await fetch(media(id),{headers:{range:'bytes=0-1'}}).catch(()=>null);if(!file?.ok)findings.push({line:'plays',tab:'Audio',text:'A music file in Audio Mixing could not be opened.'});}
      if(!voices.length)skipped.voice='No recordings to listen to yet.';
      if(!voices.some(a=>a.hasAudio))skipped.readable=skipped.captions='Waits for approved recordings';
      if(!live.current)return;
      setSaved({signature:checkSignature(fresh as unknown as CheckSheet),at:Date.now(),findings,skipped});await reload();
    }catch(e){if(live.current)setError(message(e,'The check did not finish.'));}
    finally{if(live.current)setWork(null);}
  }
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

  /** One picture per shot: three moments side by side. */
  const strip=(shot:DrawnShot)=>{
    const [w,h]=project.format==='9:16'?[270,480]:project.format==='1:1'?[360,360]:[480,270],canvas=document.createElement('canvas'),one=document.createElement('canvas');
    canvas.width=w*3+8;canvas.height=h;one.width=w;one.height=h;const ctx=canvas.getContext('2d')!,frame=one.getContext('2d')!,times=moments(shot.seconds);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,h);
    [times[0]!,times[1]!,times[3]!].forEach((t,i)=>{drawSequence(frame,w,h,shot as never,new Map(),t);ctx.drawImage(one,i*(w+4),0);});
    return canvas.toDataURL('image/jpeg',.82).split(',')[1]!;
  };
  const stale=look?.scenes.filter(s=>!s.current)??[],targets=stale.length?stale:look?.scenes??[];
  async function send(){
    setConfirming(false);setLookError('');
    try{
      const draw=async(sceneId:string)=>(await request<Preview>(base+'/preview',{sceneId,fps,visualOnly:true})).shots as DrawnShot[],out=[];
      for(const [i,item] of targets.entries()){
        setSending(`Drawing scene ${i+1} of ${targets.length}`);await pause();
        const order=look!.scenes.findIndex(s=>s.sceneId===item.sceneId),before=order>0?(await draw(look!.scenes[order-1]!.sceneId)).at(-1):null;
        out.push({sceneId:item.sceneId,shots:(await draw(item.sceneId)).map(q=>({shotId:q.id,picture:strip(q)})),...(before?{before:strip(before)}:{})});
      }
      setSending('Sending to the AI');
      await request('/projects/'+project.id+'/shot-look',{confirm:true,route:look!.route,scenes:out});await loadLook();
    }catch(e){if(live.current)setLookError(message(e,'The AI look did not start.'));}
    finally{if(live.current)setSending('');}
  }
  const found=(look?.scenes??[]).flatMap(s=>s.current&&s.shots?s.shots.flatMap((q,i)=>q.problems.map(p=>({...p,sceneId:s.sceneId,shotId:s.shotIds[i]!}))):[]),seen=(look?.scenes??[]).filter(s=>s.current&&s.shots);
  const item=(key:string,f:Finding&{note?:string})=><li key={key}><span>{where(f)&&<strong>{where(f)}: </strong>}{f.text}{f.note&&<small className="muted"> {f.note}</small>}</span><button type="button" onClick={()=>fix(f)}>{f.line==='approved'?'Review':f.line==='scenes'?'Open':'Fix'}</button></li>;
  /** What can be done about a whole line at once. */
  const together=(id:LineId)=>{
    if(id==='fits'&&plan.some(f=>f.line==='fits'&&f.cueId)){const waiting=sheet.audio.some(a=>a.pending?.overlong&&!a.pending.trimmed),kept=sheet.audio.some(a=>a.hasAudio&&a.overlong&&!a.pending);
      return waiting||kept?<button type="button" className="primary" disabled={busy} onClick={()=>void act(waiting?'Trimming silence':'Fitting the lines','/audio-fit',waiting?{waiting:true}:{auto:true})}>{waiting?'Trim silence from the waiting lines':'Fit every line automatically'}</button>:null;}
    if(id==='recorded'||id==='references'){const first=plan.find(f=>f.line===id);return first&&plan.filter(f=>f.line===id).length>1?<button type="button" className="primary" onClick={()=>fix({...first,sceneId:undefined,shotId:undefined,text:id==='recorded'?'Hear the new recordings and approve them.':'Look at each reference and approve it.'})}>{id==='recorded'?'Hear and approve them here':'See and approve them here'}</button>:null;}
    if(id==='approved'){const first=sheet.approvals.shots.find(q=>q.ready&&!q.approved);return first?<button type="button" className="primary" onClick={()=>fix({line:'approved',tab:'Motion & Animation',sceneId:first.sceneId,shotId:first.id,text:shotLabel(sheet,first.id)})}>Review them one by one</button>:null;}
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
        return row(l.id,l.label,!saved&&!result||!result&&!planLines.has(l.id)?'todo':own.length?l.must?'fail':'warn':off?'skip':'pass',own.length?'':off??(result&&l.id==='music'&&!sheet.placements?.length?'No music added':''),saved||result?own.map((f,i)=>item(l.id+i,f)):[],together(l.id));})}</ul></section>)}
      {result&&<details className="check-shots"><summary><strong>Each shot</strong><small className="muted">{count('Good')} good · {count('Look again')} to look at · {count('Must fix')} to fix</small></summary>
        <ul>{ratings.map(({q,rating})=><li key={q.id}><button type="button" onClick={()=>{const worst=all.filter(f=>f.shotId===q.id&&f.line!=='approved'&&f.line!=='recorded').sort((a,b)=>Number(isMust(b))-Number(isMust(a)))[0];fix(worst??{line:'approved',tab:'Motion & Animation',sceneId:q.sceneId,shotId:q.id,text:q.title});}}><span>{shotLabel(sheet,q.id)} · {q.title}</span><span className="vi-pill" data-rating={rating}>{rating}</span></button></li>)}</ul></details>}
      {error&&<p role="alert" className="error">{error}</p>}
      {work?<Progress label={work.label} done={work.done} total={work.total}/>:<button type="button" className={result?'':'primary'} onClick={()=>void check()}>{result?'Check again':'Check shots'}</button>}
      <section aria-label="AI look" className="check-ai"><h3>AI look</h3>
        <p className="muted">An AI compares pictures of your shots with the story. It is advice only and can be wrong, so still watch each shot.</p>
        <ul>{lookLines.map(([id,label])=>{const own=found.filter(p=>p.check===id),unsure=seen.reduce((n,s)=>n+s.shots!.filter(q=>q[id]==='unsure').length,0);
          return row('look-'+id,label,!seen.length?'todo':own.length?'warn':'pass',own.length?'':seen.length?unsure?`Passed · unsure about ${unsure}`:'':'',own.map((p,i)=>item(id+i,{line:'framed',tab:'Motion & Animation',sceneId:p.sceneId,shotId:p.shotId,text:p.what,note:p.fix?'Try: '+p.fix:undefined})));})}</ul>
        {seen.length>0&&stale.length>0&&!looking&&<p className="muted">{stale.length} {stale.length===1?'scene has':'scenes have'} changed or not been looked at.</p>}
        {look?.job&&!looking&&look.job.state!=='completed'&&<p role="alert" className="error">{look.job.detail}</p>}
        {lookError&&<p role="alert" className="error">{lookError}</p>}
        {sending?<Progress label={sending}/>:looking?<Progress label={look!.job!.stage}/>:<button type="button" disabled={!look||!targets.length||!production.online||!!work} onClick={()=>look?.route?setConfirming(true):setLookError('Choose an AI in Settings first.')}><AiMark/> {seen.length&&!stale.length?'Look again':'AI look'} ({targets.length} {targets.length===1?'request':'requests'})</button>}
      </section>
    </div>
    <div className="check-actions"><button type="button" onClick={ask.close}>Close</button><button type="button" className="primary" disabled={!ready} title={ready?undefined:!ask.allowed?'Every shot must be approved first.':'Check the shots first.'} onClick={()=>{ask.close();ask.proceed();}}>Continue to Video Production</button></div>
    {confirming&&look?.route&&<AiConfirmDialog ask={{title:'Let the AI look at your shots?',route:look.route.provider+' · '+look.route.model,provider:look.route.provider,lines:[`${targets.length} ${targets.length===1?'request':'requests'}, one for each scene.`,'Sends three small pictures of every shot, with that scene’s script and character descriptions.','Nothing is changed or approved.'],confirm:'Yes, use AI'}} onCancel={()=>setConfirming(false)} onConfirm={()=>void send()}/>}
  </Popup>;
}
