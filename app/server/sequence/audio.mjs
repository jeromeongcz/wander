import {localLanguageRoute,synthesizeLanguage} from '../audio/multilingual.mjs';
import {installedMacVoices,runMacSpeech} from '../audio/macos-voice.mjs';
import {installedWindowsVoices,runWindowsSpeech} from '../audio/windows-voice.mjs';
import {defaultDelivery} from '../audio/delivery.mjs';
import {phoneticTiming} from '../audio/phonetic.mjs';
import {edgeVoiceOptions,isEdgeVoice,onlineVoicesEnabled,runEdgeSpeech} from '../audio/edge-voice.mjs';
import {createHash} from 'node:crypto';
import {captionCues,synthAmbience,runSpeech} from '../audio/engine.mjs';
import {probe} from '../export/native.mjs';
import {CreativeError} from '../creative/providers.mjs';

const err=(status,message)=>new CreativeError(status,message);
const speechKinds=new Set(['narration','dialogue']);
export const localVoices=['cmu_us_slt','cmu_us_kal','cmu_us_awb','cmu_us_rms'];
export const narrationVoiceKey='@narrator';
export const voiceOptions=()=>[...localVoices.map(id=>({id,label:'Flite '+id.slice(7).toUpperCase()+' (must be installed)'})),...installedMacVoices(),...installedWindowsVoices(),...(onlineVoicesEnabled()?edgeVoiceOptions():[])];
/** A voice cloned in Audio Production, pinned to the exact approved version that was chosen. */
export const cloneVersionOf=voice=>typeof voice==='string'&&voice.startsWith('clone:')?voice.slice(6):null;
export const englishVoiceEngine=id=>id.startsWith('clone:')?'ZONOS3-Mini':isEdgeVoice(id)?'Edge online voice':id.startsWith('mac:')?'macOS system voice':id.startsWith('win:')?'Windows system voice':'Flite';
const routeId=route=>route?JSON.stringify([route.engine,route.voice??null,route.model??null]):null;
/** The key of earlier versions, kept so recordings saved under it can be carried over. */
/** What a cue says: its kind, speaker, words and language. An approved take belongs to this, whichever voice is selected now. */
export const wordsKey=(seq,language)=>createHash('sha256').update(JSON.stringify(['seq-words-v1',seq.kind,seq.subjectId??'',seq.description,language])).digest('hex');
export const legacyAudioKey=(seq,language,voice=localVoices[0])=>createHash('sha256').update(JSON.stringify(['seq-audio-v1',
  seq.kind,seq.subjectId,seq.description,seq.action,seq.end-seq.start,language,...(voice===localVoices[0]?[]:[voice])])).digest('hex');
/** What a take is: the spoken words, the speaker, the language and the engine. Direction text and the slot are not part of it. */
export const takeSpec=(seq,language,voice=localVoices[0],route=null,delivery=defaultDelivery)=>({kind:seq.kind,subjectId:seq.subjectId??'',text:seq.description,language,voice,engine:routeId(route),pace:delivery.pace,pause:delivery.pause});
export const audioKey=(seq,language,voice=localVoices[0],route=null,delivery=defaultDelivery)=>{
  const s=takeSpec(seq,language,voice,route,delivery);
  return createHash('sha256').update(JSON.stringify(['seq-audio-v2',s.kind,s.subjectId,s.text,s.language,...(voice===localVoices[0]?[]:[voice]),...(s.engine?[s.engine]:[]),...(s.pace!==1||s.pause?['delivery',s.pace,s.pause]:[])])).digest('hex');
};
/** Whether an earlier take can stand in for the current cue. Voice and engine may differ; the words, speaker, language and length may not. */
export function compareTake(spec,current,takeSeconds,slotSeconds){
  if(!spec)return {differences:[],blocked:'This earlier recording cannot be checked against the current cue.'};
  if(spec.kind!==current.kind||spec.subjectId!==current.subjectId)return {differences:[],blocked:'It was made for a different speaker or kind of cue.'};
  if(spec.language!==current.language)return {differences:[],blocked:'It is in a different language.'};
  if(spec.text!==current.text)return {differences:[],blocked:'It says different words.'};
  if(speechKinds.has(current.kind)&&takeSeconds>slotSeconds+1/24)return {differences:[],blocked:'It is longer than this cue\'s speaking time.'};
  const differences=[];
  if(spec.voice!==current.voice)differences.push('voice');
  if((spec.engine??null)!==(current.engine??null))differences.push('engine');
  if((spec.pace??1)!==(current.pace??1))differences.push('pace');
  if((spec.pause??0)!==(current.pause??0))differences.push('pauses');
  return {differences,blocked:null};
}
export async function buildAudio(seq,language,{input=null,mime=null,analyse=false,transcript=null,voice=localVoices[0],route=localLanguageRoute(language),delivery=defaultDelivery,cloneSpeech=null,signal}={}){
  const seconds=seq.end-seq.start, line=seq.description, spoken=speechKinds.has(seq.kind);
  let data;
  if(input){
    const info=await probe(input,signal),stream=info.streams?.find(s=>s.codec_type==='audio');
    if(!stream)throw err(422,'The selected source does not contain audio.');
    const duration=Number(stream.duration??info.format.duration);
    if(!Number.isFinite(duration)||duration<=0)throw err(422,'The selected audio has no valid duration.');
    data={duration,phones:[],captions:spoken?captionCues(transcript??line,duration,[]):[]};
    if(analyse){
      if(seq.kind!=='dialogue')throw err(400,'Choose a character dialogue recording for phonetic analysis.');
      data.visemes=await phoneticTiming(input,mime,duration,signal);
    }
  }else if(spoken&&cloneVersionOf(voice)){
    if(!cloneSpeech)throw err(409,'Narration in a cloned voice is not available here yet.');
    data=await cloneSpeech({versionId:cloneVersionOf(voice),text:line,language,signal});
    data.captions=captionCues(line,data.duration,[],data.words);
  }else if(spoken&&isEdgeVoice(voice)){
    data=await runEdgeSpeech(line,voice,signal,delivery);
    data.captions=captionCues(line,data.duration,[],data.words);
  }else if(spoken){
    data=language==='English'?(voice.startsWith('mac:')?await runMacSpeech(line,voice,signal,delivery):voice.startsWith('win:')?await runWindowsSpeech(line,voice,signal,delivery):await runSpeech(line,signal,voice)):await synthesizeLanguage(line,language,route,signal);
    if(language!=='English'||data.engine==='macOS system voice'||data.engine==='Windows system voice')data.captions=captionCues(line,data.duration,[],data.words);
  }else if(seq.kind==='ambience'&&/wind|forest|air|ambient/i.test(line)){
    if(seconds>120)throw err(409,'Limit local ambience to 120 seconds per sequence.');
    data={bytes:synthAmbience(seconds),duration:seconds,phones:[],captions:[]};
  }else throw err(409,'Import a compatible WAV or MP3 for '+seq.name+'.');
  // Speech keeps its true length; it is flagged, not cut, when it is longer than its slot.
  return {...data,duration:spoken?data.duration:Math.min(seconds,data.duration),overlong:spoken&&data.duration>seconds+1/24};
}

