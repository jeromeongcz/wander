// Master video audio (Phase 3): background music and scene sound (sound effects and beds) placed on the master timeline.
// Pure functions. The native export stages the files and calls these; the same schedule rules will drive the preview.
import {duckAmount,musicSchedule,SCHEDULE_DUCK_LEVEL} from '../../shared/music-schedule.ts';
import {musicAudioMarkup,musicSegments} from '../../shared/music-markup.ts';
import {mixCues} from '../../shared/audio-placements.ts';
import {placeSceneSound} from '../../shared/scene-sound-timing.ts';

// Mixer tracks: 3 is the bed track in the existing native audio, 5 is the music track (decision D4 keeps speech separate).
export const SCENE_SOUND_TRACK=3;
export const MUSIC_TRACK=5;
export const INTRO_TRACK=6;
/** Audio Mixing placements may overlap, so each has a track of its own from here on. */
export const MIX_TRACK=200;
const SPEECH=new Set(['narration','dialogue']);

/** Narration and dialogue on the master timeline. Only these duck the music (D4). */
export function speechIntervals(timeline){
  return timeline.flatMap(entry=>(entry.sequence?.audio??[])
    .filter(cue=>SPEECH.has(cue.kind))
    .map(cue=>({start:entry.start+cue.start,end:entry.start+cue.start+cue.duration})));
}

/**
 * Scene sound (beds and effects) for each planning scene, placed on the master timeline (D3). A scene's start and length come
 * from its entries on the timeline, so its sound stays with it. Voice tracks are not used here: narration is carried by the
 * sequence audio, and using both would repeat it.
 */
export function sceneSoundCues(timeline,sceneSound,videoSeconds){
  const scenes=new Map();
  for(const entry of timeline){
    if(!entry.sceneId)continue;
    const found=scenes.get(entry.sceneId);
    if(found)found.seconds+=entry.seconds;
    else scenes.set(entry.sceneId,{start:entry.start,seconds:entry.seconds});
  }
  const cues=[];
  for(const [sceneId,group] of scenes){
    const sound=sceneSound[sceneId];
    if(!sound)continue;
    const tracks=sound.tracks.filter(track=>track.slot==='bed'||track.slot==='effect');
    if(!tracks.length)continue;
    const placed=placeSceneSound({sceneStart:group.start,sceneSeconds:group.seconds,videoSeconds,
      cues:tracks.map(track=>({src:track.asset.id,slot:track.slot,start:0,duration:track.duration}))});
    for(const cue of placed){
      const track=tracks.find(t=>t.asset.id===cue.src&&t.slot===cue.slot);
      cues.push({asset:track.asset,slot:cue.slot,start:cue.start,duration:cue.duration,mediaStart:cue.mediaStart,
        volume:cue.slot==='bed'?sound.spec.bedGain:sound.spec.effectGain});
    }
  }
  return cues;
}

/** The intro: once, from the title card or the first scene, giving way to speech like the music does. A teaser before it stays without it. */
export function introPlan(timeline,videoSeconds,intro,leadSeconds=0){
  const first=timeline.find(e=>!e.teaser);if(!intro||!first)return {segments:[],quiet:null};
  const start=first.start-leadSeconds,seconds=videoSeconds-start,length=Math.min(intro.duration,seconds);if(!(length>0))return {segments:[],quiet:null};
  const fadeOut=Math.min(1,length/4),speech=speechIntervals(timeline).map(s=>({start:s.start-start,end:s.end-start}));
  const schedule=musicSchedule({seconds,speech,track:{duration:intro.duration,gain:intro.gain,loop:false,duck:true,fadeIn:0,fadeOut}});
  return {segments:musicSegments(schedule,intro.asset.id,start),quiet:{start,end:start+length-fadeOut}};
}

