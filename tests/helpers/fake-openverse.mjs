import {wavOf} from './synthetic-recording.mjs';

/** Openverse and the places its sounds are kept, answered inside the test. Everything else goes through as usual. */
export function fakeOpenverse(t,{left=9}={}){
  const real=globalThis.fetch,seen=[],state={limited:false,left},id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
  const sound=(n,title,extra={})=>({id:id(n),title,creator:'Maker '+n,url:`https://upload.wikimedia.org/${n}.wav`,foreign_landing_url:'https://commons.wikimedia.org/wiki/'+n,license:'by',license_version:'4.0',source:'freesound',category:null,filetype:'wav',duration:2000+n*100,tags:[{name:'farm'}],...extra});
  const found={rooster:[sound(1,'Rooster far.wav'),sound(2,'Rooster near',{license:'cc0',license_version:'1.0'}),sound(3,'Not allowed',{license:'by-sa'}),sound(4,'Elsewhere',{url:'https://127.0.0.1/4.wav'}),sound(5,'Old file',{filetype:'ogg'})],
    'sad guitar':[sound(6,'Sad guitar',{source:'jamendo',category:'music',duration:4000}),...Array.from({length:12},(_,i)=>sound(20+i,'Guitar '+i))]};
  globalThis.fetch=async(input,init)=>{
    const url=new URL(typeof input==='string'||input instanceof URL?input:input.url);
    if(url.hostname==='api.openverse.org'){
      seen.push({q:url.searchParams.get('q'),all:Object.fromEntries(url.searchParams)});
      if(state.limited)return Response.json({detail:'throttled'},{status:429,headers:{'retry-after':'7200','x-ratelimit-available-anon_search':'0'}});
      return Response.json({results:found[url.searchParams.get('q')]??[]},{headers:{'x-ratelimit-available-anon_search':String(--state.left)}});
    }
    if(url.hostname==='upload.wikimedia.org'){
      const n=Number(url.pathname.slice(1,-4)),all=wavOf([[200+n*10,2+n/10]]),range=/^bytes=(\d+)-(\d*)$/.exec(new Headers(init?.headers).get('range')??'');
      if(!range)return new Response(all,{headers:{'content-type':'audio/wav','content-length':String(all.length)}});
      const end=range[2]?Number(range[2]):all.length-1,part=all.subarray(Number(range[1]),end+1);return new Response(part,{status:206,headers:{'content-type':'audio/wav','content-length':String(part.length),'content-range':`bytes ${range[1]}-${end}/${all.length}`}});
    }
    return real(input,init);
  };
  t.after(()=>{globalThis.fetch=real;});
  return {seen,state,id};
}
export const model={id:'fixture-model',label:'Fixture',reasoning:['default']};
/** An AI that names search words, picks the second sound and suggests one sound for scene 1. */
export const listener=asked=>({catalog:async()=>[model],generate:async(_route,prompt,schema)=>{
  asked.push(prompt);const p=schema.properties;
  return {result:p.searches?{searches:/gitara/.test(prompt)?['harana guitar','sad guitar','slow guitar']:['rooster']}:p.picks?{picks:[{n:/Sad guitar/.test(prompt)?1:2,why:'It is close and clear.',moods:['sad']},{n:99,why:'x',moods:[]}]}
    :{sounds:[{scene:1,name:'Rooster at dawn',searches:['rooster'],kind:'effect',why:'The morning starts here.'},{scene:9,name:'No scene',searches:['x'],kind:'effect',why:''}]}};
}});
