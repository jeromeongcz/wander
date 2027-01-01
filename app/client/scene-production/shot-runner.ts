import {request} from '../api.ts';
import {drawSequence} from '../../shared/sequence-frame.ts';
import {checkSignature,reframes,textHash,type CheckResult,type CheckSheet,type Finding} from '../../shared/shot-check.ts';
import {fromShotCheck,type VideoFinding} from '../../shared/video-check.ts';
import {framingFindings,hurriedCaption,inEachOther,moments,nothingHappens,pictureFindings,voiceLevel,type DrawnShot} from './shot-quality.ts';
import {media,type Preview,type Sheet} from './production-types.ts';

const pause=()=>new Promise(done=>setTimeout(done,0));
const message=(e:unknown,fallback:string)=>e instanceof Error?e.message:fallback;
type Work={base:string;format:string;fps:number};

/** Everything that can be seen in one drawn shot. */
function lookAt(shot:DrawnShot,format:string,nameOf:(id:string)=>string,talks:boolean){
  const seen=pictureFindings(shot,format,nameOf),findings:Finding[]=[...seen.findings];
  const inside=inEachOther(shot,nameOf);if(inside)findings.push({shotId:shot.id,line:'apart',tab:'Motion & Animation',text:inside});
  if(nothingHappens(shot,talks))findings.push({shotId:shot.id,line:'moves',tab:'Motion & Animation',text:'Nobody does anything here; only the picture drifts.'});
  const quick=hurriedCaption(shot);if(quick)findings.push({shotId:shot.id,line:'readable',tab:'Captions',text:quick});
  return {findings,faces:seen.faces};
}
export type Look={/** Everything the shot was drawn from. */key:string;findings:Finding[];faces:boolean};
export type Looks=Record<string,Look>;
/** Changes whenever the drawing of a shot or what is said about it can change. */
export function lookKey(shot:DrawnShot,format:string,talks:boolean,cast:unknown):string{
  const {start,end:_end,playStart:_from,playEnd:_to,...own}=shot as DrawnShot&{start?:number;end?:number;playStart?:number;playEnd?:number};
  // Where the shot is in the video only matters to a shake, a scrolling layer and an effect.
  return textHash(JSON.stringify([format,talks,cast??[],shot.camera?.shake||shot.layers?.length||shot.effects?.length?start:null,own]));
}
/** Looks at a shot, unless `looks` has it and it is still drawn from exactly the same. */
function lookOnce(looks:Looks|undefined,shot:DrawnShot,format:string,sheet:Sheet,talks:boolean):Look{
  if(!looks)return {key:'',...lookAt(shot,format,namesIn(sheet),talks)};
  const key=lookKey(shot,format,talks,sheet.stickCast?.map(c=>[c.id,c.name])),old=looks[shot.id];
  return old?.key===key?old:looks[shot.id]={key,...lookAt(shot,format,namesIn(sheet),talks)};
}
/** One recording, opened and listened to. */
async function listenTo(cue:Sheet['audio'][number],listen:OfflineAudioContext):Promise<Finding[]>{
  const at={shotId:cue.shotId,cueId:cue.id,tab:'Audio' as const},out:Finding[]=[];
  try{
    const file=await fetch(media(cue.pending?.assetId??cue.assetId!));if(!file.ok)throw new Error();
    const sound=await listen.decodeAudioData(await file.arrayBuffer()),{db,clipped}=voiceLevel(sound.getChannelData(0),sound.sampleRate),level=db+20*Math.log10(Math.max(1e-3,cue.pending?1:cue.mix.gain));
    if(level<-36)out.push({...at,line:'voice',text:cue.title+' is very quiet.'});if(clipped>.0005)out.push({...at,line:'voice',text:cue.title+' sounds distorted.'});
  }catch{out.push({...at,line:'plays',text:'The recording for '+cue.title+' could not be opened.'});}
  return out;
}
const spoken=(sheet:Sheet)=>sheet.audio.filter(a=>['narration','dialogue'].includes(a.kind)&&(a.assetId||a.pending));
const namesIn=(sheet:Sheet)=>{const names=new Map((sheet.stickCast??[]).map(c=>[c.id,c.name]));return (id:string)=>names.get(id)??'Someone';};

