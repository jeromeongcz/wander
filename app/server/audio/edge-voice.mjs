import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {setTimeout as sleep} from 'node:timers/promises';
import {CreativeError} from '../creative/providers.mjs';
import {probe} from '../export/native.mjs';
import {defaultDelivery} from './delivery.mjs';

// Microsoft Edge's online voices. Unlike every other voice here, each line's text is sent to Microsoft, and the service is unofficial: it can change or be blocked.
// A failure is reported as a failure. It never switches to another voice.
const exec=promisify(execFile);
export const EDGE_VOICES=[
  {name:'fil-PH-BlessicaNeural',label:'Blessica (Filipino, female)',locale:'fil-PH',gender:'female'},
  {name:'fil-PH-AngeloNeural',label:'Angelo (Filipino, male)',locale:'fil-PH',gender:'male'},
  {name:'en-PH-RosaNeural',label:'Rosa (Philippine English, female)',locale:'en-PH',gender:'female'},
  {name:'en-PH-JamesNeural',label:'James (Philippine English, male)',locale:'en-PH',gender:'male'}];
const language={Filipino:'fil',English:'en'};
// Microsoft offers one woman and one man per language, so a cast of more needs the same voice set lower or higher. The label says so.
const shifts=[{key:'',note:'',pitch:'+0Hz'},{key:'@low',note:', lower and older',pitch:'-16Hz'},{key:'@high',note:', higher and younger',pitch:'+22Hz'}];
const offered=EDGE_VOICES.flatMap(v=>shifts.map(s=>({...v,id:'edge:'+v.name+s.key,label:v.label+s.note,pitch:s.pitch})));
export const isEdgeVoice=id=>offered.some(v=>v.id===id);
export const edgeVoice=id=>offered.find(v=>v.id===id)??null;
/** The online voices, shaped like the other voice options. */
export const edgeVoiceOptions=()=>offered.map(v=>({id:v.id,label:v.label,quality:'edge',engine:'edge',locale:v.locale,gender:v.gender,online:true}));
/** True when the voice speaks the project's language. */
export const edgeFits=(id,lang)=>{const v=edgeVoice(id);return !!v&&v.locale.startsWith(language[lang]??'?');};
/** The voice a speaker of this gender gets by default in this language, else the first voice of that language. */
export const defaultEdgeVoice=(lang,gender)=>{
  const fits=EDGE_VOICES.filter(v=>edgeFits('edge:'+v.name,lang));
  const v=fits.find(x=>x.gender===gender)??fits[0];
  return v?'edge:'+v.name:null;
};

let enabled=true;
/** Online voices are on unless they were turned off in Audio settings. */
export const onlineVoicesEnabled=()=>enabled;
export const setOnlineVoices=value=>{enabled=value!==false;};

const escapeXml=text=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
export const edgeRate=pace=>{const pct=Math.round(((Number.isFinite(pace)&&pace>0?pace:1)-1)*100);return (pct>=0?'+':'')+pct+'%';};

/** Voices for several speakers of one gender, so no two sound the same while there are enough: plain, lower, higher. An older speaker takes the lower one first. */
export const distinctEdgeVoice=(lang,gender,taken=[],older=false)=>{
  const plain=defaultEdgeVoice(lang,gender);
  return plain&&([...(older&&taken.includes(plain)?['@low']:['']),'','@low','@high'].map(k=>plain+k).find(v=>!taken.includes(v))??plain);
};
/** When each word is spoken, from the service's own messages (times come in ten-millionths of a second). */
export const wordsFrom=items=>items.filter(i=>i?.Type==='WordBoundary'&&Number.isFinite(i.Data?.Offset)&&Number.isFinite(i.Data?.Duration)&&i.Data.text?.Text)
  .map(({Data:{Offset,Duration,text}})=>({word:text.Text,start:+(Offset/1e7).toFixed(4),end:+((Offset+Duration)/1e7).toFixed(4)}));

