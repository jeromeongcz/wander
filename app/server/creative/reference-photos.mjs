// Reference photos: an AI may look at one photo the person chose before it draws an object or a place. The photo is never drawn, saved to Assets or put in a video.
// Only the words in the search box leave this computer.
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {searchWords} from '../audio-production/discovery.mjs';
import {CreativeError} from './providers.mjs';
import {decodePlan} from './schema.mjs';

const fail=(status,message)=>{throw new CreativeError(status,message);};
const COMMONS='https://commons.wikimedia.org/w/api.php',WIKIPEDIA='https://en.wikipedia.org/w/api.php',OPENVERSE='https://api.openverse.org/v1/images/';
/** Photos are taken only from where these sites keep them, so no answer can point this app at another address. */
const hosts=/^(?:upload|thumb)\.wikimedia\.org$|^api\.openverse\.org$/;
const headers={'user-agent':'WanderHub'},ENOUGH=8,LARGEST=6_000_000;
const line=(value,max)=>String(value??'').replace(/<[^>]*>/g,' ').replace(/&(?:amp|quot|nbsp|#0?39);/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const web=value=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:null;}catch{return null;}};
const allowed=value=>{const url=web(value);return url&&hosts.test(new URL(url).hostname)?url:null;};
const kindOf=b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff?'image/jpeg':b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))?'image/png':b.subarray(0,4).toString('latin1')==='RIFF'&&b.subarray(8,12).toString('latin1')==='WEBP'?'image/webp':null;

/** One photo from Wikimedia, or null when it is a drawing, an icon, or kept only for one article. */
export function readWikiPhoto(page){
  const info=page?.imageinfo?.[0],small=allowed(info?.thumburl),whole=allowed(info?.url),site=web(info?.descriptionurl);
  if(!small||!whole||!site||page.imagerepository==='local'&&!site.startsWith('https://commons.wikimedia.org/')||!/^image\/(?:jpeg|png|webp)$/.test(info.mime)||info.width<300||info.height<200)return null;
  const meta=info.extmetadata??{};
  return {title:line(page.title?.replace(/^File:/,'').replace(/\.\w+$/,'').replace(/_/g,' '),90),maker:line(meta.Artist?.value,60)||'unknown maker',licence:line(meta.LicenseShortName?.value,40),page:site,small,
    large:info.width>960?small.replace('/330px-','/960px-'):whole};
}
export function readOpenPhoto(x){
  const small=allowed(x?.thumbnail),page=web(x?.foreign_landing_url);
  return small&&page?{title:line(x.title,90)||'Untitled',maker:line(x.creator,60)||'unknown maker',licence:line(`${x.license==='cc0'||x.license==='pdm'?x.license:'CC '+x.license} ${x.license_version??''}`,40).toUpperCase(),page,small,large:small}:null;
}
async function json(address,params,signal){
  const url=new URL(address);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  const answer=await fetch(url,{headers:{...headers,accept:'application/json'},redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(12_000)])});
  if(!answer.ok)throw Object.assign(new Error('refused'),{limited:answer.status===429});
  const value=await answer.json();if(value?.error)throw new Error('busy');
  return value;
}
const wiki=(address,params,signal)=>json(address,{action:'query',format:'json',formatversion:'2',...params},signal).then(v=>(v.query?.pages??[]).sort((a,b)=>(a.index??0)-(b.index??0)));
const picture={prop:'imageinfo',iiprop:'url|mime|size|extmetadata',iiurlwidth:'330',iiextmetadatafilter:'LicenseShortName|Artist'};
const commons=(words,page,signal)=>wiki(COMMONS,{generator:'search',gsrnamespace:'6',gsrsearch:words+' filetype:bitmap',gsrlimit:'20',gsroffset:String(page*20),...picture},signal);
/** The photos in the best article for these words, then the first photo of the other articles. */
async function wikipedia(words,page,signal){
  const found=await wiki(WIKIPEDIA,{generator:'search',gsrnamespace:'0',gsrsearch:words,gsrlimit:'10',gsroffset:String(page*10),prop:'pageimages',piprop:'name',pilimit:'10'},signal);
  if(!found.length)return [];
  const leads=found.flatMap(p=>p.pageimage?['File:'+p.pageimage]:[]),name=t=>t.replace(/_/g,' '),order=leads.map(name);
  const [first,inside]=await Promise.all([leads.length?wiki(WIKIPEDIA,{titles:leads.join('|'),...picture},signal):[],wiki(WIKIPEDIA,{titles:found[0].title,generator:'images',gimlimit:'20',...picture},signal)]);
  first.sort((a,b)=>order.indexOf(name(a.title))-order.indexOf(name(b.title)));
  const own=found[0].pageimage?first.splice(0,1):[];
  return [...own,...inside,...first];
}
const openverse=(words,page,signal)=>json(OPENVERSE,{q:words,license_type:'commercial,modification',page_size:'20',page:String(page+1)},signal).then(v=>v.results??[]);