/** Draws every shot and listens to every recording. The popup and an automatic run both use this. */
export async function runChecks({base,format,fps,scenes,step,pictures=false,looks}:Work&{/** What was seen before; what is seen now is added. */looks?:Looks;/** Only what can be seen: recordings and music are not opened. */pictures?:boolean;scenes:{id:string;title:string}[];step:(label:string,done:number,total:number)=>void}):Promise<CheckResult>{
  const findings:Finding[]=[],skipped:CheckResult['skipped']={};
  const fresh=await request<Sheet>(base),own=scenes.filter(s=>fresh.shots.some(q=>q.sceneId===s.id)),voices=pictures?[]:spoken(fresh),total=fresh.shots.length+voices.length;
  let done=0;const tell=async(label:string)=>{step(label,done,total);await pause();};
  for(const scene of own){
    await tell('Checking '+scene.title);let data:Preview;
    try{data=await request<Preview>(base+'/preview',{sceneId:scene.id,fps,visualOnly:true});}
    catch(e){findings.push({line:'plays',sceneId:scene.id,tab:'Motion & Animation',text:message(e,'This scene could not be played.')});done+=fresh.shots.filter(q=>q.sceneId===scene.id).length;continue;}
    for(const shot of data.shots as DrawnShot[]){
      const at={sceneId:scene.id,shotId:shot.id};
      try{
        const seen=lookOnce(looks,shot,format,fresh,fresh.audio.some(a=>a.shotId===shot.id&&a.kind==='dialogue'));findings.push(...seen.findings.map(f=>({...f,...at})));
        if(!seen.faces&&shot.stick)skipped.framed=skipped.covered='Not checked while a 3D world is on.';
      }catch(e){findings.push({...at,line:'plays',tab:'Motion & Animation',text:message(e,'This shot could not be drawn.')});}
      done++;await tell('Checking '+scene.title);
    }
  }
  const listen=new OfflineAudioContext(1,1,44100);
  for(const cue of voices){
    await tell('Listening to '+cue.title);
    const sceneId=fresh.shots.find(q=>q.id===cue.shotId)?.sceneId;findings.push(...(await listenTo(cue,listen)).map(f=>({...f,sceneId})));
    done++;
  }
  for(const id of new Set(pictures?[]:[...(fresh.placements??[]),...(fresh.intro?[fresh.intro]:[])].map(p=>p.assetId))){const file=await fetch(media(id),{headers:{range:'bytes=0-1'}}).catch(()=>null);if(!file?.ok)findings.push({line:'plays',tab:'Audio',text:'A music file in Audio Mixing could not be opened.'});}
  if(!voices.length)skipped.voice='No recordings to listen to yet.';
  if(!voices.some(a=>a.hasAudio))skipped.readable=skipped.captions='Waits for approved recordings';
  return {signature:checkSignature(fresh as unknown as CheckSheet),at:Date.now(),findings,skipped};
}

/** What Check video saw in one shot, kept until something in that shot changes. */
export type ShotSeen={sign:string;findings:VideoFinding[]};
/** Three moments of each shot side by side. Only for this visit: they are drawn again with the next check. */
export const shotPictures=new Map<string,string>();
/** Looks at and listens to the given shots, one after the other. */
export async function checkVideo({base,format,fps,sheet,signs,shotIds,step,looks}:Work&{/** What was seen before; what is seen now is added. */looks?:Looks;sheet:Sheet;/** Left out by an automatic run, which shows no pictures. */signs?:Map<string,string>;shotIds:string[];step:(label:string,done:number,total:number)=>void}){
  const out:Record<string,ShotSeen>={},nameOf=namesIn(sheet),wanted=new Set(shotIds),listen=new OfflineAudioContext(1,1,44100);let done=0;
  for(const [i,sceneId] of [...new Set(sheet.shots.map(q=>q.sceneId))].entries()){
    const own=sheet.shots.filter(q=>q.sceneId===sceneId&&wanted.has(q.id));if(!own.length)continue;
    const label=(id:string)=>`Scene ${i+1} · Shot ${sheet.shots.filter(q=>q.sceneId===sceneId).findIndex(q=>q.id===id)+1}`;
    step(label(own[0]!.id),done,wanted.size);await pause();
    let data:Preview|null=null,failed='';try{data=await request<Preview>(base+'/preview',{sceneId,fps,visualOnly:true,videoLooks:true});}catch(e){failed=message(e,'This scene could not be played.');}
    for(const q of own){
      step(label(q.id),done,wanted.size);await pause();
      const shot=data?.shots.find(x=>x.id===q.id) as DrawnShot|undefined,found:Finding[]=[];let framing:VideoFinding[]=[];
      if(!shot)found.push({line:'plays',shotId:q.id,tab:'Motion & Animation',text:failed||'This shot could not be played.'});
      else try{
        const talks=sheet.audio.some(a=>a.shotId===q.id&&a.kind==='dialogue');found.push(...lookOnce(looks,shot,format,sheet,talks).findings);framing=framingFindings(shot,format,nameOf,sheet.shots.find(x=>x.sceneId===sceneId)?.id===q.id);
        if(signs)shotPictures.set(q.id,'data:image/jpeg;base64,'+strip(shot,format));
      }catch(e){found.push({line:'plays',shotId:q.id,tab:'Motion & Animation',text:message(e,'This shot could not be drawn.')});}
      for(const cue of spoken(sheet).filter(a=>a.shotId===q.id))found.push(...await listenTo(cue,listen));
      out[q.id]={sign:signs?.get(q.id)??'',findings:[...found.flatMap(f=>fromShotCheck({...f,sceneId})),...framing]};done++;
    }
  }
  return out;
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