/** A short sample in a chosen voice, for choosing one. Nothing is saved. */
export async function auditionSpeech(voice,text,delivery,signal){
  if(!voiceOptions().some(v=>v.id===voice))throw err(400,'Choose a voice that is installed on this computer.');
  const speaker=isEdgeVoice(voice)?runEdgeSpeech(text,voice,signal,delivery):voice.startsWith('mac:')?runMacSpeech(text,voice,signal,delivery):voice.startsWith('win:')?runWindowsSpeech(text,voice,signal,delivery):runSpeech(text,signal,voice);
  const {bytes,duration}=await speaker;
  return {bytes,duration};
}
export function mixTracks(tracks){
  const speech=tracks.filter(t=>speechKinds.has(t.kind));
  const output=[];
  const peak=Math.max(1,...speech.map(a=>speech.filter(t=>t.start<=a.start&&t.start+t.duration>a.start).length));
  const beds=Math.max(1,tracks.length-speech.length);
  for(const t of tracks){
    const end=t.start+t.duration;
    if(speechKinds.has(t.kind)){
      output.push({...t,gain:.78/peak,offset:0});
      continue;
    }
    const cuts=[t.start,end,...speech.flatMap(v=>[v.start,v.start+v.duration]).filter(x=>x>t.start&&x<end)].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];
      if(b-a<.005)continue;
      const talking=speech.some(s=>(a+b)/2>=s.start&&(a+b)/2<s.start+s.duration);
      output.push({...t,start:a,duration:b-a,offset:a-t.start,gain:(t.kind==='sound'?.14:.13)*(talking?.40:1)/beds});
    }
  }
  return output;
}
const mouth=(phone)=>/^(pau|sil|m|b|p)$/.test(phone)?0:/^(ao|ow|uw|uh|w|oy|er)$/.test(phone)?2:1;
const viseme=label=>/[AX]/.test(label)?0:/[EF]/.test(label)?2:1;
export function bindMouth(shot,tracks){
  return {...shot,layers:shot.layers.map(l=>{
    const auto=Array.isArray(l.autoMouthFrames);
    if(!auto&&(l.kind!=='mouth'||l.frames.length!==3))return l;
    const lines=tracks.filter(x=>x.kind==='dialogue'&&x.subjectId===l.subjectId&&(x.visemes?.length||x.phones?.length));
    const mouthCues=lines.flatMap(x=>(x.visemes?.length?x.visemes:x.phones).map(([a,b,p])=>({start:x.start+a,end:Math.min(x.start+x.duration,x.start+b),frame:x.visemes?.length?viseme(p):mouth(p)})).filter(c=>c.end>c.start));
    return mouthCues.length?(auto?{...l,autoMouthCues:mouthCues}:{...l,mouthCues}):l;
  })};
}