export function createReferencePhotos({store,targetsOf}){
  const {all,get,run,tx}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS reference_photos(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), target_id TEXT NOT NULL, words TEXT NOT NULL, page INTEGER NOT NULL, data TEXT NOT NULL, used INTEGER NOT NULL)`);
  const rows=(id,target,words)=>all('SELECT * FROM reference_photos WHERE project_id=? AND target_id=? AND words=? ORDER BY rowid',id,target,words);
  const need=(id,target)=>targetsOf(id).find(t=>t.id===target)??fail(404,'That object or environment is not in the plan any more.');
  const view=(id,target,words,note)=>({words,photos:rows(id,target,words).map(r=>{const {title,maker,licence,page}=JSON.parse(r.data);return {id:r.id,title,maker,licence,page:web(page)??''};}),...(note?{note}:{})});
  /** What was found last time for this object or place. Asks no site. */
  function list(id,target){
    const {name}=need(id,target),last=get('SELECT words FROM reference_photos WHERE project_id=? AND target_id=? ORDER BY used DESC,rowid DESC LIMIT 1',id,target);
    return view(id,target,last?.words??searchWords(name));
  }
  /** Words that were searched before are shown again without asking; `more` asks for the next photos. */
  async function search(id,body,signal=new AbortController().signal){
    need(id,body?.target);const target=body.target,words=searchWords(body.words);
    if(!words)fail(400,'Type what to search for.');
    const known=rows(id,target,words);
    if(known.length&&body.more!==true){run('UPDATE reference_photos SET used=? WHERE project_id=? AND target_id=? AND words=?',Date.now(),id,target,words);return view(id,target,words);}
    const page=known.length?known.at(-1).page+1:0,seen=new Set(known.map(r=>JSON.parse(r.data).page)),found=[];let answered=false,limited=false;
    const take=async(ask,read)=>{
      try{for(const x of await ask(words,page,signal)){const photo=read(x);if(photo&&!seen.has(photo.page)){seen.add(photo.page);found.push(photo);}}answered=true;}
      catch(e){signal.throwIfAborted();if(e.limited)limited=true;}
    };
    await take(commons,readWikiPhoto);
    if(found.length<ENOUGH)await take(wikipedia,readWikiPhoto);
    // Openverse allows few searches a day and Audio Discovery needs them too, so it is asked only for more photos or when there are too few.
    if(found.length<ENOUGH||page)await take(openverse,readOpenPhoto);
    if(!answered)fail(503,limited?'The photo sites have reached their limit for now. Try again later, or draw without a photo.':'The photo sites could not be reached or are busy. Try again in a few minutes, or draw without a photo.');
    need(id,target);
    tx(()=>{for(const photo of found.slice(0,40))run('INSERT INTO reference_photos VALUES (?,?,?,?,?,?,?)',randomUUID(),id,target,words,page,JSON.stringify(photo),Date.now());});
    return view(id,target,words,found.length?'':known.length?'No more photos were found for these words. Try other words.':'No photo was found for these words. Short English words find more, such as “fried chicken”.');
  }
  const find=(id,target,photo)=>get('SELECT id,data FROM reference_photos WHERE id=? AND project_id=? AND target_id=?',photo,id,target)??fail(404,'That photo is not in the list any more. Search again.');
  /** The photo itself, read through this app so the screen contacts no other site. */
  async function file(id,photo,size='small',signal=new AbortController().signal){
    const row=get('SELECT data FROM reference_photos WHERE id=? AND project_id=?',photo,id)??fail(404,'That photo is not in the list any more. Search again.');
    const data=JSON.parse(row.data),url=allowed(data[size]);let bytes=null;
    try{
      const answer=url?await fetch(url,{headers,redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(20_000)])}):null;
      if(answer?.ok&&!(Number(answer.headers.get('content-length'))>LARGEST)){
        const parts=[];let total=0;for await(const part of answer.body){total+=part.length;if(total>LARGEST)break;parts.push(part);}
        if(total<=LARGEST)bytes=Buffer.concat(parts);
      }
    }catch{signal.throwIfAborted();}
    const mime=bytes&&kindOf(bytes);
    if(!mime)fail(502,'The photo could not be loaded. Choose another one.');
    return {bytes,mime};
  }
  return {list,search,file,find};
}

/** Draws from the photo, then shows the AI its own drawing beside the photo once, so it can correct it. A failed comparison keeps the first drawing and says so. */
export async function drawFromPhoto({photo,draw,ask,compile,prompt,checkPrompt,update,notes,signal,failed}){
  const dir=await mkdtemp(join(tmpdir(),'wander-photo-')),keep=async({bytes,mime})=>{const path=join(dir,randomUUID());await writeFile(path,bytes,{mode:0o600});return {path,mime};};
  try{
    const seen=await keep(photo),first=await ask(prompt,[seen]);
    signal.throwIfAborted();
    const drafted=compile(first.result);
    try{
      update('Comparing the drawing with the photo');
      const drawn=await keep({bytes:await draw(drafted,signal),mime:'image/jpeg'}),second=await ask(checkPrompt(decodePlan(first.result).models[0]),[seen,drawn]);
      compile(second.result);
      const sum=key=>(first.usage?.[key]??0)+(second.usage?.[key]??0);
      return {...second,usage:first.usage||second.usage?{...second.usage,input:sum('input'),output:sum('output')}:null};
    }catch(e){
      signal.throwIfAborted();failed(e);
      notes.push('The drawing was saved without the last comparison with the photo.');
      return first;
    }
  }finally{await rm(dir,{recursive:true,force:true}).catch(()=>{});}
}
