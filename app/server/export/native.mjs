import {cleanEnvironment,stopCommand} from '../platform.mjs';
import {cueFadeFilters} from '../../shared/cue-envelope.ts';
import {sequenceLayerFrames} from '../../shared/sequence-frame.ts';
import { spawn } from 'node:child_process';
import { cp,link,rename,writeFile,mkdir,stat } from 'node:fs/promises';
import { join,dirname,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { CreativeError } from '../creative/providers.mjs';
import { qcArgs, qualityReport } from './quality.mjs';
import { nativeAudio, nativeAudioWindow } from '../audio/native-track.mjs';
import { windowTrack, windowCue } from '../../shared/shot-window.ts';
import { masterAudioPlan, masterAudioMarkup } from './master-audio.mjs';
import { watermarkPlaces } from '../../shared/watermark.ts';
import { paintedStyles } from '../../shared/stick/treatment.mjs';
import { defaultCaptionStyle, drawTitleCard, emptyTitle, titleAlpha, titleSeconds } from '../../shared/export-look.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const cli=join(root,'node_modules','hyperframes','dist','cli.js');
const gsap=join(root,'node_modules','gsap','dist','gsap.min.js');
const fail=(m)=>new CreativeError(422,m,'render');
const env=()=>cleanEnvironment();

// The limit only ends a program that hangs. Everything runs many times slower on a busy computer, so keep it far above the usual time.
// idle: the limit counts from the last output, so a long render that still reports progress is never cut off.
export function operation(bin,args,{cwd,signal,onLine,environment=env(),timeout=30*60_000,idle=false,withLog=false}={}){
  return new Promise((resolve,reject)=>{
    const limit=new AbortController(),clock=setTimeout(()=>limit.abort(),timeout).unref();
    const stop=signal?AbortSignal.any([signal,limit.signal]):limit.signal;
    if(stop.aborted){clearTimeout(clock);reject(fail('Rendering cancelled.'));return;}
    const group=process.platform!=='win32';
    const p=spawn(bin,args,{cwd,env:environment,detached:group,shell:false,stdio:['ignore','pipe','pipe']});
    let buf='',out='', lines='',timer;
    const logLimit=withLog?100_000:3_000;
    // Windows has no process groups: taskkill ends the program and everything it started (the browser, FFmpeg).
    const terminate=sig=>{try{if(!p.pid)return;if(group)process.kill(-p.pid,sig);else{const [cmd,args]=stopCommand(p.pid);spawn(cmd,args,{stdio:'ignore',shell:false}).on('error',()=>p.kill(sig));}}catch{/* already exited */}};
    const abort=()=>{terminate('SIGTERM');timer=setTimeout(()=>terminate('SIGKILL'),2500);timer.unref();};
    stop.addEventListener('abort',abort,{once:true});
    p.stdout.on('data',data=>{
      if(idle&&!stop.aborted)clock.refresh();
      buf+=data;
      if(out.length<1_000_000)out+=data;
      let i;while((i=buf.indexOf('\n'))>=0){onLine?.(buf.slice(0,i));buf=buf.slice(i+1);}
      if(buf.length>200_000)buf='';
    });
    p.stderr.on('data',data=>{if(lines.length<logLimit)lines+=data.toString().slice(0,logLimit-lines.length);});
    p.once('error',()=>{stop.removeEventListener('abort',abort);clearTimeout(timer);clearTimeout(clock);reject(fail('Install the local HyperFrames prerequisites (Chromium and FFmpeg/FFprobe).'));});
    p.once('close',code=>{
      stop.removeEventListener('abort',abort);clearTimeout(timer);clearTimeout(clock);
      if(stop.aborted)reject(fail(signal?.aborted?'Rendering cancelled.':idle?'The renderer stopped responding.':'Local export exceeded its time limit.'));
      else if(code===0)resolve(withLog?{out,log:lines}:out);
      else if(/low disk space|ENOSPC|no space left on device/i.test(out+lines))reject(fail('Not enough free disk space for rendering. Free space on the workspace and temporary-file drives, then retry. HyperFrames requires at least 1 GB free before rendering.'));
      else if(/browser|chrome|chromium/i.test(out+lines))reject(fail('HyperFrames could not use Chromium. Check HYPERFRAMES_BROWSER_PATH on the server.'));
      else reject(fail('Native HyperFrames or media validation did not finish. Verify that local media is playable and within scene timing.'));
    });
  });
}
/** Draws a video with the graphics chip, two frames at a time; a computer without one uses its processor. When that breaks off, everything is drawn once more by the processor alone. */
export async function withChip(render,{signal,drawn}){
  try{return await render(['--workers','2']);}
  catch(e){
    // Once every frame is there, the drawing was not what failed.
    if(signal?.aborted||drawn()||/free disk space|Install the local/.test(e.message))throw e;
    console.error('[WanderHub] The video could not be drawn the fast way, so the processor draws it:',e.message);
    return render(['--workers','1','--no-browser-gpu']);
  }
}
const formatPath=(name,override)=>process.env['HYPERFRAMES_'+override+'_PATH']||name;
export async function probe(path,signal){
  const output=await operation(formatPath('ffprobe','FFPROBE'),['-v','error','-show_streams','-show_format','-of','json',path],
    {signal,timeout:2*60_000});
  try {return JSON.parse(output);}catch{throw fail('Media metadata is unreadable.');}
}
export const dimensions=(format,resolution)=>{
  const size=parseInt(resolution);
  if(format==='1:1')return [size,size];
  // A video needs even sides.
  const long=Math.round(size*8/9)*2;
  return format==='9:16'?[size,long]:[long,size];
};
const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','audio/wav':'wav','audio/mpeg':'mp3'};
const sec=(n)=>n.toFixed(6);
const roundFrames=(n,fps)=>Math.max(1,Math.round(n*fps));
// lead and tail are title cards before and after the scenes (seconds, quantized to frames like the scenes). A teaser plays before the first card.
export function makeTimeline(scenes,fps,{lead=0,tail=0}={}){
  const leadFrames=lead>0?roundFrames(lead,fps):0;
  let startFrames=0,titleFrames=null;
  const timeline=scenes.map(s=>{
    if(titleFrames===null&&!s.teaser){titleFrames=startFrames;startFrames+=leadFrames;}
    const frames=roundFrames(s.seconds,fps);
    const result={...s,start:startFrames/fps,seconds:frames/fps,frames};startFrames+=frames;return result;
  });
  const sceneEndFrames=startFrames;
  const frames=startFrames+(tail>0?roundFrames(tail,fps):0);
  return {timeline,frames,duration:frames/fps,titleStart:(titleFrames??0)/fps,leadSeconds:leadFrames/fps,sceneEnd:sceneEndFrames/fps};
}
const timeStamp=(seconds)=>{
  const t=Math.max(0,Math.round(seconds*1000)),pad=(n,w)=>String(n).padStart(w,'0');
  return `${pad(Math.floor(t/3_600_000),2)}:${pad(Math.floor(t/60_000)%60,2)}:${pad(Math.floor(t/1000)%60,2)},${pad(t%1000,3)}`;
};
/** A scene that plays a window of its shot's animation (Phase 8 step 1), not the whole shot. */
function isWindow(s){return (s.animationOffset??0)>0||(s.animationSeconds??s.seconds)>s.seconds+1e-9;}

export function subtitleFile(timeline){
  const cues=[];
  for(const s of timeline){
    if(s.sequence){
      const windowed=isWindow(s);
      for(const c of s.sequence.cues){
        if(!c.text.trim()||!(c.end>c.start))continue;
        const part=windowed?windowCue(c,s.animationOffset??0,s.seconds):{start:c.start,end:c.end};
        if(part)cues.push({start:s.start+part.start,end:s.start+part.end,text:c.text.replace(/[<>\r\n]/g,' ').trim()});
      }
      continue;
    }
    const snd=s.sound,voice=snd?.tracks.find(t=>t.slot==='voice');
    if(!snd?.spec.captions||!voice)continue;
    for(const c of voice.captions){
      const text=c.text.replace(/[<>\r\n]/g,' ').trim();
      if(isWindow(s)){
        // A window shows the caption only while it is inside the window, in window time.
        const part=windowCue({start:c.start+snd.spec.voiceOffset,end:c.end+snd.spec.voiceOffset},s.animationOffset??0,s.seconds);
        if(text&&part&&part.end-part.start>.025)cues.push({start:s.start+part.start,end:s.start+part.end,text});
        continue;
      }
      const start=Math.min(s.seconds,Math.max(0,c.start+snd.spec.voiceOffset));
      const end=Math.min(s.seconds,Math.max(start,c.end+snd.spec.voiceOffset));
      if(text&&end-start>.025)cues.push({start:s.start+start,end:s.start+end,text});
    }
  }
  return cues.map((c,i)=>`${i+1}\n${timeStamp(c.start)} --> ${timeStamp(c.end)}\n${c.text}\n`).join('\n');
}

export async function renderNative(snapshot,{dir,media,assetPaths={},signal,progress}){
  const before=performance.now();
  const [w,h]=dimensions(snapshot.format,snapshot.options.resolution);
  const fps=snapshot.options.fps;
  progress('Reading scene media');
  await cp(gsap,join(dir,'gsap.js'));
  await mkdir(join(dir,'media'),{recursive:true});
  const files=new Map();let references=0;
  const stage=async(a,name)=>{
    if(!a||!ext[a.mime])throw fail('Unsupported media in the selected project.');
    references++;
    const original=assetPaths[a.id]??join(media,a.id),meta=await stat(original,{bigint:true});
    const key=meta.ino>0?`${meta.dev}:${meta.ino}:${a.mime}`:a.id;
    if(files.has(key))return files.get(key);
    const file=`media/${name}.${ext[a.mime]}`;
    try{await link(original,join(dir,file));}catch(e){
      if(e.code!=='EXDEV')throw e;
      await cp(original,join(dir,file));
    }
    files.set(key,file);return file;
  };
  const fadedSources=new Map();
  const stageFaded=async(src,fade,name)=>{
    if(!fade)return src;
    const key=JSON.stringify([src,fade]);if(fadedSources.has(key))return fadedSources.get(key);
    const filters=cueFadeFilters(fade);if(!filters.length)return src;
    const out='media/'+name+'-fade.wav';
    progress('Preparing audio fade envelopes');
    await operation(formatPath('ffmpeg','FFMPEG'),['-nostdin','-v','error','-i',join(dir,src),'-vn','-af',filters.join(','),'-t',sec(fade.end),'-c:a','pcm_s16le','-y',join(dir,out)],{signal});
    fadedSources.set(key,out);return out;
  };
  const stagePiece=async(src,cue,name)=>{
    const out='media/'+name+'-piece.wav',filters=[...cueFadeFilters(cue.fade),`atrim=start=${sec(cue.mediaStart)}:end=${sec(cue.mediaStart+cue.duration)}`,'asetpts=PTS-STARTPTS'];
    progress('Preparing audio placements');
    await operation(formatPath('ffmpeg','FFMPEG'),['-nostdin','-v','error','-i',join(dir,src),'-vn','-af',filters.join(','),'-ar','48000','-c:a','pcm_s16le','-y',join(dir,out)],{signal});
    return out;
  };
  const scenes=[];
  for(let i=0;i<snapshot.scenes.length;i++){
    signal.throwIfAborted();
    const s=snapshot.scenes[i],prefix='s'+i;
    const shot={...(s.teaser?{teaser:true}:{}),sceneId:s.sceneId,shotId:s.id,seconds:s.seconds,kind:s.asset?.mime.startsWith('video/')?'video':'raster',art:{},cast:[],foreground:[],
      mediaStart:s.mediaStart??0,motion:{...s.motion,seconds:s.animationSeconds??s.seconds},animationOffset:s.animationOffset??0,animationSeconds:s.animationSeconds,sound:s.sound?structuredClone(s.sound):undefined};
    if(s.sequence){
      // A shot whose picture is an approved clip keeps the clip as its picture; its audio and cues still come from the sequence.
      shot.kind=s.asset?.mime.startsWith('video/')?'video':'sequence';shot.sequence=structuredClone(s.sequence);
      const sourcePaths=new Map();
      for(const [j,l] of shot.sequence.layers.entries())for(const [k,f] of sequenceLayerFrames(l).entries()){
        const originalSrc=f.src;
        f.src=await stage(f.asset,prefix+'-seq-'+j+'-'+k);delete f.asset;sourcePaths.set(originalSrc,f.src);
      }
      if(isWindow(shot))shot.sequence.audio=shot.sequence.audio.flatMap(t=>{const w=windowTrack(t,shot.animationOffset??0,shot.seconds);return w?[{...t,...w}]:[];});
      // Mask URLs are local API references in the interactive timeline. Stage them for offline rendering.
      const stageMask=async (src,name)=>{
        const match=/^\/api\/assets\/([a-zA-Z0-9_-]+)$/.exec(src);
        if(!match)throw fail('A subject mask has an invalid asset reference.');
        return stage({id:match[1],mime:'image/png'},name);
      };
      for(const [j,e] of (shot.sequence.effects??[]).entries()){
        if(e.maskSourceSrc)e.maskSourceSrc=sourcePaths.get(e.maskSourceSrc)??e.maskSourceSrc;
        if(e.maskSrc)e.maskSrc=await stageMask(e.maskSrc,prefix+'-mask-'+j);
        for(const [k,f] of (e.maskFrames??[]).entries()){
          if(f.sourceSrc)f.sourceSrc=sourcePaths.get(f.sourceSrc)??f.sourceSrc;
          f.src=await stageMask(f.src,prefix+'-mask-'+j+'-'+k);
        }
      }
      for(const [j,t] of shot.sequence.audio.entries()){
        t.src=await stageFaded(await stage(t.asset,prefix+'-seq-audio-'+j),t.fade,prefix+'-seq-audio-'+j);delete t.asset;
      }
    }
    if(s.asset){
      const src=await stage(s.asset,prefix+'-main');
      // A clip is decided by its file, not by the shot kind: a sequence shot that carries an approved clip has kind 'sequence'.
      if(s.asset.mime.startsWith('video/')){
        const meta=await probe(join(dir,src),signal);
        const pic=meta.streams?.find(x=>x.codec_type==='video');
        const duration=Number(pic?.duration??meta.format?.duration);
        if(!pic||!Number.isFinite(duration)||duration<=0)throw fail('A scene clip is invalid.');
        if(!s.fixedLength)shot.seconds=Math.min(60,Math.floor(duration*fps)/fps);
        if(shot.mediaStart+shot.seconds>duration+1/fps)throw fail('A source clip is shorter than its planned scene. Trim the scene or use a longer clip.');
        shot.art.video=src;
      }else shot.art.background=src;
    }
    if(shot.kind==='raster'){
      for(const [j,layer] of s.layers.entries()){
        const src=await stage(layer.asset,prefix+'-layer'+j);
        if(layer.role==='Foreground layer')shot.foreground.push(src);
        if(layer.role==='Character'||layer.role==='Object')shot.cast.push({id:layer.id,src});
      }
    }
    if(shot.sound){
      for(const [j,t] of shot.sound.tracks.entries()){
        t.src=await stage(t.asset,prefix+'-audio'+j);
        if(t.duration===null){
          const meta=await probe(join(dir,t.src),signal);
          const base=meta.streams?.find(x=>x.codec_type==='audio');
          const d=Number(base?.duration??meta.format?.duration);
          if(!base||!Number.isFinite(d)||d<=0)throw fail('An attached audio track is unreadable.');
          t.duration=d;
        }
        delete t.asset;
      }
    }
    scenes.push(shot);
  }
  const introCard=snapshot.options.intro??emptyTitle, outroCard=snapshot.options.outro??emptyTitle;
  const timed=makeTimeline(scenes,fps,{lead:titleSeconds(introCard),tail:titleSeconds(outroCard)});
  const captionStyle=snapshot.options.captionStyle??defaultCaptionStyle;
  const titlesPayload={intro:{text:introCard.text.trim(),seconds:timed.leadSeconds},outro:{text:outroCard.text.trim(),seconds:timed.duration-timed.sceneEnd},start:timed.titleStart,leadSeconds:timed.leadSeconds,sceneEnd:timed.sceneEnd};
  // Master audio (Phase 3): scene sound and background music, from the plan the browser preview also uses.
  let masterAudio='';
  if(snapshot.masterSound){
    const plan=masterAudioPlan({timeline:timed.timeline,masterSound:snapshot.masterSound,videoSeconds:timed.duration,leadSeconds:timed.leadSeconds});
    const staged=new Map();
    for(const cue of plan.sceneCues)if(!staged.has(cue.asset.id))staged.set(cue.asset.id,await stage(cue.asset,'m-scene-'+staged.size));
    const sceneCues=plan.sceneCues.map(c=>({...c,src:staged.get(c.asset.id)}));
    const musicSrc=plan.musicAsset?await stage(plan.musicAsset,'m-music'):null;
    const musicSegments=plan.music.map(s=>({...s,src:musicSrc}));
    const introSrc=plan.intro.length?await stage(plan.introAsset,'m-intro'):null,intro=plan.intro.map(s=>({...s,src:introSrc}));
    // Each placement is cut out with its fades once, by the formula the preview uses, and then only has to be started on time.
    const mix=[];
    for(const [i,cue] of plan.mix.entries())mix.push({...cue,src:await stagePiece(await stage(cue.asset,'m-mix-'+i),cue,'m-mix-'+i),mediaStart:0});
    masterAudio=masterAudioMarkup({sceneCues,musicSegments,intro,mix});
  }
  if(timed.duration>600)throw fail('Export up to 10 minutes at a time.');
  const subtitles=snapshot.options.captions!=='off'?subtitleFile(timed.timeline):'';
  const captionCount=(subtitles.match(/ --> /g)||[]).length;
  const srt=snapshot.options.captions==='off'?null:subtitles;
  for(const s of timed.timeline){
    // A window of an animated shot keeps the shot's full animation length, so its camera moves as it does in the full shot.
    s.motion.seconds=s.animationSeconds??s.seconds;
    if(s.sound&&snapshot.options.captions!=='embedded')s.sound.spec.captions=false;
  }
  const mark=snapshot.options.watermark,unmarked=[];
  if(mark){
    progress('Finding clear places for the watermark');
    const startOf=s=>(s.animationOffset??0)+(s.sequence?.sourceOffset??0);
    const shots=timed.timeline.map(s=>({title:s.sequence?.title??s.sequence?.name??'A shot',sceneId:s.sceneId,teaser:s.teaser,from:startOf(s),to:startOf(s)+s.seconds,seconds:s.sequence?.seconds??s.seconds,
      stick:s.kind==='sequence'?s.sequence?.stick:null,cues:s.sequence?.cues??[],captionLook:s.sequence?.captionLook,camera:s.sequence?.camera}));
    const places=await watermarkPlaces(shots,mark,snapshot.format,snapshot.projectId,()=>{signal.throwIfAborted();return new Promise(done=>setTimeout(done));});
    places.forEach((place,i)=>{timed.timeline[i].mark=place;if(!place&&!unmarked.includes(shots[i].title))unmarked.push(shots[i].title);});
  }
  progress('Packaging native HyperFrames');
  const {outputFiles}=await build({stdin:{resolveDir:root,loader:'ts',contents:`
    import {drawMotion} from './app/shared/draw-motion.ts';
    import {drawSequence,drawVisualEffects,sequenceLayerFrames} from './app/shared/sequence-frame.ts';
    import {drawEffects} from './app/shared/draw-effects.ts';
    import {drawTitleCard,teaserFade,titleAlpha} from './app/shared/export-look.ts';
    import {captionLookAt,drawCaptionAt as paintCaptionAt,resolveCaptionLook} from './app/shared/caption-look.ts';
    import {drawWatermark} from './app/shared/watermark.ts';
    import type {FrameAssets} from './app/shared/draw-motion.ts';
    const canvas=document.getElementById('preview') as HTMLCanvasElement;
    const ctx=canvas.getContext('2d')!;
    const sceneData=${JSON.stringify(timed.timeline)};
    const titles=${JSON.stringify(titlesPayload)};
    const images=new Map<string,Promise<HTMLImageElement>>();
    const read=(url:string)=>{
      if(!images.has(url))images.set(url,new Promise<HTMLImageElement>((ok,fail)=>{
        const img=new Image();img.onload=()=>ok(img);img.onerror=()=>fail(new Error('Required scene image is unavailable.'));img.src=url;
      }));
      return images.get(url)!;
    };
    const loaded=await Promise.all(sceneData.map(async s=>{
      const out:FrameAssets={subjects:new Map(),foreground:[],sound:s.sound};
      if(s.art.background)out.background=await read(s.art.background);
      for(const x of s.cast)out.subjects.set(x.id,await read(x.src));
      for(const x of s.foreground)out.foreground.push(await read(x));
      return out;
    }));
    const sequenceImages=new Map<string,HTMLImageElement>();
    await Promise.all(sceneData.flatMap(s=>[
      ...(s.sequence?.layers??[]).flatMap(l=>sequenceLayerFrames(l).map(async f=>{sequenceImages.set(f.src,await read(f.src));})),
      ...(s.sequence?.effects??[]).flatMap(effect=>[...(effect.maskSrc?[effect.maskSrc]:[]),...(effect.maskFrames??[]).map(frame=>frame.src)].map(src=>read(src).then(image=>{sequenceImages.set(src,image);}))),
    ]));
    const clock={t:0};
    function frame(){
      const t=Math.max(0,Math.min(clock.t,${timed.duration}-1e-6));
      if(t>=titles.start-1e-7&&t<titles.start+titles.leadSeconds-1e-7){drawTitleCard(ctx,${w},${h},titles.intro.text,titleAlpha(titles.intro.seconds,t-titles.start));return;}
      if(t>=titles.sceneEnd-1e-7){drawTitleCard(ctx,${w},${h},titles.outro.text,titleAlpha(titles.outro.seconds,t-titles.sceneEnd));return;}
      const index=Math.max(0,sceneData.findLastIndex(s=>t+1e-7>=s.start));
      const s=sceneData[index],q=t-s.start;
      // Phase 8: a scene that plays a window of its shot's animation starts that many seconds into it. Animation, effects and
      // captions use the shot's own time, so the window matches the same moment of the full shot.
      const a=q+(s.animationOffset??0);
      ctx.clearRect(0,0,${w},${h});
      // Captions from the shot's cues: over a sequence picture, and over a clip shot (its picture is the clip).
      const drawCaption=cues=>{
        if(${JSON.stringify(snapshot.options.captions)}!=='embedded')return;
        // A shot's approved caption style wins; the export's size and position apply to shots without one.
        paintCaptionAt(ctx,${w},${h},cues,a,captionLookAt(s.sequence.captionLook??resolveCaptionLook([${JSON.stringify(captionStyle)}]),s.sequence,a));
      };
      if(s.kind==='sequence'&&s.sequence){
        drawSequence(ctx,${w},${h},s.sequence,sequenceImages,a);
        if(s.mark)drawWatermark(ctx,${w},${h},${JSON.stringify(mark?.text??'')},s.mark,s.sequence.stick?.stage.transition,a+(s.sequence.sourceOffset??0));
        drawCaption(s.sequence.cues);
      }else if(s.kind==='video'&&s.sequence){
        drawVisualEffects(ctx,${w},${h},s.sequence,a,sequenceImages,undefined,s.sequence.effectVideoId);
        drawCaption(s.sequence.cues);
      }else if(s.kind==='raster')drawMotion(ctx,${w},${h},s.motion,loaded[index]!,a);
      else drawEffects(ctx,${w},${h},s.sound,a);
      if(${JSON.stringify(snapshot.options.transition)}==='Dip to black'&&s.sequence?.transition!=='Dip to black'){
        const length=Math.min(.22,s.seconds/3);
        const mask=Math.max(index>0?1-q/length:0,index+1<sceneData.length?1-(s.seconds-q)/length:0,0);
        if(mask>0){ctx.fillStyle='rgba(0,0,0,'+mask+')';ctx.fillRect(0,0,${w},${h});}
      }
      if(s.teaser){ctx.fillStyle='rgba(0,0,0,'+teaserFade(s.seconds,q)+')';ctx.fillRect(0,0,${w},${h});}
    }
    frame();
    window.__timelines={wanderer:gsap.timeline({paused:true}).to(clock,{
      t:${timed.duration},duration:${timed.duration},ease:'none',onUpdate:frame},0)};
  `},bundle:true,write:false,platform:'browser',format:'esm',target:'chrome120'});
  await writeFile(join(dir,'scene.js'),outputFiles[0].contents);
  let mediaMarkup='';
  for(const [i,s] of timed.timeline.entries()){
    if(s.art.video)mediaMarkup+=`<video id="video-${i}" src="${s.art.video}" class="clip picture" data-start="${sec(s.start)}" data-media-start="${sec(s.mediaStart)}" data-duration="${sec(s.seconds)}" data-track-index="1" muted playsinline></video>`;
    if(s.sequence)for(const [j,t] of s.sequence.audio.entries()){
      mediaMarkup+=`<audio class="clip" id="sq-${i}-${j}" src="${t.src}" data-start="${sec(s.start+t.start)}" data-media-start="${sec(t.offset)}" data-duration="${sec(Math.min(s.seconds-t.start,t.duration))}" data-track-index="${10+j}" data-volume="${t.gain}"></audio>`;
    }
    if(s.sound){
      const voice=s.sound.tracks.find(t=>t.slot==='voice');
      // Phase 8 step 3: a windowed scene plays the parts of its scene sound inside the window, at window time.
      if(isWindow(s))for(const t of s.sound.tracks)mediaMarkup+=nativeAudioWindow({...t,voiceDuration:voice?.duration},s.sound.spec,s.animationSeconds??s.seconds,s.animationOffset??0,s.seconds,s.start,'s'+i);
      else for(const t of s.sound.tracks)mediaMarkup+=nativeAudio({...t,voiceDuration:voice?.duration},s.sound.spec,s.seconds,s.start,'s'+i);
    }
  }
  mediaMarkup+=masterAudio;
  // The bundle is over HyperFrames' 1 MB lint limit (Three.js), so the page declares the timeline registry itself.
  await writeFile(join(dir,'index.html'),`<!doctype html><html lang="en"><head><meta charset="utf-8">
<style>body{margin:0;background:#101019}#root{position:relative;width:${w}px;height:${h}px;overflow:hidden}.picture,#preview{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}#preview{z-index:2;pointer-events:none}</style><title>WanderHub export</title></head>
<body><div id="root" data-composition-id="wanderer" data-start="0" data-duration="${sec(timed.duration)}" data-width="${w}" data-height="${h}">
${mediaMarkup}
<canvas id="preview" class="clip" data-start="0" data-duration="${sec(timed.duration)}" data-track-index="0" width="${w}" height="${h}"></canvas>
</div><script src="gsap.js"></script><script>window.__timelines={}</script><script type="module" src="scene.js"></script></body></html>`);
  const destination=join(dir,'result.mp4');
  const environment={...env(),HYPERFRAMES_NO_TELEMETRY:'1',DO_NOT_TRACK:'1',
    XDG_CACHE_HOME:join(dir,'cache'),HYPERFRAMES_RENDER_LOCK_DIR:join(dirname(dir),'locks')};
  await operation(process.execPath,[cli,'lint','.'],{cwd:dir,signal,environment});
  let drawn=false;
  await withChip(how=>operation(process.execPath,[cli,'render','.','-o',destination,'--fps',String(fps),...how,'--no-best-effort',
    '--strict','--refuse-outside-files','--no-wait','--browser-timeout','300','--player-ready-timeout','300000','--quality',snapshot.options.quality],{cwd:dir,signal,environment,idle:true,onLine:line=>{
    if(!line.startsWith('@hf-progress '))return;
    try{
      const event=JSON.parse(line.slice(13));
      if(event.code==='capture'&&Number.isSafeInteger(event.done)&&Number.isSafeInteger(event.total)){
        drawn=event.total>0&&event.done>=event.total;progress('Rendering native frames',event.done,event.total);
      }
      else if(event.code==='assemble')progress('Assembling video');
      else if(event.code==='process_audio')progress('Mixing scene audio');
    }catch{/* Ignore non-structured renderer lines. */}
  }}),{signal,drawn:()=>drawn});
  // Videos in the painted styles keep one even level from start to end, as phone viewers expect; the picture is copied untouched.
  if(timed.timeline.some(s=>paintedStyles.includes(s.sequence?.stick?.style))&&(await probe(destination,signal)).streams?.some(t=>t.codec_type==='audio')){
    progress('Evening out the sound');
    const even=join(dir,'even.mp4');
    await operation(formatPath('ffmpeg','FFMPEG'),['-nostdin','-v','error','-i',destination,'-map','0','-c:v','copy','-af','loudnorm=I=-14:TP=-1.5:LRA=7,aresample=48000','-c:a','aac','-b:a','192k','-movflags','+faststart','-y',even],{cwd:dir,signal});
    await rename(even,destination);
  }
  progress('Verifying the MP4');
  const output=await probe(destination,signal),track=output.streams?.find(t=>t.codec_type==='video');
  if(!track||track.width!==w||track.height!==h||track.codec_name!=='h264'||track.avg_frame_rate!==fps+'/1'||
    Number(track.nb_frames)!==timed.frames||Math.abs(Number(track.duration)-timed.duration)>.08)
    throw fail('The native output did not match the planned dimensions or timing.');
  const audio=output.streams.some(t=>t.codec_type==='audio');
  const qc=await operation(formatPath('ffmpeg','FFMPEG'),qcArgs(destination),
    {cwd:dir,signal,withLog:true});
  const report=qualityReport(qc.out,qc.log,{hasAudio:audio,captionCount,stagedDistinct:files.size,assetReferences:references,wallSeconds:(performance.now()-before)/1000});
  if(unmarked.length)report.unmarked=unmarked;
  return {destination,srt:srt||null,width:w,height:h,frames:timed.frames,seconds:timed.duration,audio,quality:report};
}
