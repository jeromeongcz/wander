import {join} from 'node:path';
import {FacebookError,createGraph,hosts} from './graph.mjs';
import {blankStatus,createAccount} from './account.mjs';
import {createPosts} from './posts.mjs';
import {createSocials} from './socials.mjs';
import {openFacebookStore} from './store.mjs';

const id='([A-Za-z0-9_-]{1,80})';
const page=(title,text)=>`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>:root{color-scheme:light dark}body{font:17px/1.5 system-ui;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center}</style><main><h1>${title}</h1><p>${text}</p></main></html>`;

/** Everything about Facebook: sign-in, posting, statistics, comments, automatic replies and sharing. */
export function createFacebook({dir,store,origins,port,publish,jobs,notice,exporter,kits,facts,shotsOf,languageOf,timelineVersion,creative,remoteLocked,options={}}){
  const db=openFacebookStore(join(dir,'facebook.sqlite')),graph=createGraph({at:{...hosts,...options.hosts}});
  const account=createAccount({file:join(dir,'facebook.json'),graph,origins:[...origins],localOrigin:()=>'http://localhost:'+port(),publish});
  const posts=createPosts({db,graph,account,store,exporter,kits,facts,shotsOf,languageOf,timelineVersion,jobs,notice,publish,...options.posts});
  // The answers and the advice use the AI chosen for publishing, and only that one.
  const ai={route:()=>creative.routeOf('publish'),ask:(prompt,schema,{route,confirmLimit}={},signal)=>creative.askOnce('publish',prompt,schema,{route,confirmLimit:confirmLimit===true,signal})};
  const socials=createSocials({db,graph,account,posts,ai,jobs,notice,publish,...options.socials});
  async function disconnect(body){
    if(body?.confirm!==true)throw new FacebookError(400,'Confirm before disconnecting.');
    await posts.close();
    // What is still being read would be written back after it was deleted.
    await socials.halt();
    try{socials.leavePage();const r=await account.disconnect({forgetApp:body.forgetApp===true});if(body.deleteData===true)db.forget();return r;}finally{socials.resume();}
  }
  const routes=[
    ['POST','setup',(b)=>account.setup(b)],['POST','connect',b=>account.connect(b)],['POST','page',async b=>{const before=account.status().page?.id,r=await account.choosePage(String(b.id??''));if(before!==r.page.id)socials.leavePage();return r;}],['POST','disconnect',disconnect],
    ['GET','defaults',()=>posts.defaults(account.page().id)],['POST','defaults',b=>posts.saveDefaults(b)],
    ['GET','check/'+id,(_b,m,q)=>posts.check(m[1],q.get('kind')??undefined)],['POST','post',b=>posts.start(b)],['POST','posts/'+id+'/look',(_b,m)=>posts.lookAgain(m[1])],['POST','posts/'+id+'/not-posted',(_b,m)=>posts.notPosted(m[1])],
    ['GET','overview',()=>socials.overview()],['GET','videos/'+id+'/picture',(_b,m)=>socials.picture(m[1])],['POST','refresh',b=>socials.refresh(b)],['POST','explain',b=>socials.explain(b)],['POST','notes',b=>socials.saveNote(b)],
    ['GET','inbox',()=>socials.inbox()],['POST','inbox/look',()=>socials.look()],['POST','comments/'+id+'/(hide|show|delete|done)',(_b,m)=>socials.moderate(m[1],m[2])],['POST','comments/'+id+'/reply',(b,m)=>socials.reply(m[1],b)],['POST','comments/'+id+'/suggest',(b,m)=>socials.suggest(m[1],b)],
    ['POST','outbox',b=>socials.schedule(b)],['POST','outbox/'+id,(b,m)=>socials.outAction(m[1],b)],['POST','auto',b=>socials.saveAuto(b)],
    ['GET','share',()=>socials.shares()],['POST','share',b=>socials.share(b)],
  ].map(([method,path,run])=>({method,path:new RegExp('^/api/facebook/'+path+'$'),run}));
  const locked=req=>remoteLocked(req);
  return {
    /** Facebook’s return visit. It is answered before the remote sign-in, because the browser brings no cookie from another site. Only the one-time state counts. */
    async callback(req,res){
      const url=new URL(req.url,'http://127.0.0.1');if(req.method!=='GET'||url.pathname!=='/api/facebook/callback')return false;
      const r=await account.callback(url.searchParams);
      res.writeHead(r.ok?200:400,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"});
      res.end(page(r.ok?'Connected':'Not connected',r.text));return true;
    },
    /** Undefined when the address is not one of these. */
    async handle(req,url,body){
      const found=routes.map(r=>({...r,match:r.method===req.method&&r.path.exec(url.pathname)})).find(r=>r.match);if(!found)return undefined;
      if(locked(req))throw new FacebookError(403,'From another device this works only after a remote access token is set (WANDERER_REMOTE_TOKEN). Use WanderHub on its own computer, or set the token.');
      return found.run(req.method==='GET'?null:await body(),found.match,url.searchParams);
    },
    /** Another device that is refused here learns nothing about the account or the posts either. */
    status:req=>req&&locked(req)?{...blankStatus,posts:[],defaults:null,notes:[]}:{...account.status(),posts:posts.list(),defaults:account.status().page?posts.defaults(account.status().page.id):null,notes:socials.notes()},
    cancel:job=>posts.cancel(job)||socials.cancel(job),usesProject:posts.usesProject,recover(){posts.recover();socials.recover();socials.begin();},tick:socials.tick,
    async close(){await posts.close();await socials.close();db.close();},
  };
}
