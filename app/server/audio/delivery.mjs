import {CreativeError} from '../creative/providers.mjs';

// How a local voice is asked to speak: pace and pauses, and the pure parts of the macOS and Windows speech helpers.
const bad=message=>new CreativeError(400,message);
export const defaultDelivery={pace:1,pause:0};
/** Pace is a multiplier of the voice's own speed (0.6 to 1.4); pause is extra silence in milliseconds after a sentence (0 to 1000). */
export function normalizeDelivery(value){
  if(value===undefined||value===null)return {...defaultDelivery};
  const pace=value.pace??1,pause=value.pause??0;
  if(typeof pace!=='number'||!Number.isFinite(pace)||pace<.6||pace>1.4)throw bad('Choose a pace from 0.6 to 1.4 times the voice\'s own speed.');
  if(!Number.isInteger(pause)||pause<0||pause>1000)throw bad('Choose a pause from 0 to 1000 milliseconds.');
  return {pace:Math.round(pace*100)/100,pause};
}
const strip=text=>text.replace(/\[\[[^\]]*\]\]/g,'');
const sentence=/([.!?])(\s+|$)/g,clause=/,(\s+)/g;
const clausePause=ms=>Math.round(ms*.3);

export const macRate=pace=>Math.max(90,Math.min(300,Math.round(175*pace)));
/** `say` accepts silence as an embedded command. Speech commands already in the script are removed first. */
export function macPausedText(text,pause){
  const clean=strip(text);
  if(!pause)return clean;
  return clean.replace(sentence,(_,mark,space)=>mark+' [[slnc '+pause+']]'+(space?' ':'')).replace(clause,(_,space)=>', [[slnc '+clausePause(pause)+']]'+space);
}
// Voices made to be heard as effects or characters, not to read a script.
const novelty=new Set(['Albert','Bad News','Bahh','Bells','Boing','Bubbles','Cellos','Wobble','Good News','Jester','Organ','Superstar','Trinoids','Whisper','Zarvox','Fred','Junior','Kathy','Ralph']);
export function parseMacVoices(output){
  const list=new Map();
  for(const line of output.split('\n')){
    const match=line.match(/^(.+?)\s+(en_[A-Z]{2})\s+#/);
    if(!match)continue;
    const name=match[1].trim();
    if(novelty.has(name.split(' (')[0])||!/^[\w .()'-]{1,80}$/.test(name))continue;
    const quality=/\(Premium\)/.test(name)?'premium':/\(Enhanced\)/.test(name)?'enhanced':'standard';
    list.set('mac:'+name,{id:'mac:'+name,label:'macOS · '+name,quality,locale:match[2]});
  }
  return [...list.values()];
}

export const windowsRate=pace=>Math.max(-10,Math.min(10,Math.round((pace-1)*10)));
const escapeXml=text=>text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
export function windowsSsml(text,delivery,voice){
  if(!/^[\w .()-]{1,80}$/.test(voice))throw bad('That Windows voice name is not valid.');
  let body=escapeXml(strip(text));
  if(delivery.pause)body=body.replace(sentence,(_,mark,space)=>mark+'<break time="'+delivery.pause+'ms"/>'+(space?' ':'')).replace(clause,(_,space)=>',<break time="'+clausePause(delivery.pause)+'ms"/>'+space);
  return '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><voice name="'+voice+'">'+body+'</voice></speak>';
}
export function parseWindowsVoices(json){
  let rows;
  try{rows=JSON.parse(json);}catch{throw new CreativeError(503,'Windows did not return its voice list.');}
  return (Array.isArray(rows)?rows:[rows]).flatMap(row=>{
    if(typeof row?.Name!=='string'||!/^[\w .()-]{1,80}$/.test(row.Name)||!/^en/i.test(row.Culture??''))return [];
    return [{id:'win:'+row.Name,label:'Windows · '+row.Name,quality:/Natural|Neural/i.test(row.Name)?'enhanced':'standard',locale:String(row.Culture).replace('-','_')}];
  });
}
/** Word timings from System.Speech's SpeakProgress events: each word starts at the audio position the event reports. */
export function parseWordProgress(json,duration){
  let rows;
  try{rows=JSON.parse(json);}catch{throw new CreativeError(422,'The voice returned invalid word timing.');}
  if(!Array.isArray(rows)||rows.length>5000||rows.some(r=>typeof r?.w!=='string'||!Number.isFinite(r.t)||r.t<0))throw new CreativeError(422,'The voice returned invalid word timing.');
  return rows.map((row,i)=>({word:row.w,start:row.t,end:Math.min(duration,rows[i+1]?.t??duration)}));
}
