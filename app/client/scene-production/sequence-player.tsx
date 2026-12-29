import {type Preview,media} from './production-types.ts';
import {captionLookAt,drawCaptionAt,resolveCaptionLook} from '../../shared/caption-look.ts';
import type {ShotPreviewState} from '../shot-preview.tsx';
import {stillAt} from '../../shared/scene-playback.ts';
import {cueEnvelopeGain} from '../../shared/cue-envelope.ts';
import {dropLevel,isStale,playsFromMemory,setLevel,wakeAudio} from '../audio-level.ts';
import {createPhoneSounds,type Wanted} from './phone-sounds.ts';
import {Play,Pause,SkipBack,SkipForward,Repeat,Maximize,Minimize,Download} from 'lucide-react';
import './sequence-player.css';
import {useEffect,useRef,useState} from 'react';
import {shotSourceAt} from '../../shared/shot-source.ts';
import {sourceAt} from '../../shared/source-timeline.ts';
import {Progress} from '../progress.tsx';
import {joinMusic} from '../../shared/music-markup.ts';
import {drawSequence,drawVisualEffects,sequenceFramesAt} from '../../shared/sequence-frame.ts';
import {drawTitleCard,teaserFade,titleAlpha} from '../../shared/export-look.ts';
import {drawWatermark} from '../../shared/watermark.ts';
import type {DrawnShot} from './shot-quality.ts';
import {clearFrom} from '../../shared/stick/draw.ts';

// A shot that cannot play yet shows its keyframe's picture, fitted inside the frame.
export function drawStill(ctx:CanvasRenderingContext2D,w:number,h:number,image?:HTMLImageElement){
  ctx.fillStyle='#15171b';ctx.fillRect(0,0,w,h);
  if(image){
    const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight),width=image.naturalWidth*scale,height=image.naturalHeight*scale;
    ctx.drawImage(image,(w-width)/2,(h-height)/2,width,height);
    return;
  }
  ctx.fillStyle='#d1d5da';ctx.font='16px sans-serif';ctx.textAlign='center';ctx.fillText('Artwork missing',w/2,h/2);
}


