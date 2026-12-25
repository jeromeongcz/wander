import {request} from '../api.ts';
import {drawSequence} from '../../shared/sequence-frame.ts';
import {checkSignature,reframes,type CheckResult,type CheckSheet,type Finding} from '../../shared/shot-check.ts';
import {hurriedCaption,inEachOther,moments,nothingHappens,pictureFindings,voiceLevel,type DrawnShot} from './shot-quality.ts';
import {media,type Preview,type Sheet} from './production-types.ts';

const pause=()=>new Promise(done=>setTimeout(done,0));
const message=(e:unknown,fallback:string)=>e instanceof Error?e.message:fallback;
type Work={base:string;format:string;fps:number};

/** Draws every shot and listens to every recording. The popup and an automatic run both use this. */
export async function runChecks({base,format,fps,scenes,step,pictures=false}:Work&{/** Only what can be seen: recordings and music are not opened. */pictures?:boolean;scenes:{id:string;title:string}[];step:(label:string,done:number,total:number)=>void}):Promise<CheckResult>{
  const findings:Finding[]=[],skipped:CheckResult['skipped']={};
  const fresh=await request<Sheet>(base),own=scenes.filter(s=>fresh.shots.some(q=>q.sceneId===s.id)),voices=pictures?[]:fresh.audio.filter(a=>['narration','dialogue'].includes(a.kind)&&(a.assetId||a.pending)),total=fresh.shots.length+voices.length;
  const names=new Map((fresh.stickCast??[]).map(c=>[c.id,c.name])),nameOf=(id:string)=>names.get(id)??'Someone';
  let done=0;const tell=async(label:string)=>{step(label,done,total);await pause();};
  for(const scene of own){
    await tell('Checking '+scene.title);let data:Preview;
    try{data=await request<Preview>(base+'/preview',{sceneId:scene.id,fps,visualOnly:true});}
    catch(e){findings.push({line:'plays',sceneId:scene.id,tab:'Motion & Animation',text:message(e,'This scene could not be played.')});done+=fresh.shots.filter(q=>q.sceneId===scene.id).length;continue;}
    for(const shot of data.shots as DrawnShot[]){
      const at={sceneId:scene.id,shotId:shot.id};
      try{
        const seen=pictureFindings(shot,format,nameOf);findings.push(...seen.findings.map(f=>({...f,...at})));
        if(!seen.faces&&shot.stick)skipped.framed=skipped.covered='Not checked while a 3D world is on.';
        const inside=inEachOther(shot,nameOf);if(inside)findings.push({...at,line:'apart',tab:'Motion & Animation',text:inside});
        if(nothingHappens(shot,fresh.audio.some(a=>a.shotId===shot.id&&a.kind==='dialogue')))findings.push({...at,line:'moves',tab:'Motion & Animation',text:'Nobody does anything here; only the picture drifts.'});
        const quick=hurriedCaption(shot);if(quick)findings.push({...at,line:'readable',tab:'Captions',text:quick});
      }catch(e){findings.push({...at,line:'plays',tab:'Motion & Animation',text:message(e,'This shot could not be drawn.')});}
      done++;await tell('Checking '+scene.title);
    }
  }
  const listen=new OfflineAudioContext(1,1,44100);
  for(const cue of voices){
    const at={shotId:cue.shotId,sceneId:fresh.shots.find(q=>q.id===cue.shotId)?.sceneId,cueId:cue.id,tab:'Audio' as const},id=cue.pending?.assetId??cue.assetId!;
    await tell('Listening to '+cue.title);
    try{
      const file=await fetch(media(id));if(!file.ok)throw new Error();
      const sound=await listen.decodeAudioData(await file.arrayBuffer()),{db,clipped}=voiceLevel(sound.getChannelData(0),sound.sampleRate),level=db+20*Math.log10(Math.max(1e-3,cue.pending?1:cue.mix.gain));
      if(level<-36)findings.push({...at,line:'voice',text:cue.title+' is very quiet.'});if(clipped>.0005)findings.push({...at,line:'voice',text:cue.title+' sounds distorted.'});
    }catch{findings.push({...at,line:'plays',text:'The recording for '+cue.title+' could not be opened.'});}
    done++;
  }
  for(const id of new Set(pictures?[]:[...(fresh.placements??[]),...(fresh.intro?[fresh.intro]:[])].map(p=>p.assetId))){const file=await fetch(media(id),{headers:{range:'bytes=0-1'}}).catch(()=>null);if(!file?.ok)findings.push({line:'plays',tab:'Audio',text:'A music file in Audio Mixing could not be opened.'});}
  if(!voices.length)skipped.voice='No recordings to listen to yet.';
  if(!voices.some(a=>a.hasAudio))skipped.readable=skipped.captions='Waits for approved recordings';
  return {signature:checkSignature(fresh as unknown as CheckSheet),at:Date.now(),findings,skipped};
}