/** Background music segments: the schedule of Phase 2, with ducking from narration and dialogue only. `quiet` is where an intro plays instead. */
export function musicPlan(timeline,videoSeconds,music,src,quiet=null){
  // The trimmed span is what plays: from the start to the end (or the end of the file), looped when the loop is on.
  const start=music.settings.trimStart??0,end=music.settings.trimEnd??music.duration,length=end-start;
  if(!(length>0))return [];
  const schedule=musicSchedule({seconds:videoSeconds,speech:speechIntervals(timeline),track:{
    duration:length,gain:music.settings.gain,loop:music.settings.loop,duck:music.settings.duck,
    fadeIn:music.settings.fadeIn,fadeOut:music.settings.fadeOut}});
  if(quiet)schedule.envelope=schedule.envelope.map(p=>({t:p.t,gain:p.gain*(1-duckAmount(p.t,[quiet]))}));
  // musicSegments' offset is the position on the video; the trim is the position in the file, so it is added to each media start.
  return musicSegments(schedule,src).map(s=>({...s,mediaStart:+(s.mediaStart+start).toFixed(4)}));
}

/**
 * Narration and dialogue ducking for one scene cue (a bed or a sound effect). The cue is split where speech starts and stops,
 * and its volume drops to the ducking level while someone speaks. Adjacent pieces at the same volume are joined.
 */
export function duckCue(cue,speech){
  const start=cue.start,end=cue.start+cue.duration;
  const points=[...new Set([start,end,...speech.flatMap(s=>[s.start,s.end]).filter(x=>x>start&&x<end)])].sort((a,b)=>a-b);
  const pieces=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(b-a<1e-6)continue;
    const mid=(a+b)/2;
    const talking=speech.some(s=>mid>=s.start&&mid<s.end);
    const volume=+(talking?cue.volume*SCHEDULE_DUCK_LEVEL:cue.volume).toFixed(4);
    const piece={...cue,start:a,duration:b-a,mediaStart:cue.mediaStart+(a-start),volume};
    const last=pieces.at(-1);
    if(last&&last.volume===volume&&Math.abs(last.start+last.duration-a)<1e-6){last.duration+=b-a;}
    else pieces.push(piece);
  }
  return pieces;
}

/**
 * The master audio timing, shared by the export and the browser preview so they cannot drift apart. Returns cues with their
 * asset reference (the caller supplies the file source) and the music segments with the music file's source left to the caller.
 */
export function masterAudioPlan({timeline,masterSound,videoSeconds,leadSeconds=0}){
  const speech=speechIntervals(timeline);
  const sceneCues=sceneSoundCues(timeline,masterSound.sceneSound,videoSeconds).flatMap(cue=>duckCue(cue,speech));
  const music=masterSound.music;
  const intro=introPlan(timeline,videoSeconds,masterSound.intro,leadSeconds);
  const segments=music?musicPlan(timeline,videoSeconds,music,music.asset.id,intro.quiet):[];
  // Placements belong to the story, so a teaser before it does not move them. They play at exactly the level they were given; only scene sound and background music give way to speech.
  const mix=masterSound.mix?mixCues({...masterSound.mix,entries:timeline.filter(e=>!e.teaser).map(e=>({start:e.start,seconds:e.seconds,sceneId:e.sceneId,shotId:e.shotId}))})
    .flatMap(cue=>{const asset=masterSound.mix.assets[cue.assetId];return asset?[{...cue,asset}]:[];}):[];
  return {sceneCues,music:segments,musicAsset:music?.asset??null,intro:intro.segments,introAsset:masterSound.intro?.asset??null,mix};
}

/** Audio elements for the master video. Cues and music segments are separate mixer tracks. */
export function masterAudioMarkup({sceneCues,musicSegments:segments,intro=[],mix=[]}){
  const sceneMarkup=musicAudioMarkup(sceneCues.map(cue=>({src:cue.src,start:cue.start,duration:cue.duration,mediaStart:cue.mediaStart,volume:cue.volume})),'master-scene',SCENE_SOUND_TRACK);
  const musicMarkup=musicAudioMarkup(segments,'master-music',MUSIC_TRACK);
  const mixMarkup=mix.map((cue,i)=>musicAudioMarkup([cue],'master-mix-'+i,MIX_TRACK+i)).join('');
  return sceneMarkup+musicMarkup+musicAudioMarkup(intro,'master-intro',INTRO_TRACK)+mixMarkup;
}