export function SequencePlayer({data,format,seek,onPosition,states,title='Shot Preview',hold=false,download=false}:{download?:boolean;hold?:boolean;data:Preview;format:string;seek?:{at:number;serial:number};onPosition?:(at:number)=>void;states?:ShotPreviewState[];title?:'Shot Preview'|'Scene Preview'|'All Scenes Preview'}){
  const region=useRef<HTMLElement>(null);
  const settings=useRef({speed:1,loop:false});
  // Full screen is drawn by the page itself: phones such as the iPhone only allow the browser's own for video.
  const [big,setBig]=useState(false);
  useEffect(()=>{
    if(!big)return;
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setBig(false);};
    document.addEventListener('keydown',close);document.body.style.overflow='hidden';
    return()=>{document.removeEventListener('keydown',close);document.body.style.overflow='';};
  },[big]);
  const [fullscreenError,setFullscreenError]=useState('');
  const isDraft=!!states&&!data.shots.length;
  const pause=()=>{playing.current=false;setPlaying(false);};
  const go=(position:number)=>{untouched.current=false;time.current=position;jumped.current=true;setAt(position);};
  // A recording or video played elsewhere on the page stops the preview and any other one playing.
  useEffect(()=>{
    const stopOthers=(event:Event)=>{
      pause();
      for(const element of document.querySelectorAll('audio,video'))if(element!==event.target)(element as HTMLMediaElement).pause();
    };
    document.addEventListener('play',stopOthers,true);
    return()=>document.removeEventListener('play',stopOthers,true);
  },[]);
  // A dialog opened over the player pauses it, so two sounds never overlap.
  useEffect(()=>{if(hold)pause();},[hold]);
  const step=(direction:number)=>{
    const points=[...new Set(states?.map(state=>state.seek)??[])];
    const point=direction<0?[...points].reverse().find(point=>point<time.current-.001):points.find(point=>point>time.current+.001);
    if(point!==undefined){pause();go(point);}
  };
  const canvas=useRef<HTMLCanvasElement>(null);
  // `jumped`: the playhead was moved, so the sounds go to it. Otherwise the picture follows the sound.
  const time=useRef(0), playing=useRef(false), jumped=useRef(false);
  // Until it is played or moved, the preview shows the first shot without its transition: a fade in starts black.
  const untouched=useRef(true);
  const [recording,setRecording]=useState(false);
  // shortcut: records the canvas while it plays, so it takes as long as the video and carries no sound; upgrade to a server render when sound or speed matters.
  const saveVideo=()=>{
    const cv=canvas.current;
    const type=typeof MediaRecorder==='undefined'?undefined:['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    if(!cv||!type||typeof cv.captureStream!=='function'){setFullscreenError('This browser cannot record the preview as a video.');return;}
    setFullscreenError('');pause();go(0);settings.current.loop=false;setRecording(true);
    const chunks:Blob[]=[],recorder=new MediaRecorder(cv.captureStream(30),{mimeType:type,videoBitsPerSecond:4_000_000});
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    let finished=false;
    recorder.onstop=()=>{
      setRecording(false);
      if(!finished)return;
      const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(chunks,{type}));link.download='preview.'+(type.startsWith('video/mp4')?'mp4':'webm');
      document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),10_000);
      if(!type.startsWith('video/mp4'))setFullscreenError('This browser saved a WebM file; it cannot make MP4.');
    };
    // Start from the first frame, then play to the end. Pausing part-way cancels the download.
    setTimeout(()=>{
      recorder.start();playing.current=true;setPlaying(true);
      const watch=setInterval(()=>{
        if(playing.current)return;
        clearInterval(watch);finished=time.current>=data.seconds-.05;
        setTimeout(()=>recorder.stop(),150);
      },200);
    },150);
  };
  const audio=useRef(new Map<string,HTMLAudioElement>());
  // Set when a sound says it plays but does not move on; the picture then stops waiting for it.
  const silent=useRef(false);
  const phone=useRef<ReturnType<typeof createPhoneSounds>>(undefined);phone.current??=createPhoneSounds(message=>setFullscreenError(message));
  // Such a browser plays only a sound that was itself started or loaded in a tap. The tap on Play readies these empty ones, and every sound that comes due later uses one of them, again and again.
  // shortcut: 48 at a time, the busiest saved video needs 28; raise it when a shot is laid over with more.
  const spare=useRef<HTMLAudioElement[]>([]),refused=useRef(new Set<HTMLAudioElement>()),allowed=useRef(new WeakSet<HTMLAudioElement>());
  const release=(key:string,node:HTMLAudioElement)=>{node.pause();audio.current.delete(key);if(refused.current.delete(node))allowed.current.delete(node);node.removeAttribute('src');node.load();if(isStale(node))dropLevel(node);else spare.current.push(node);};
  const readySounds=()=>{
    if(playsFromMemory()){phone.current!.retry();return;}
    for(const [key,node] of audio.current)if(isStale(node)||refused.current.has(node))release(key,node);
    spare.current=spare.current.filter(node=>{if(isStale(node))dropLevel(node);return !isStale(node);});
    while(spare.current.length+audio.current.size<48)spare.current.push(new Audio());
    // Once is enough for as long as a sound lives; doing it again at every tap delays the first sounds.
    for(const node of spare.current)if(!allowed.current.has(node)){node.load();allowed.current.add(node);}
    // Those already holding their recording keep it: starting and stopping them at once counts too.
    for(const node of audio.current.values())if(!allowed.current.has(node)){void node.play().catch(()=>{});node.pause();allowed.current.add(node);}
  };
  const [isPlaying,setPlaying]=useState(false),[buffering,setBuffering]=useState(true),[failure,setFailure]=useState('');
  const [at,setAt]=useState(0),[caption,setCaption]=useState(''),[retry,setRetry]=useState(0),[effectsDrawn,setEffectsDrawn]=useState(0);

  useEffect(()=>{onPosition?.(at);},[at,onPosition]);
  const [w,h]=format==='9:16'?[360,640]:format==='1:1'?[540,540]:[768,432];
  useEffect(()=>{
    // A refreshed preview keeps the playhead; it moves only when the new one is shorter.
    time.current=Math.min(time.current,data.seconds);playing.current=false;setAt(time.current);setPlaying(false);setCaption('');
  },[data]);
  useEffect(()=>{if(seek){pause();go(Math.max(0,Math.min(data.seconds,seek.at)));}},[seek]);
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');if(!ctx)return;
    const pool=new Map<string,HTMLImageElement>(),pending=new Map<string,HTMLImageElement>(),failed=new Set<string>();
    // The music comes in many short pieces, one for each step of its volume. Opening the file for every piece loaded it a hundred times.
    const beds=joinMusic(data.master?.music??[]).map((bed,i)=>({...bed,key:'master:music:'+i,fade:undefined}));
    beds.push(...joinMusic(data.master?.intro??[]).map((bed,i)=>({...bed,key:'master:intro:'+i,fade:undefined})));
    const activeAudio=audio.current,startingAudio=new Set<HTMLAudioElement>();
    let raf=0,last=0,lastText=0,drawn=-1,gone=false,waiting=true,lastEffectCount=-1;
    setFailure('');setBuffering(true);
    const shotAt=(t:number)=>data.shots.find(q=>t>=q.playStart&&t<q.playEnd)??data.shots[0];
    // Phase 8 intervals: the source of a shot at its own time, from its interval clips (native animation elsewhere).
    const intervalSource=(shot:Preview['shots'][number],local:number)=>sourceAt({seconds:shot.seconds,fps:data.fps??30,
      segments:(shot.sourceIntervals??[]).map(v=>({candidateId:v.candidateId,start:v.startSeconds,end:v.endSeconds,trimStart:v.trimStartSeconds}))},local);
    const framesAt=(t:number)=>{
      const shot=shotAt(t);
      // A shot whose picture is its clip needs no picture frames; neither does a moment inside one of its interval clips.
      const masks=shot?.effects.flatMap(effect=>[...(effect.maskSrc?[effect.maskSrc]:[]),...(effect.maskFrames??[]).map(frame=>frame.src)])??[];
      if(shot?.sourceVideo)return new Set(masks);
      if(shot?.stills){const src=stillAt(shot.stills,t-shot.playStart)?.src;return new Set([...(src?[src]:[]),...masks]);}
      if(shot?.sourceIntervals?.length&&intervalSource(shot,t-shot.playStart).kind==='clip')return new Set(masks);
      return new Set([...(shot?.layers.flatMap(l=>sequenceFramesAt(l,t-shot.playStart+(shot.sourceOffset??0),shot.fps??data.fps??30).map(x=>x.frame.src))??[]),...masks]);
    };
    const load=(id:string)=>{
      if(pool.has(id)||pending.has(id)||failed.has(id)||pending.size>=6)return;
      const image=new Image();pending.set(id,image);image.src=id.startsWith('/api/assets/')?id:media(id);
      void image.decode().then(()=>{if(!gone)pool.set(id,image);},()=>{if(!gone)failed.add(id);}).finally(()=>pending.delete(id));
    };
    const clips=new Map<string,HTMLVideoElement>();
    const requestedFrames=new WeakMap<HTMLVideoElement,{seconds:number;ready:boolean}>();
    const seekClip=(clip:HTMLVideoElement,seconds:number)=>{
      if(Math.abs(clip.currentTime-seconds)>.04&&!clip.seeking){
        const request={seconds,ready:false};requestedFrames.set(clip,request);
        clip.addEventListener('seeked',()=>{if(requestedFrames.get(clip)===request)request.ready=true;},{once:true});
        clip.currentTime=seconds;
      }
      const request=requestedFrames.get(clip);
      const frameReady=!request||Math.abs(request.seconds-seconds)>.04||request.ready;
      return frameReady&&clip.readyState>=2&&!clip.seeking&&Math.abs(clip.currentTime-seconds)<=.04;
    };
    // The sounds due now, each with the moment on the timeline where its file would begin.
    let due:{node:HTMLAudioElement;zero:number}[]=[],lead:HTMLAudioElement|undefined,heldSince=0,beat={node:undefined as HTMLAudioElement|undefined,time:0,at:0};
    const placed=new WeakSet<HTMLAudioElement>();
    const own=phone.current!;let wanted:Wanted[]=[];
    const pauseAudio=()=>{own.stop();due=[];for(const node of activeAudio.values())node.pause();};
    /** Where the picture belongs. Moving a sound while it plays is heard as stutter, so the picture waits for it or catches up with it. */
    const follow=(now:number,expected:number)=>{
      if(playsFromMemory())return own.follow(now,time.current,expected);
      if(silent.current)return expected;
      const running=due.filter(({node})=>!node.paused&&!node.seeking&&node.readyState>=3&&placed.has(node)&&!startingAudio.has(node));
      const first=running.find(q=>q.node===lead)??running[0];lead=first?.node;
      if(!first){
        // A sound that is still starting holds the picture, but never for long.
        if(!due.length){heldSince=0;return expected;}
        heldSince||=now;return now-heldSince<3000?time.current:expected;
      }
      if(beat.node!==first.node||beat.time!==first.node.currentTime)beat={node:first.node,time:first.node.currentTime,at:now};
      else if(now-beat.at>1000){silent.current=true;setFullscreenError('No sound is coming through. Tap Pause, then Play, to try again.');return expected;}
      heldSince=0;const heard=first.zero+first.node.currentTime;
      return Math.abs(heard-expected)<=.06?expected:Math.max(time.current,heard);
    };
    /** One sound at its place in the file. `on` false only fetches it and moves it to its first moment, so it starts on time. */
    const sound=(used:Set<string>,key:string,src:string,offset:number,t:number,volume:number,seconds:number,on=true,wait=0)=>{
      used.add(key);if(playsFromMemory()){wanted.push({key,src,start:t+wait,offset,seconds,volume,on});return;}
      let node=activeAudio.get(key);
      if(!node){node=spare.current.pop()??new Audio();node.preload='auto';node.src=src;placed.delete(node);activeAudio.set(key,node);}
      if(!on)node.pause();
      if(on&&node.ended&&offset>node.duration-.4)return;
      if(node.readyState>=1&&(jumped.current||!node.seeking)){
        // A line that comes due a moment late still starts at its first syllable; the picture waits for it.
        if(Math.abs(node.currentTime-offset)>(jumped.current||!on?.08:.4))node.currentTime=offset;
        placed.add(node);
      }
      setLevel(node,volume);
      if(!on||refused.current.has(node))return;
      if(!playing.current){node.pause();return;}
      node.playbackRate=settings.current.speed;due.push({node,zero:t-offset});
      if(node.paused&&!startingAudio.has(node)){
        startingAudio.add(node);
        void node.play().catch(e=>{
          // One sound that cannot play is left out; the picture and the other sounds go on.
          if(!gone&&playing.current&&e?.name!=='AbortError'){refused.current.add(node);setFullscreenError('One sound could not play. Tap Pause, then Play, to try again.');}
        }).finally(()=>startingAudio.delete(node));
      }
    };
    const stop=(message:string)=>{playing.current=false;setPlaying(false);setFailure(message);pauseAudio();};
    const render=(now:number)=>{
      // The video has 30 pictures a second; drawing more only heats a phone.
      if(playing.current&&last&&now-last<30){raf=requestAnimationFrame(render);return;}
      const advancing=playing.current&&last&&!waiting;
      const expected=time.current+(advancing?Math.min(.5,(now-last)/1000)*settings.current.speed:0),elapsed=advancing&&!jumped.current?follow(now,expected):expected;
      if(playing.current&&settings.current.loop&&elapsed>=data.seconds)jumped.current=true;
      const next=playing.current&&settings.current.loop?elapsed%data.seconds:Math.min(data.seconds,elapsed);
      const t=Math.max(0,Math.min(next,data.seconds-1e-6));
      const resting=untouched.current&&!playing.current&&next===0,mark=resting?-2:t;
      if(!playing.current&&!waiting&&mark===drawn){pauseAudio();last=now;raf=requestAnimationFrame(render);return;}
      const required=framesAt(t),lookahead=framesAt(Math.min(t+.18,data.seconds-1e-6));
      const retained=new Set([...required,...lookahead,...framesAt(Math.max(0,t-.10))]);
      for(const id of [...required,...lookahead])load(id);
      // Keep currently visible and nearby frames plus a small LRU of decoded images.
      for(const id of retained){const image=pool.get(id);if(image){pool.delete(id);pool.set(id,image);}}
      for(const id of pool.keys()){if(pool.size<=32)break;if(!retained.has(id))pool.delete(id);}
      const missing=[...required].filter(id=>!pool.has(id));
      if(missing.some(id=>failed.has(id))){
        stop('A saved preview frame could not load. Retry preview or replace the missing artwork.');
        setBuffering(false);return;
      }
      if(waiting!==!!missing.length){waiting=!!missing.length;setBuffering(waiting);}
      if(waiting){pauseAudio();last=now;
        // Retain the exact next playback position while buffering instead of skipping it.
        time.current=next;raf=requestAnimationFrame(render);return;
      }
      last=now;time.current=next;
      const shot=shotAt(t);
      let frameEffects=0;
      const tl=data.titles;
      if(tl&&(t>=tl.start-1e-7&&t<tl.start+tl.leadSeconds-1e-7||t>=tl.sceneEnd-1e-7)){
        // Title card: the intro before the scenes (a teaser comes before it), the outro after them. No scene or scene audio plays here.
        const intro=t<tl.start+tl.leadSeconds;
        pauseAudio();setCaption('');
        drawTitleCard(ctx,w,h,intro?tl.intro.text:tl.outro.text,intro?titleAlpha(tl.intro.seconds,t-tl.start):titleAlpha(tl.outro.seconds,t-tl.sceneEnd));
        drawn=t;
      }else if(shot){
        const local=t-shot.playStart,shown=resting?clearFrom(shot as DrawnShot):local;
        const interval=shot.sourceIntervals?.length?intervalSource(shot,local):null;
        if(interval?.kind==='clip'&&!shot.sourceVideo){
          // An interval clip is the picture for its interval, at the clip time export uses.
          const v=shot.sourceIntervals!.find(x=>x.candidateId===interval.candidateId)!;
          let clip=clips.get(v.candidateId);
          if(!clip){clip=document.createElement('video');clip.muted=true;clip.playsInline=true;clip.preload='auto';clip.src=v.src;clips.set(v.candidateId,clip);}
          if(!seekClip(clip,interval.sourceSeconds)){pauseAudio();last=now;time.current=next;raf=requestAnimationFrame(render);return;}
          ctx.clearRect(0,0,w,h);ctx.drawImage(clip,0,0,w,h);frameEffects=drawVisualEffects(ctx,w,h,shot,local+(shot.sourceOffset??0),pool,undefined,v.candidateId);drawn=t;
        }else if(shot.sourceVideo){
          // The clip is the picture: the same clip time export uses. Seek when the element is out of step.
          const source=shotSourceAt(shot,local);
          let clip=clips.get(shot.id);
          if(!clip){clip=document.createElement('video');clip.muted=true;clip.playsInline=true;clip.preload='auto';clip.src=shot.sourceVideo.src;clips.set(shot.id,clip);}
          if(source.kind==='clip'){
            if(!seekClip(clip,source.sourceSeconds)){pauseAudio();last=now;time.current=next;raf=requestAnimationFrame(render);return;}
            ctx.clearRect(0,0,w,h);ctx.drawImage(clip,0,0,w,h);frameEffects=drawVisualEffects(ctx,w,h,shot,local+(shot.sourceOffset??0),pool,undefined,shot.sourceVideo.candidateId);
          }
          drawn=t;
        }else if(shot.stills){
          const src=stillAt(shot.stills,local)?.src??'',image=pool.get(src);
          drawStill(ctx,w,h,image);
          if(image?.naturalWidth&&image.naturalHeight){
            const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight),width=image.naturalWidth*scale,height=image.naturalHeight*scale;
            const crop={x:0,y:0,width:image.naturalWidth,height:image.naturalHeight,w:image.naturalWidth,h:image.naturalHeight};
            frameEffects=drawVisualEffects(ctx,w,h,shot,local,pool,new Map([[src,{x:(w-width)/2,y:(h-height)/2,width,height,crop}]]));
          }
          drawn=t;
        }
        else{
          frameEffects=drawSequence(ctx,w,h,shot,pool,shown);drawn=t;
          if(data.watermark)drawWatermark(ctx,w,h,data.watermark.text,data.watermark.places[data.shots.indexOf(shot)],(shot as DrawnShot).stick?.stage.transition,shown+(shot.sourceOffset??0));
        }
        // Captions are drawn on the picture by the same code as the export. Only over a picture drawn this frame.
        if(drawn===t){
          drawCaptionAt(ctx,w,h,shot.cues,shown,captionLookAt(shot.captionLook??resolveCaptionLook([]),shot as never,shown));
          if(shot.teaser){ctx.fillStyle='rgba(0,0,0,'+teaserFade(shot.seconds,local)+')';ctx.fillRect(0,0,w,h);}
        }
        const used=new Set<string>();due=[];wanted=[];
        for(const [i,track] of shot.audio.entries()){
          if(next>=data.seconds||local<track.start||local>=track.start+track.duration)continue;
          const offset=track.offset+local-track.start;sound(used,shot.id+':'+i,media(track.src),offset,t,track.gain*cueEnvelopeGain(track.fade,offset),track.start+track.duration-local);
        }
        // Project sound: scene sound, music, and Audio Mixing placements with the fades the export cuts from the same numbers.
        const master=data.master;
        for(const track of [...(master?.sceneCues??[]).map((q,i)=>({...q,key:'master:scene:'+i,fade:undefined})),...beds.map(bed=>({...bed,volume:bed.volumeAt(t)})),...(master?.mix??[]).map(q=>({...q,key:'mix:'+q.placementId}))]){
          const soon=t<track.start&&track.start-t<8,on=next<data.seconds&&t>=track.start&&t<track.start+track.duration;if(!soon&&!on)continue;
          const offset=track.mediaStart+Math.max(0,t-track.start);sound(used,track.key,track.src,offset,t,track.volume*cueEnvelopeGain(track.fade,offset),track.start+track.duration-Math.max(t,track.start),on,Math.max(0,track.start-t));
        }
        // Load the next few seconds of recordings ahead of time. Fetching a clip at the moment it should start makes it begin late.
        for(const q of data.shots)if(q.playEnd>t&&q.playStart<t+8)for(const [i,track] of q.audio.entries()){
          const wait=q.playStart+track.start-t;if(track.duration>0&&wait>0&&wait<8&&!used.has(q.id+':'+i))sound(used,q.id+':'+i,media(track.src),track.offset,t,track.gain*cueEnvelopeGain(track.fade,track.offset),track.duration,false,wait);
        }
        if(playsFromMemory())own.play(wanted,t,settings.current.speed,playing.current,jumped.current);
        jumped.current=false;
        for(const [key,node] of activeAudio)if(!used.has(key))release(key,node);
        if(!lastText||now-lastText>70||next>=data.seconds){
          setAt(next);setCaption(shot.cues.filter(c=>local>=c.start&&local<c.end).map(c=>c.text).join(' · '));lastText=now;
        }
      }
      if(frameEffects!==lastEffectCount){lastEffectCount=frameEffects;setEffectsDrawn(frameEffects);}
      if(isDraft){drawn=t;setAt(next);}
      if(drawn===t)drawn=mark;
      if(playing.current&&next>=data.seconds){playing.current=false;setPlaying(false);}
      raf=requestAnimationFrame(render);
    };
    raf=requestAnimationFrame(render);
    return ()=>{gone=true;cancelAnimationFrame(raf);pauseAudio();for(const node of [...activeAudio.values(),...spare.current])dropLevel(node);activeAudio.clear();spare.current=[];refused.current.clear();for(const image of pending.values())image.removeAttribute('src');for(const clip of clips.values()){clip.pause();clip.removeAttribute('src');clip.load();}};
  },[data,h,w,retry,isDraft]);
  const activeState=states?.reduce((index,state,i)=>state.seek<=at+1e-7?i:index,-1)??-1;
  const current=states?.[activeState];
  const picture=(state:ShotPreviewState|undefined)=>state?.src?<img src={state.src} alt={state.title}/>:<span>{state?.title??'State'} · Artwork missing</span>;
  return <section ref={region} className={states?'form shot-player':'form shot-player compact'+(big?' player-full':'')} aria-label={states?title.replace('Preview','preview'):'Sequence preview'}>
    {states&&<h4>{title}</h4>}
    <div className="shot-viewer">
      <canvas ref={canvas} width={w} height={h} hidden={isDraft} className="sequence-preview" style={{['--ratio' as string]:w/h}} aria-label="Animated sequence"/>
      {isDraft&&<div className="shot-preview-picture" style={{aspectRatio:w/h,['--ratio' as string]:w/h}}>{picture(current)}</div>}
      {buffering&&!isDraft&&<Progress label="Buffering preview frames"/>}
      {failure&&<div className="inline"><p role="alert" className="error">{failure}</p><button type="button" onClick={()=>setRetry(x=>x+1)}>Retry</button></div>}
      <div className="shot-viewer-controls">
        {states?<div className="shot-timeline">
          {/* The dots sit on the slider's own track, where its thumb would be at each keyframe's time. */}
          <div className="shot-timeline-track">
            <input type="range" aria-label="Preview timeline" min={0} max={data.seconds} step={.01} value={at} style={{['--at' as string]:Math.max(0,Math.min(1,at/data.seconds))}} onChange={e=>go(+e.target.value)}/>
            <div className="shot-timeline-markers" role="group" aria-label="Keyframe positions">{states.map((state,index)=><button key={state.key} type="button" style={{['--at' as string]:Math.max(0,Math.min(1,state.seek/data.seconds))}} title={state.title+' · '+state.at+' s'} aria-label={state.title+' at '+state.at+' seconds'} aria-current={index===activeState?'step':undefined} onClick={()=>{pause();go(state.seek);}}><span aria-hidden="true"/></button>)}</div>
          </div>
          <div className="shot-timeline-scale" aria-hidden="true"><span>0 s</span><span>{data.seconds} s</span></div>
        </div>:<input className="sequence-preview-seek" type="range" aria-label="Preview position" min={0} max={data.seconds} step={.01} value={at} onChange={e=>go(+e.target.value)}/>}
        <div className="shot-player-buttons">
          {states&&<button type="button" aria-label="Previous keyframe" title="Previous keyframe" onClick={()=>step(-1)}><SkipBack size={16}/></button>}
          <button type="button" aria-label={isPlaying?'Pause':'Play'} title={isPlaying?'Pause':'Play'} disabled={!!failure||buffering&&!isPlaying} onClick={()=>{if(!playing.current){wakeAudio(silent.current||phone.current!.isSilent());silent.current=false;setFullscreenError('');readySounds();}if(!playing.current)for(const element of document.querySelectorAll('audio,video'))(element as HTMLMediaElement).pause();if(!playing.current&&time.current>=data.seconds)go(0);playing.current=!playing.current;setPlaying(playing.current);}}>{isPlaying?<Pause size={16}/>:<Play size={16}/>}</button>
          {states&&<button type="button" aria-label="Next keyframe" title="Next keyframe" onClick={()=>step(1)}><SkipForward size={16}/></button>}
          {states&&<button type="button" aria-label="Loop" title="Loop" aria-pressed={settings.current.loop} onClick={event=>{settings.current.loop=!settings.current.loop;event.currentTarget.setAttribute('aria-pressed',String(settings.current.loop));}}><Repeat size={16}/></button>}
          {states&&<select aria-label="Playback speed" title="Playback speed" defaultValue={1} onChange={e=>{settings.current.speed=+e.target.value;}}>{[.5,.75,1,1.25,1.5,2].map(speed=><option key={speed} value={speed}>{speed}×</option>)}</select>}
          {states&&<button type="button" aria-label="Fullscreen" title="Fullscreen" onClick={()=>{const change=document.fullscreenElement?document.exitFullscreen():region.current?.requestFullscreen?.();if(!change)setFullscreenError('Fullscreen is unavailable.');else void change.then(()=>setFullscreenError(''),()=>setFullscreenError('Fullscreen is unavailable.'));}}><Maximize size={16}/></button>}
          {download&&!states&&<button type="button" aria-label="Download MP4" title="Download the preview as a video (no sound)" disabled={recording||!!failure||buffering} onClick={saveVideo}><Download size={16}/>{recording&&<small> Recording…</small>}</button>}
          {!states&&<button type="button" className="player-size" aria-label={big?'Exit full screen':'Full screen'} title={big?'Exit full screen':'Full screen'} onClick={()=>setBig(!big)}>{big?<Minimize size={16}/>:<Maximize size={16}/>}</button>}
          <small className="shot-playback-time" aria-label="Playback time">{at.toFixed(2)} / {data.seconds.toFixed(2)}s</small>
        </div>
      </div>
    </div>
    {data.shots.some(q=>q.effects.length>0)&&<small className="muted" role="status">Effects drawn in current frame · {effectsDrawn}</small>}
    {fullscreenError&&<small role="status">{fullscreenError}</small>}
    {caption&&<p className="visually-hidden sequence-caption">{caption}</p>}
  </section>;
}