/** The real service, through the msedge-tts package, loaded only when a line is spoken. */
async function serviceTransport({voice,text,rate,pitch,signal}){
  const {MsEdgeTTS,OUTPUT_FORMAT}=await import('msedge-tts');
  // Sound normally starts within a second. Now and then a connection stays silent for good; that one is given up early.
  const tts=new MsEdgeTTS({synthesisTimeoutMs:8000});
  try{
    await tts.setMetadata(voice,OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,{wordBoundaryEnabled:true});
    const {audioStream,metadataStream}=tts.toStream(text,{rate,pitch});
    const chunks=[],items=[];
    // Word times are a bonus: a line without them is still a good line.
    metadataStream?.on('data',c=>{try{items.push(...(JSON.parse(c.toString()).Metadata??[]));}catch{/* not word times */}});metadataStream?.on('error',()=>{});
    await new Promise((resolve,reject)=>{
      const abort=()=>reject(signal.reason??new Error('aborted'));
      signal?.addEventListener('abort',abort,{once:true});
      audioStream.on('data',c=>chunks.push(c));
      audioStream.on('error',reject);
      audioStream.on('close',()=>{signal?.removeEventListener('abort',abort);resolve();});
    });
    return {audio:Buffer.concat(chunks),words:wordsFrom(items)};
  }finally{tts.close();}
}

/** Why a try failed, in plain words. The service's own text is never passed on: it could hold the line that was sent. */
function reasonOf(error){
  const text=String(error?.message??''),refused=/Unexpected server response: (\d{3})/.exec(text)?.[1];
  if(refused)return `it refused the request (${refused})`;
  if(/connection timed out/i.test(text))return 'connecting took too long';
  if(/synthesis timed out/i.test(text))return 'it connected but sent no sound';
  if(/ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH/.test(text+error?.code))return 'this computer could not reach the internet';
  if(/ECONN|EPIPE|closed/i.test(text+error?.code))return 'the connection was cut';
  return 'unknown error';
}

// After a line that never got an answer the service is probably away, so for a minute the next lines ask once, unless one is answered.
let awayUntil=0;
/** Speaks text with an Edge voice. A line without an answer is asked again on a new connection, always in the same voice. Returns the same shape as the other system voices: WAV bytes and their duration. */
export async function runEdgeSpeech(text,voiceId,signal,delivery=defaultDelivery,{transport=serviceTransport,waits=[500,2000,5000]}={}){
  const voice=edgeVoice(voiceId);
  if(!voice)throw new CreativeError(400,'Choose one of the Edge online voices.');
  if(!enabled)throw new CreativeError(409,'Online voices are turned off in Audio settings. Turn them on, or choose another voice.');
  signal?.throwIfAborted();
  let mp3,words=[],silent=false,reason='';
  for(const wait of [0,...(Date.now()<awayUntil?[]:waits)]){
    if(wait)await sleep(wait,undefined,{signal});
    try{const made=await transport({voice:voice.name,text:escapeXml(text),rate:edgeRate(delivery?.pace),pitch:voice.pitch,signal});mp3=made?.audio??made;words=made?.words??[];silent=false;}
    catch(error){if(signal?.aborted)throw error;silent=true;reason=reasonOf(error);}
    if(mp3?.length)break;
  }
  awayUntil=silent?Date.now()+60_000:0;
  // The text is not part of the message, and no other voice is used.
  if(silent)throw new CreativeError(503,`The Edge voice service did not answer: ${reason}. Nothing was generated and no other voice was used.`);
  if(!mp3?.length)throw new CreativeError(503,'The Edge voice service returned no audio. Nothing was generated and no other voice was used.');
  const dir=await mkdtemp(join(tmpdir(),'wanderhub-edge-'));
  try{
    const input=join(dir,'in.mp3'),output=join(dir,'out.wav');
    await writeFile(input,mp3,{mode:0o600});
    await exec(process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg',['-nostdin','-v','error','-i',input,'-ac','1','-ar','48000',output],{signal,windowsHide:true});
    const duration=Number((await probe(output,signal)).format?.duration);
    if(!Number.isFinite(duration)||duration<=0)throw new CreativeError(503,'The Edge voice returned audio that could not be read.');
    return {bytes:await readFile(output),duration,phones:[],words:words.filter(w=>w.start<duration),engine:'Edge online voice'};
  }finally{await rm(dir,{recursive:true,force:true});}
}