/** For each shot whose face is missing or hidden: the first other framing that shows it, as its place in `reframes`. Nothing is saved here. */
export async function findFraming({base,format,fps,shotIds}:Work&{shotIds:string[]}){
  const out:{shotId:string;main:string;pick:number}[]=[];
  for(const shotId of shotIds){
    const shot=(await request<Preview>(base+'/preview',{shotId,fps,visualOnly:true})).shots[0] as DrawnShot|undefined;if(!shot?.stick)continue;
    const faces=(stage:unknown)=>{const seen=pictureFindings({...shot,stick:{...shot.stick!,stage} as DrawnShot['stick']},format,id=>id);return {...seen,lines:seen.findings.filter(f=>f.tab!=='Captions').map(f=>f.line)};};
    const now=faces(shot.stick.stage);if(!now.main||!now.lines.some(l=>l==='framed'||l==='covered'))continue;
    const tried:ReturnType<typeof faces>[]=[];for(const stage of reframes(shot.stick.stage as object,now.main)){await pause();tried.push(faces(stage));}
    // The check forgives a face seen only once; a new framing should keep it in the picture and clear. Failing that, in the picture, then whatever the check accepts.
    const fine=tried.map(q=>!q.lines.length);let pick=-1;
    for(const good of [(i:number)=>fine[i]&&tried[i]!.seen>=.75&&tried[i]!.hidden<.15,(i:number)=>fine[i]&&tried[i]!.seen>=.75,(i:number)=>fine[i],(i:number)=>now.lines.includes('framed')&&!tried[i]!.lines.some(l=>l==='framed'||l==='visible')])
      if(pick<0)pick=tried.findIndex((_,i)=>good(i));
    if(pick>=0)out.push({shotId,main:now.main,pick});
  }
  return out;
}

/** One picture for a shot: three moments side by side, as a JPEG in base64. */
function strip(shot:DrawnShot,format:string){
  const [w,h]=format==='9:16'?[270,480]:format==='1:1'?[360,360]:[480,270],canvas=document.createElement('canvas'),one=document.createElement('canvas');
  canvas.width=w*3+8;canvas.height=h;one.width=w;one.height=h;const ctx=canvas.getContext('2d')!,frame=one.getContext('2d')!,times=moments(shot.seconds);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,h);
  [times[0]!,times[1]!,times[3]!].forEach((t,i)=>{drawSequence(frame,w,h,shot as never,new Map(),t);ctx.drawImage(one,i*(w+4),0);});
  return canvas.toDataURL('image/jpeg',.82).split(',')[1]!;
}
/** The pictures an AI look needs: every shot of the wanted scenes, with the last shot of the scene before. */
export async function drawScenes({base,format,fps,order,wanted,step}:Work&{order:string[];wanted:string[];step?:(done:number,total:number)=>void}){
  const shotsOf=async(sceneId:string)=>(await request<Preview>(base+'/preview',{sceneId,fps,visualOnly:true})).shots as DrawnShot[],out=[];
  for(const [i,sceneId] of wanted.entries()){
    step?.(i,wanted.length);await pause();
    const at=order.indexOf(sceneId),before=at>0?(await shotsOf(order[at-1]!)).at(-1):null;
    out.push({sceneId,shots:(await shotsOf(sceneId)).map(q=>({shotId:q.id,picture:strip(q,format)})),...(before?{before:strip(before,format)}:{})});
  }
  return out;
}
