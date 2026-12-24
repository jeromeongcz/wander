// A stand-in for Facebook on this computer. It keeps what it was sent, and can refuse, vanish or lose an answer on request.
import {createServer} from 'node:http';

export async function fakeFacebook(t,{pages=[{id:'100',name:'Lola Stories',tasks:['CREATE_CONTENT','MODERATE']},{id:'200',name:'Second Page',tasks:['CREATE_CONTENT']},{id:'300',name:'Only a helper',tasks:['ANALYZE']}],declined=[]}={}){
  const state={calls:[],videos:[],comments:[],feed:[],uploads:{},metrics:{},fail:{},reelStatus:'ready',insights:{},pageInsights:{page_media_view:900,page_total_media_view_unique:700}};let next=1000,said=0,address='';
  const id=()=>String(++next),send=(res,status,body)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(body));},refuse=(res,code,message,status=400)=>send(res,status,{error:{code,message}});
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://x'),path=url.pathname.replace(/^\/v27\.0\//,'').replace(/^\//,''),token=(req.headers.authorization??'').replace(/^\S+ /,'');
    const chunks=[];
    const cut=state.fail.cutUpload;let got=0;
    try{for await(const c of req){got+=c.length;chunks.push(c);if(cut&&/^(upload:|rupload)/.test(path)&&got>=cut){state.fail.cutUpload=0;state.uploads[path]=Buffer.concat([state.uploads[path]??Buffer.alloc(0),...chunks]).subarray(0,cut);res.destroy();return;}}}catch{return;}
    const raw=Buffer.concat(chunks),type=req.headers['content-type']??'';let form={};
    if(type.startsWith('application/x-www-form'))form=Object.fromEntries(new URLSearchParams(raw.toString()));
    else if(type.startsWith('multipart/'))for(const [k,v] of await new Response(raw,{headers:{'content-type':type}}).formData())form[k]=typeof v==='string'?v:{name:v.name,size:v.size,type:v.type};
    state.calls.push({method:req.method,path,form,token,query:Object.fromEntries(url.searchParams)});
    // A test may look at a request, or keep it waiting, before it is answered.
    await state.before?.(req.method+' '+path);
    const broken=Object.keys(state.fail).find(k=>k.includes(' ')&&k===req.method+' '+path);
    if(broken){const f=state.fail[broken];if(f.once)delete state.fail[broken];if(f.lose){f.lose(form);res.destroy();return;}return refuse(res,f.code,f.message??'No');}
    // The person signs in and allows everything.
    if(path==='dialog/oauth'){res.writeHead(302,{location:url.searchParams.get('redirect_uri')+'?code=good&state='+url.searchParams.get('state')});return res.end();}
    if(path==='oauth/access_token')return form.client_secret!=='a'.repeat(32)?refuse(res,1,'Bad secret'):send(res,200,form.grant_type?{access_token:'LONG-TOKEN',expires_in:5184000}:form.code==='good'?{access_token:'SHORT-TOKEN'}:{error:{code:100,message:'Bad code'}});
    if(path==='me/permissions')return send(res,200,{data:['pages_show_list','pages_read_engagement','pages_manage_posts','read_insights','pages_read_user_content','pages_manage_engagement'].map(permission=>({permission,status:declined.includes(permission)?'declined':'granted'}))});
    if(path==='me/accounts')return send(res,200,{data:pages.map(p=>({...p,category:'Creator',access_token:'PAGE-TOKEN-'+p.id}))});
    if(path==='999999/uploads'){const u='upload:'+id();state.uploads[u]=Buffer.alloc(0);return send(res,200,{id:u});}
    if(path.startsWith('upload:')){if(req.method==='GET')return send(res,200,{id:path,file_offset:state.uploads[path].length});
      if(Number(req.headers.file_offset)!==state.uploads[path].length)return refuse(res,100,'Wrong offset');state.uploads[path]=Buffer.concat([state.uploads[path],raw]);return send(res,200,{h:'HANDLE-'+path.slice(7)});}
    if(path.startsWith('rupload/')){state.uploads[path]=Buffer.concat([state.uploads[path]??Buffer.alloc(0),raw]);return send(res,200,{success:true});}
    if(path.startsWith('pic-')){res.writeHead(200,{'content-type':'image/png'});return res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==','base64'));}
    const [node,edge]=path.split('/'),page=pages.find(p=>p.id===node),at=new Date(state.now?.()??Date.now()).toISOString();
    if(page&&edge==='videos'&&req.method==='POST'){const v={id:id(),title:form.title,description:form.description,published:form.published==='true',created_time:at,length:8,form,page:node};state.videos.push(v);return send(res,200,{id:v.id});}
    if(page&&edge==='videos')return send(res,200,{data:state.videos.filter(v=>v.page===node&&v.published).map(({form:_f,page:_p,...v})=>({...v,permalink_url:'/videos/'+v.id+'/',picture:address+'/pic-'+v.id+'.png',comments:{summary:{total_count:state.comments.filter(c=>c.video===v.id).length}},likes:{summary:{total_count:v.likes??3}}}))});
    if(page&&edge==='video_reels'){if(form.upload_phase==='start'){const v={id:id(),page:node,published:false,length:8};state.videos.push(v);return send(res,200,{video_id:v.id,upload_url:address+'/rupload/'+v.id});}
      const v=state.videos.find(x=>x.id===form.video_id);Object.assign(v,{title:form.title,description:form.description,published:form.video_state==='PUBLISHED',created_time:at,form,reel:true});return send(res,200,{success:true});}
    if(page&&edge==='insights'){const names=url.searchParams.get('metric').split(',');if(names.some(n=>!(n in state.pageInsights)))return refuse(res,100,'Unknown metric');return send(res,200,{data:names.map(name=>({name,values:[{value:state.pageInsights[name]}]}))});}
    if(page&&edge==='feed'){if(req.method==='GET')return send(res,200,{data:state.feed.filter(f=>f.page===node)});const f={id:id(),page:node,message:form.message,link:form.link,created_time:at};state.feed.push(f);return send(res,200,{id:f.id});}
    if(page&&!edge)return send(res,200,{id:node,followers_count:321,fan_count:300});
    const video=state.videos.find(v=>v.id===node),comment=state.comments.find(c=>c.id===node);
    if((video||comment)&&edge==='comments'){
      if(req.method==='POST'){const c={id:id(),video:video?.id??comment.video,parent:comment?{id:comment.id}:undefined,message:form.message,from:{id:(video??state.videos.find(v=>v.id===comment.video)).page,name:'Lola Stories'},created_time:at};state.comments.push(c);return send(res,200,{id:c.id});}
      return send(res,200,{data:state.comments.filter(c=>video?c.video===node:c.parent?.id===node).map(({video:_v,...c})=>c)[url.searchParams.get('order')==='reverse_chronological'?'reverse':'slice']()});
    }
    if(video&&edge==='captions'){video.captions=form.captions_file;return state.fail.captions?refuse(res,100,'Bad subtitles'):send(res,200,{success:true});}
    if(video&&edge==='video_insights'){const names=url.searchParams.get('metric').split(','),known=state.insights[node]??{};if(names.some(n=>!(n in known)))return refuse(res,100,'Unknown metric');return send(res,200,{data:names.map(name=>({name,values:[{value:known[name]}]}))});}
    if(video)return send(res,200,{id:node,published:video.published,permalink_url:'/videos/'+node+'/',status:{video_status:state.reelStatus,uploading_phase:{bytes_transferred:state.uploads['rupload/'+node]?.length??0}}});
    if(comment&&req.method==='DELETE'){state.comments.splice(state.comments.indexOf(comment),1);return send(res,200,{success:true});}
    if(comment){comment.is_hidden=form.is_hidden==='true';return send(res,200,{success:true});}
    return refuse(res,803,'Not found',404);
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));t.after(()=>new Promise(done=>{server.closeAllConnections();server.close(done);}));
  address='http://127.0.0.1:'+server.address().port;
  return {...state,state,address,hosts:{dialog:address,graph:address,video:address},
    /** A comment by a stranger. */
    say:(video,message,person='900',more={})=>{const c={id:id(),video,message,from:person?{id:person,name:'Ana Reyes'}:undefined,created_time:new Date((state.now?.()??Date.now())+said++).toISOString(),...more};state.comments.push(c);return c;},
    writes:path=>state.calls.filter(c=>c.method==='POST'&&(!path||c.path.endsWith(path)))};
}
