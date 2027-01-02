import type { State, Project, Scene } from '../../shared/model.ts';
import catalogs from './catalog-fixtures.json';
import sceneFixture from './scene-fixture.json';
import { configDefault } from '../../shared/creative.ts';
import { builtInWorlds } from '../../shared/worlds/world.mjs';

const KEY='wanderhub-preview-data-v1';
const unavailable='This action is simulated in the preview and is unavailable here. No local server, AI provider, model, download, or renderer is connected.';
const now=()=>Date.now();
const id=()=>`demo-${crypto.randomUUID()}`;
const sequenceConfig={...configDefault,details:{...configDefault.details,research:configDefault.details?.research??'automatic',fields:{...configDefault.details?.fields,'Production plan format':'Sequences'}}};
const sampleState=():State=>{
  const a:Project={id:'demo-project-1',title:'The Lantern Keeper',title_custom:1,kind:'Original short story',format:'16:9',premise:'A village lantern keeper discovers that the lights guide lost travelers home.',step:0,updated:now(),};
  const b:Project={id:'demo-project-2',title:'Tides of the Old Harbor',title_custom:1,kind:'Folklore',format:'9:16',premise:'A quiet harbor keeps a promise made generations ago.',step:1,updated:now()};
  const other:Scene={id:'demo-scene-2',project_id:b.id,title:'Before sunrise',asset_id:null,duration:10,trim_in:0,created:now()};
  return {projects:[a,b],scenes:[sceneFixture.scene as Scene,other],assets:sceneFixture.assets as State['assets'],jobs:[{id:'demo-job-1',scene_id:null,project_id:b.id,name:'Sample storyboard',state:'completed',stage:'Complete',done:3,total:3,created:now()-3600000,updated:now()-1800000,detail:'Example preview activity.'}],notices:[],unread:0,aiRoutes:{default:null,overrides:{}},aiLimits:[],creative:{[a.id]:sceneFixture.creative as unknown as State['creative'][string],[b.id]:{config:sequenceConfig,draft:null,approved:now(),version:0}},library:[],artLayers:[],motion:{},sound:{},exports:[],timelines:{},publish:{},imagegen:{results:[],requirements:[]},gates:{[a.id]:{plan:true,visuals:false,compose:false,max:1},[b.id]:{plan:true,visuals:false,compose:false,max:1}},series:[]};
};
let state:State;
const load=():State=>{try{
  const value=localStorage.getItem(KEY);if(!value)return sampleState();
  const saved=JSON.parse(value) as State;
  // Upgrade the original built-in example without replacing user-created demo projects.
  if(saved.projects.some(p=>p.id==='demo-project-1')&&!saved.creative['demo-project-1']?.draft){
    saved.creative['demo-project-1']=sceneFixture.creative as unknown as State['creative'][string];
    saved.scenes=[...saved.scenes.filter(s=>s.id!=='demo-scene-1'),sceneFixture.scene as Scene];
    saved.assets=[...saved.assets.filter(a=>!['demo-asset-1','demo-asset-2'].includes(a.id)),...sceneFixture.assets as State['assets']];
    saved.gates['demo-project-1']={plan:true,visuals:false,compose:false,max:1};
  }
  return saved;
}catch{return sampleState();}};
state=load();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{/* private browsing storage can be unavailable */}};
export function resetPreviewData(){localStorage.removeItem(KEY);for(let i=localStorage.length-1;i>=0;i--){const key=localStorage.key(i);if(key?.startsWith('wanderer.'))localStorage.removeItem(key);}state=sampleState();location.reload();}
export function getPreviewBuildInfo(){return __WANDERHUB_BUILD_INFO__;}
export function isPreview(){return typeof __WANDERHUB_PREVIEW__!=='undefined'&&__WANDERHUB_PREVIEW__;}
export function previewUnavailableMessage(){return unavailable;}

