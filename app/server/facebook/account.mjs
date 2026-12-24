// The Facebook app details, the sign-in and the chosen Page. Kept in facebook.json, beside the OpenRouter key: never in the database, a backup or an answer to the browser.
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {rename,rm,writeFile} from 'node:fs/promises';
import {FacebookError} from './graph.mjs';

const fail=(status,message)=>new FacebookError(status,message);
const base=['pages_show_list','pages_read_engagement','pages_manage_posts'];
export const socialScopes=['read_insights','pages_read_user_content','pages_manage_engagement'];
const STATE_MS=10*60_000;
/** What the browser is told when it may know nothing. */
export const blankStatus={configured:false,appId:'',configId:'',returnTo:'',returns:[],connected:false,expired:false,expires:null,page:null,pages:[],socials:false,missing:[],problem:null};

export function createAccount({file,graph,origins,localOrigin,publish,now=Date.now}){
  let data={};try{data=JSON.parse(readFileSync(file,'utf8'));}catch{/* Not set up yet. */}
  const waiting=new Map();let writing=Promise.resolve();
  function save(next){
    const task=writing.then(async()=>{
      const staged=file+'.'+randomUUID()+'.part';
      try{await writeFile(staged,JSON.stringify(next),{mode:0o600,flag:'wx'});await rename(staged,file);}catch(e){await rm(staged,{force:true}).catch(()=>{});throw e;}
      data=next;publish();
    });
    writing=task.catch(()=>{});return task;
  }
  const returns=()=>[...origins,localOrigin()].map(o=>o+'/api/facebook/callback');
  const returnTo=()=>returns().includes(data.returnTo)?data.returnTo:returns()[0];
  const chosen=()=>data.pages?.find(p=>p.id===data.pageId)??null;
  /** Everything the browser may know. */
  const status=()=>({configured:!!(data.appId&&data.appSecret),appId:data.appId??'',configId:data.configId??'',returnTo:returnTo(),returns:returns(),connected:!!data.userToken,expired:!!data.expired,expires:data.expires??null,
    page:chosen()?{id:chosen().id,name:chosen().name}:null,pages:(data.pages??[]).map(({id,name,category,canPost})=>({id,name,category,canPost})),
    socials:socialScopes.every(s=>data.granted?.includes(s)),missing:base.filter(s=>data.userToken&&data.granted&&!data.granted.includes(s)),problem:data.problem??null});
  async function setup(body){
    const appId=String(body?.appId??'').trim(),secret=String(body?.appSecret??'').trim(),configId=String(body?.configId??'').trim();
    if(!/^\d{5,25}$/.test(appId))throw fail(400,'The App ID is a number. Copy it from your app’s page on developers.facebook.com.');
    if(secret&&!/^[a-f0-9]{20,64}$/i.test(secret))throw fail(400,'That does not look like an App Secret. Copy it again from Basic settings.');
    if(!secret&&!(data.appSecret&&data.appId===appId))throw fail(400,'Enter the App Secret too.');
    if(configId&&!/^\d{5,25}$/.test(configId))throw fail(400,'The Configuration ID is a number. Copy it from Facebook Login for Business, Configurations.');
    const picked=body.returnTo===undefined?returnTo():body.returnTo;if(!returns().includes(picked))throw fail(400,'Choose a return address from the list.');
    // Another app cannot use the old sign-in.
    await save({...(data.appId===appId?data:{}),appId,appSecret:secret||data.appSecret,configId,returnTo:picked});return status();
  }
  function connect({socials=false}={}){
    if(!data.appId||!data.appSecret)throw fail(409,'Add your Facebook app details first.');
    for(const [key,x] of waiting)if(x.until<now())waiting.delete(key);
    const state=randomBytes(24).toString('base64url'),redirect=returnTo();
    waiting.set(state,{until:now()+STATE_MS,redirect});
    const wanted=[...new Set([...base,...(socials||socialScopes.some(s=>data.granted?.includes(s))?socialScopes:[])])],url=new URL(graph.at.dialog+'/'+graph.version+'/dialog/oauth');
    for(const [k,v] of Object.entries({client_id:data.appId,redirect_uri:redirect,state,response_type:'code',
      // Facebook Login for Business keeps the permissions in a configuration. The older login gets them as a list, and asks again for one that was declined.
      ...(data.configId?{config_id:data.configId}:{scope:wanted.join(','),auth_type:'rerequest'})}))url.searchParams.set(k,v);
    return {url:url.href};
  }
  async function readPages(token){
    const pages=[];let after;
    do{
      const r=await graph.call('me/accounts',{token,params:{fields:'id,name,category,access_token,tasks',limit:100,after}});
      for(const p of r.data??[])if(p.id&&p.access_token)pages.push({id:String(p.id),name:String(p.name??'Page').slice(0,120),category:String(p.category??'').slice(0,80),token:p.access_token,canPost:(p.tasks??[]).includes('CREATE_CONTENT')});
      after=r.paging?.next?r.paging.cursors?.after:null;
    }while(after&&pages.length<500);
    return pages;
  }
  /** Facebook sends the browser back here. Trusted only through the one-time state; says nothing private. */
  async function callback(query){
    const state=waiting.get(query.get('state')??'');waiting.delete(query.get('state')??'');
    if(!state||state.until<now())return {ok:false,text:'This sign-in link is no longer valid. Go back to WanderHub and choose Connect Facebook again.'};
    if(!query.get('code')){await save({...data,problem:'Facebook sign-in was cancelled.'});return {ok:false,text:'Facebook sign-in was cancelled. Nothing was connected.'};}
    try{
      const app={client_id:data.appId,client_secret:data.appSecret};
      const short=await graph.call('oauth/access_token',{form:{...app,redirect_uri:state.redirect,code:query.get('code')}});
      const long=await graph.call('oauth/access_token',{form:{...app,grant_type:'fb_exchange_token',fb_exchange_token:short.access_token}}),token=long.access_token;
      if(!token)throw fail(502,'Facebook did not finish the sign-in.');
      const allowed=((await graph.call('me/permissions',{token})).data??[]).filter(x=>x.status==='granted').map(x=>x.permission),pages=await readPages(token);
      // A Page is only kept when it was chosen before; otherwise the person picks one.
      await save({...data,userToken:token,expires:long.expires_in?now()+long.expires_in*1000:null,granted:allowed,pages,pageId:pages.some(p=>p.id===data.pageId&&p.canPost)?data.pageId:null,expired:false,
        problem:pages.length?null:'Facebook gave no Pages. Sign in with the account that manages your Page, and allow the Page in Facebook’s window.'});
      return {ok:true,text:'Facebook is connected. You can close this window and go back to WanderHub.'};
    }catch(e){
      await save({...data,problem:e instanceof FacebookError?e.message:'Facebook did not finish the sign-in.'});
      return {ok:false,text:'The sign-in did not finish. WanderHub shows the reason.'};
    }
  }
  async function choosePage(id){
    const page=data.pages?.find(p=>p.id===id);if(!page)throw fail(404,'That Page is not in the list. Reconnect to refresh it.');
    if(!page.canPost)throw fail(409,'Your role on that Page does not let you post there.');
    await save({...data,pageId:id,problem:null});return status();
  }
  async function disconnect({forgetApp=false}={}){
    waiting.clear();
    if(forgetApp){await writing;await rm(file,{force:true});data={};publish();}else await save({appId:data.appId,appSecret:data.appSecret,configId:data.configId,returnTo:data.returnTo});
    return status();
  }
  /** The signed-in Page with its token, for server use only. */
  const page=(id=data.pageId)=>{const p=data.pages?.find(x=>x.id===id);if(!data.userToken||!p)throw fail(409,data.userToken?'Choose a Page first.':'Connect Facebook first.');if(data.expired)throw new FacebookError(401,'Facebook asks you to sign in again. Choose Reconnect.','login');return p;};
  /** Remembers that Facebook ended the sign-in, so everything stops asking. */
  async function watch(work){try{return await work();}catch(e){if(e.kind==='login'&&!data.expired)await save({...data,expired:true});throw e;}}
  return {status,setup,connect,callback,choosePage,disconnect,page,watch,appId:()=>data.appId,userToken:()=>data.userToken,granted:scope=>!!data.granted?.includes(scope)};
}