function result(path:string,method:string,body:any):{status:number;value:any}{
  const parts=path.split('?')[0]!.split('/').filter(Boolean).map(decodeURIComponent);
  if(parts[0]==='state')return {status:200,value:state};
  // Built-in worlds are available for browsing in the static preview.
  if(parts[0]==='worlds'&&method==='GET'){
    if(parts.length===1)return {status:200,value:builtInWorlds.map(world=>({...world,builtIn:true}))};
    if(parts.length===3&&parts[2]==='designs'&&builtInWorlds.some(world=>world.id===parts[1]))
      return {status:200,value:{}};
  }
  if(parts[0]==='events')return {status:200,value:{ok:true}};
  if(parts[0]==='audio-production'&&parts.length===1)return {status:200,value:{profiles:{draft:0,approved:0,archived:0},globalAssets:0,globalJobs:0,resources:[{id:'zonos',name:'Zonos3-Mini',optional:true,state:'unknown',detail:'Runtime details are unavailable in this preview.'},{id:'whisper',name:'Whisper',optional:true,state:'unknown',detail:'Recognition is not connected in this preview.'}]}};
  if(parts[0]==='motion-effects'&&parts[1]==='sam2'&&parts.length===2&&method==='GET')return {status:200,value:catalogs.sam2};
  if(parts[0]==='audio-production'&&parts[1]==='limits'&&method==='GET')return {status:200,value:{audioMaxBytes:268435456,videoMaxBytes:1073741824,maxDurationSeconds:1800}};
  if(parts[0]==='audio-production'&&parts[1]==='host'&&method==='GET')return {status:200,value:{machine:null,platform:null,osVersion:null,architecture:null,cpuModel:null,totalMemoryBytes:null,availableMemoryBytes:null,gpu:null,acceleration:{},storagePath:null,availableDiskBytes:null,validation:'unvalidated'}};
  if(parts[0]==='audio-production'&&parts[1]==='engines'&&method==='GET')return {status:200,value:[{id:'zonos3',name:'Zonos3-Mini',state:'unsupported',configured:false,dir:null,detail:'Voice generation is unavailable in this web preview. Open local WanderHub to detect or configure an engine.',languages:{verified:[],untested:['en','tl']},licence:{code:'Review upstream license',weights:'Review model license'},verification:'No runtime validation in preview'}]};
  if(parts[0]==='audio-production'&&parts.length>1&&method==='GET'){
    if(parts[1]==='catalog')return {status:200,value:{operations:[],externalDiscovery:{catalog:{models:[]}}}};
    if(['clones','engines','library','profiles','narrations','samples','mixes','voices'].includes(parts[1]!))return {status:200,value:[]};
    return {status:200,value:[]};
  }
  if(parts[0]==='speech-recognition'&&method==='GET')return {status:200,value:{engine:{found:false,hint:'Recognition is unavailable in this static preview.'},activeModelId:null,models:catalogs.recognition,download:{state:'idle',done:0,total:0,detail:null}}};
  if(parts[0]==='discovery'&&parts[1]==='conversations'&&parts.length===2&&method==='GET')return {status:200,value:{conversations:[]}};
  if(parts[0]==='projects'&&parts[2]==='sequences'&&parts.length===3&&method==='GET'){
    if(parts[1]==='demo-project-1'&&state.projects.some(p=>p.id===parts[1]))return {status:200,value:sceneFixture.sheet};
    return {status:200,value:{sequences:[],references:[],referenceCandidates:[],shots:[],assets:[],summary:{unsupported:0,missing:0,estimatedSeconds:0,estimate:'No rendered media in this preview.',exceedsBudget:false},budget:null,captions:{enabled:false,styles:[],cues:[]},adjustments:{},audio:[],approvals:{visuals:false,compose:false,shots:[]},selectedFps:30}};
  }
  if(parts[0]==='projects'&&parts.length===1&&method==='POST'){
    const project:Project={id:id(),title:typeof body?.title==='string'&&body.title.trim()?body.title.trim():'Untitled demo project',title_custom:1,kind:body?.kind??'Original short story',format:body?.format??'16:9',premise:body?.premise??'',step:0,updated:now()};
    state.projects.unshift(project);state.creative[project.id]={config:body?.config??configDefault,draft:null,approved:null,version:0};save();return {status:201,value:{id:project.id,version:0}};
  }
  if(parts[0]==='projects'&&parts[1]){
    const project=state.projects.find(p=>p.id===parts[1]);
    if(!project)return {status:404,value:{error:'Demo project not found.'}};
    if(parts.length===2&&method==='GET')return {status:200,value:project};
    if(parts.length===2&&method==='POST'){
      if(body&&typeof body==='object')Object.assign(project,body,{updated:now()});save();return {status:200,value:project};
    }
    if(parts.length===2&&method==='DELETE'){state.projects=state.projects.filter(p=>p.id!==project.id);state.scenes=state.scenes.filter(s=>s.project_id!==project.id);delete state.creative[project.id];save();return {status:200,value:{id:project.id}};}
    if(parts[2]==='scenes'&&method==='POST'){
      const scene:Scene={id:id(),project_id:project.id,title:body?.title||`Scene ${state.scenes.filter(s=>s.project_id===project.id).length+1}`,asset_id:null,duration:body?.duration??10,trim_in:0,created:now()};state.scenes.push(scene);save();return {status:201,value:scene};
    }
  }
  if(parts[0]==='notices'&&parts[1]==='read'&&method==='POST'){state.notices=state.notices.map(n=>body?.id&&body.id!==n.id?n:{...n,seen:1});state.unread=0;save();return {status:200,value:{ok:true}};}
  if(parts[0]==='assets'&&parts[1]&&method==='GET')return {status:200,value:new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="100%" height="100%" fill="#25253a"/><text x="50%" y="50%" fill="#ddd" text-anchor="middle" font-family="sans-serif" font-size="22">Demo media</text></svg>`],{type:'image/svg+xml'})};
  if(parts[0]==='jobs'&&parts.length===1)return {status:200,value:state.jobs};
  return {status:503,value:{error:unavailable}};
}

const jsonResponse=(status:number,value:any)=>new Response(value instanceof Blob?value:JSON.stringify(value),{status,headers:value instanceof Blob?{'Content-Type':value.type}:{'Content-Type':'application/json; charset=utf-8'}});
export async function previewFetch(input:RequestInfo|URL,init?:RequestInit):Promise<Response>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input:input.url,location.href);
  if(url.origin!==location.origin)return jsonResponse(403,{error:'External network access is disabled in preview mode.'});
  if(url.pathname==='/api'||url.pathname.startsWith('/api/')){
    const path=url.pathname.replace(/^\/api\/?/,'')+url.search;let body:any;
    try{const raw=init?.body??(input instanceof Request?await input.clone().text():undefined);if(typeof raw==='string'&&raw)body=JSON.parse(raw);}catch{/* non-JSON requests are unavailable */}
    const {status,value}=result(path,(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase(),body);
    return jsonResponse(status,value);
  }
  return window.__wanderhubPreviewOriginalFetch!(input,init);
}

export function installPreviewNetworkGuard(){
  if(!isPreview()||window.__wanderhubPreviewGuardInstalled)return;
  window.__wanderhubPreviewGuardInstalled=true;window.__wanderhubPreviewOriginalFetch=window.fetch.bind(window);window.fetch=previewFetch;
  const open:any=XMLHttpRequest.prototype.open,send=XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open=function(method:string,url:string|URL,...rest:any[]){(this as any).__previewBlocked=new URL(String(url),location.href).pathname.startsWith('/api/')||new URL(String(url),location.href).origin!==location.origin;return open.call(this,method,url,...rest);};
  XMLHttpRequest.prototype.send=function(body?:Document|XMLHttpRequestBodyInit|null){if(!(this as any).__previewBlocked)return send.call(this,body);queueMicrotask(()=>{try{Object.defineProperty(this,'status',{value:503});Object.defineProperty(this,'responseText',{value:JSON.stringify({error:unavailable})});this.dispatchEvent(new Event('load'));this.dispatchEvent(new Event('loadend'));}catch{/* closed request */}});};
  class DemoEvents extends EventTarget {onmessage:((event:MessageEvent)=>void)|null=null;onerror:((event:Event)=>void)|null=null;readyState=1;static CONNECTING=0;static OPEN=1;static CLOSED=2;constructor(){super();queueMicrotask(()=>{const e=new MessageEvent('open');this.dispatchEvent(e);});}close(){this.readyState=2;} }
  (window as any).EventSource=DemoEvents;
}
