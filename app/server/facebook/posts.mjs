// Posts a finished video or Reel to the chosen Page. The row is written before Facebook is asked to publish, and nothing is ever sent again by itself.
import {createHash,randomUUID} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {FacebookError,plain} from './graph.mjs';
import {isTestSize} from '../../shared/export.ts';
import {FOOTER_MAX,facebookPost,limits,parseTags,tones} from '../../shared/publish.ts';

const fail=(status,message)=>new FacebookError(status,message);
const wait=(ms,signal)=>new Promise((done,no)=>{const t=setTimeout(done,ms);signal?.addEventListener('abort',()=>{clearTimeout(t);no(signal.reason);},{once:true});});
const locales={English:'en_US',Filipino:'tl_PH',Taglish:'tl_PH',Cebuano:'cx_PH'};
const SUBTITLES_MAX=200*1024;

/** Meta's documented shape of a Reel. */
export function reelProblem(result,fps){
  if(!result)return 'There is no finished video.';
  if(Math.abs(result.width/result.height-9/16)>.01)return 'Only a tall 9:16 video can be a Reel.';
  if(result.width<540||result.height<960)return 'The video is too small for a Reel.';
  if(result.seconds<3||result.seconds>90)return 'A Reel is 3 to 90 seconds long.';
  if(fps<24||fps>60)return 'A Reel needs 24 to 60 pictures a second.';
  return null;
}

export function createPosts({db,graph,account,store,exporter,kits,facts,shotsOf,languageOf,timelineVersion,jobs,notice,publish,now=Date.now,pause={poll:10_000,processing:15*60_000,retry:2_000}}){
  const active=new Map(),parse=v=>{try{return JSON.parse(v);}catch{return {};}};
  const view=row=>row&&({id:row.id,projectId:row.project_id,title:row.title,exportId:row.export_id,pageId:row.page_id,pageName:row.page_name,kind:row.kind,draft:!!row.draft,state:row.state,detail:row.detail,link:row.link,text:row.text,created:row.created,posted:row.posted,jobId:row.job_id});
  const list=()=>db.all('SELECT * FROM posts ORDER BY created DESC LIMIT 200').map(view),row=id=>db.get('SELECT * FROM posts WHERE id=?',id);
  const set=(id,values)=>{const keys=Object.keys(values);db.run(`UPDATE posts SET ${keys.map(k=>k+'=?').join(',')},updated=? WHERE id=?`,...Object.values(values),now(),id);publish();};
  const defaults=pageId=>({footer:'',hashtags:[],tone:null,...db.setting('page:'+pageId,{})});
  function saveDefaults(body){
    const page=account.page(),footer=String(body?.footer??'').trim();
    if(footer.length>FOOTER_MAX||/\x00/.test(footer))throw fail(400,`Use at most ${FOOTER_MAX} characters for the footer.`);
    if(body.tone&&!Object.hasOwn(tones,body.tone))throw fail(400,'Choose a tone from the list.');
    db.set('page:'+page.id,{footer,hashtags:parseTags(String(body.hashtags??'')).slice(0,10),tone:body.tone||null});publish();return defaults(page.id);
  }
  /** Everything that would be sent, what stops it and what to know first. The same facts are checked again when it is sent. */
  async function check(projectId,wanted){
    const project=store.get('SELECT id,title,format FROM projects WHERE id=?',projectId);if(!project)throw fail(404,'Project not found.');
    const page=account.page(),kit=kits.list()[projectId],usual=defaults(page.id),stops=[],warns=[];
    const whole=exporter.stats().items.filter(e=>e.project_id===projectId&&e.state==='completed'&&e.result&&!e.options.sceneId),video=whole.find(e=>!isTestSize(e.options))??whole[0];
    const fresh=video&&!video.sequenceStale&&(video.result.timelineVersion??0)===timelineVersion(projectId);
    if(!video)stops.push('Render the video first.');else if(!fresh)stops.push('You made changes after the last render. Render again first.');
    if(video&&isTestSize(video.options))stops.push('This is a small test video. Render it in 720p or 1080p first.');
    const notReel=reelProblem(video?.result,video?.options.fps),kind=wanted==='video'||notReel?'video':'reel';
    if(wanted==='reel'&&notReel)stops.push(notReel);
    const title=kit?.platforms.facebook.title.trim()||kit?.title.trim()||'';
    if(!kit?.platforms.facebook.text.trim())stops.push('Write a description on the Facebook tab.');
    if(!title)stops.push('Add a title.');
    if(!kit?.aiMade)stops.push('Answer whether this video was made with AI.');
    const heard=facts(projectId);
    const text=kit?facebookPost(kit,{footer:usual.footer,extraTags:usual.hashtags,soundCredits:heard.credits,aiNote:kind==='video'&&kit.aiMade==='yes'}):'';
    if(text.length>limits.facebook)stops.push(`The text is ${text.length} characters with the footer and credits. The most is ${limits.facebook}.`);
    let thumbnail=null;if(kit?.thumbnail?.drawn)try{thumbnail=kits.pictureFile(projectId);}catch{warns.push('The thumbnail was not found. Use it again, or Facebook picks a picture.');}
    if(kind==='reel'&&thumbnail)warns.push('WanderHub cannot set the cover of a Reel. Choose it on Facebook after posting.');
    else if(!thumbnail)warns.push('No thumbnail was chosen, so Facebook picks a picture.');
    if(heard.noncommercial.length)warns.push('These voices are listed as not for commercial use: '+heard.noncommercial.join(', ')+'. A Page that earns money may not be allowed to use them.');
    if(video){
      if(!video.result.audio)warns.push('This video has no sound.');
      if(video.options.captions==='off')warns.push('Captions are off. Many people watch without sound.');
      if(video.options.resolution==='720p'||video.options.quality==='draft')warns.push('This is a small or draft-quality render.');
    }
    if(kind==='video'&&kit?.aiMade==='yes')warns.push('“Made with AI” is added to the text. You may also need to turn on the AI label on Facebook.');
    const before=video&&db.get("SELECT * FROM posts WHERE export_id=? AND page_id=? AND state NOT IN ('failed','cancelled') ORDER BY created DESC",video.id,page.id);
    const subtitles=!!(video?.result.srt&&video.options.captions!=='embedded'&&kind==='video');
    const plan={projectId,exportId:video?.id??null,page:{id:page.id,name:page.name},kind,title,text,aiMade:kit?.aiMade==='yes',thumbnail:kind==='video'&&!!thumbnail,subtitles,seconds:video?.result.seconds??0,stamp:kit?.thumbnail?.stamp??0};
    return {...plan,stops,warns,notReel,before:before?view(before):null,basis:createHash('sha256').update(JSON.stringify(plan)).digest('hex'),
      // Not for the browser.
      server:{page,file:video&&exporter.file(video.id,'mp4'),srt:subtitles?exporter.file(video.id,'srt'):null,thumbnail:plan.thumbnail?thumbnail:null,hook:kit?.thumbnail?.drawn?kit.thumbnail.choice.text:null}};
  }
  const shown=({server:_s,...rest})=>rest;
  async function start(body){
    const plan=await check(body?.projectId,body?.kind);
    if(plan.stops.length)throw fail(409,plan.stops[0]);
    if(body.confirm!==true||body.basis!==plan.basis)throw fail(409,'Something changed since the final check. Look at it again before posting.');
    if(plan.before&&body.again!==true)throw fail(409,'This video was already sent to this Page. Confirm to send it again.');
    if(active.size)throw fail(409,'Another video is being sent to Facebook. Wait for it to finish.');
    const id=randomUUID(),draft=body.draft!==false,at=now(),job=jobs.startJob('Post to Facebook','Starting the upload',100);
    // Which scene plays when, to say later where viewers left.
    const known={seconds:plan.seconds,hook:plan.server.hook,scenes:shotsOf(plan.projectId,plan.exportId)};
    db.run('INSERT INTO posts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,plan.projectId,plan.title,plan.exportId,plan.page.id,plan.page.name,plan.kind,draft?1:0,'uploading',null,null,null,plan.text,JSON.stringify(known),job,at,at,null);
    const controller=new AbortController(),task={controller,sending:false,promise:null};active.set(id,task);publish();
    task.promise=send(id,plan,draft,job,task).finally(()=>{active.delete(id);publish();});
    return view(row(id));
  }
  /** Sends the file, continuing where Facebook says it stopped. */
  async function upload(address,{file,size,token,offsetHeader,headers,position,signal,report}){
    let offset=0;
    for(let attempt=0;;attempt++)try{
      if(attempt){await wait(pause.retry*attempt,signal);offset=Math.min(size,Math.max(0,await position()));}
      return await graph.sendFile(address,{file,size,offset,token,offsetHeader,headers,signal,onProgress:report});
    }catch(e){if(signal.aborted||attempt===3||!['lost','offline'].includes(e.kind))throw e;}
  }
  async function send(id,plan,draft,job,task){
    const {signal}=task.controller,{page,file,srt,thumbnail}=plan.server;
    const stage=text=>jobs.stageJob(job,text,null,null);let percent=0;
    const report=size=>sent=>{const p=Math.floor(sent/size*90);if(p>percent){percent=p;jobs.moveJob(job,p);publish();}};
    try{
      const {size}=await stat(file);stage('Uploading the video');let videoId,answer;
      if(plan.kind==='video'){
        const session=await account.watch(()=>graph.call(account.appId()+'/uploads',{token:account.userToken(),signal,form:{file_name:'wanderhub.mp4',file_length:size,file_type:'video/mp4'}}));
        const path=String(session.id??'');if(!path.startsWith('upload:'))throw fail(502,'Facebook did not open an upload.');
        const position=async()=>Number((await graph.call(path,{token:account.userToken(),signal})).file_offset)||0;
        const done=await upload(graph.at.graph+'/'+graph.version+'/'+path,{file,size,token:account.userToken(),offsetHeader:'file_offset',position,signal,report:report(size)});
        if(!done.h)throw fail(502,'Facebook did not confirm the upload. Nothing was posted.');
        const form=new FormData();for(const [k,v] of Object.entries({title:plan.title,description:plan.text,fbuploader_video_file_chunk:done.h,...(draft?{published:'false',unpublished_content_type:'DRAFT'}:{published:'true'})}))form.set(k,v);
        if(thumbnail)form.set('thumb',new Blob([await readFile(thumbnail)],{type:'image/png'}),'thumbnail.png');
        signal.throwIfAborted();
        task.sending=true;set(id,{state:'sending'});stage(draft?'Saving the draft on Facebook':'Publishing on Facebook');
        answer=await account.watch(()=>graph.call(page.id+'/videos',{token:page.token,host:'video',form,timeout:5*60_000}));videoId=answer.id;
      }else{
        const opened=await account.watch(()=>graph.call(page.id+'/video_reels',{token:page.token,signal,form:{upload_phase:'start'}}));videoId=opened.video_id;
        if(!videoId||!opened.upload_url)throw fail(502,'Facebook did not open an upload.');
        const position=async()=>Number((await graph.call(videoId,{token:page.token,signal,params:{fields:'status'}})).status?.uploading_phase?.bytes_transferred)||0;
        await upload(opened.upload_url,{file,size,token:page.token,offsetHeader:'offset',headers:{file_size:String(size)},position,signal,report:report(size)});
        signal.throwIfAborted();
        // The video is already known, so a lost answer can be looked up.
        task.sending=true;set(id,{state:'sending',video_id:String(videoId)});stage(draft?'Saving the draft on Facebook':'Publishing on Facebook');
        answer=await account.watch(()=>graph.call(page.id+'/video_reels',{token:page.token,timeout:5*60_000,form:{upload_phase:'finish',video_id:videoId,video_state:draft?'DRAFT':'PUBLISHED',title:plan.title,description:plan.text,is_ai_generated:plan.aiMade}}));
        if(answer.success===false)throw fail(502,'Facebook did not accept the Reel.');
      }
      if(!videoId)throw new FacebookError(502,'Facebook did not name the video.','lost');
      set(id,{state:'processing',video_id:String(videoId),posted:now()});jobs.moveJob(job,95);
      let note='';
      if(srt)try{
        const words=await readFile(srt);if(words.length>SUBTITLES_MAX)throw fail(413,'The subtitles are too large.');
        const locale=locales[languageOf(plan.projectId)]??'en_US',form=new FormData();
        form.set('captions_file',new Blob([words],{type:'application/x-subrip'}),'subtitles.'+locale+'.srt');await graph.call(videoId+'/captions',{token:page.token,form});
      }catch(e){note=' The subtitles could not be added: '+(e instanceof FacebookError?e.message:'unknown reason.');}
      task.sent=true;stage('Facebook is processing the video');
      await follow(id,note,signal,job);
    }catch(e){
      // Facebook has the video. Only its word that processing failed is a failure now, not a refused question.
      if(row(id).state==='processing'&&e.kind!=='unprocessed'){
        const detail='The video is on Facebook, which had not finished it yet. Choose Check again.';set(id,{detail});jobs.endJob(job,'completed','Sent; not confirmed yet',detail,100);return;
      }
      const cancelled=signal.aborted&&!task.sending,known=e instanceof FacebookError,unsure=task.sending&&(!known||['lost','offline'].includes(e.kind));
      const reason=cancelled?'Cancelled. Nothing was posted.':unsure?'WanderHub did not hear back, so it does not know whether this was posted. Look on Facebook before sending it again.':(known?e.message:'The video could not be sent.')+(row(id).posted?'':' Nothing was posted.');
      if(!known&&!cancelled)console.error('[WanderHub] Facebook post',e.code??e.name);
      set(id,{state:cancelled?'cancelled':unsure?'check':'failed',detail:reason});
      jobs.endJob(job,cancelled?'cancelled':'failed',cancelled?'Cancelled':unsure?'Check Facebook':'Not posted',reason);notice(job,unsure?'Check Facebook':cancelled?'Post cancelled':'Not posted',reason);
    }
  }
  /** Asks until Facebook has finished the video, for a limited time. */
  async function follow(id,note='',signal,job=null){
    const post=row(id),page=account.page(post.page_id),until=now()+pause.processing;
    for(;;){
      let v=null;try{v=await account.watch(()=>graph.call(post.video_id,{token:page.token,signal,params:{fields:'status,permalink_url,published'}}));}catch(e){if(!['lost','offline'].includes(e.kind))throw e;}
      const phase=v?.status?.video_status;
      if(phase==='error'||phase==='expired'){
        const why=v.status?.processing_phase?.errors?.[0]?.message??v.status?.processing_phase?.error?.message;
        throw new FacebookError(502,'Facebook could not process the video.'+(why?' It says: '+plain(why):''),'unprocessed');
      }
      const link=address(v?.permalink_url);
      if(phase==='ready'){
        const state=post.draft&&!v.published?'draft':'posted',detail=(state==='draft'?'The draft is on your Page. Publish it from Facebook.':'The video is on your Page.')+note;
        set(id,{state,detail,...(link?{link}:{})});if(job){jobs.endJob(job,'completed',state==='draft'?'Draft saved':'Posted',detail,100);notice(job,state==='draft'?'Draft saved on Facebook':'Posted to Facebook',detail);}
        return;
      }
      if(link&&!post.link)set(id,{link});
      if(now()>until){
        const detail='Facebook is still working on the video. Choose Check again in a while.'+note;
        set(id,{detail});if(job)jobs.endJob(job,'completed','Sent; Facebook is still processing',detail,100);return;
      }
      await wait(pause.poll,signal);
    }
  }
  const address=link=>typeof link==='string'&&link?new URL(link,'https://www.facebook.com').href.startsWith('https://www.facebook.com/')?new URL(link,'https://www.facebook.com').href:null:null;
  /** Looks on the Page for a post whose answer was lost, or for one that was still processing. */
  async function lookAgain(id){
    const post=row(id);if(!post)throw fail(404,'Post not found.');if(active.has(id))throw fail(409,'This post is still being sent.');
    if(!['check','processing','draft'].includes(post.state))return view(post);
    const page=account.page(post.page_id);
    if(!post.video_id||post.state==='check'){
      const {data=[]}=await account.watch(()=>graph.call(page.id+'/videos',{token:page.token,params:{fields:'id,title,description,created_time,published,length',limit:25}}));
      const normalize=value=>String(value??'').replace(/\r\n/g,'\n').trim();
      const seconds=parse(post.facts).seconds;
      const candidates=data.filter(v=>{
        if(post.video_id)return v.id===post.video_id;
        const created=Date.parse(v.created_time),length=Number(v.length);
        return v.title===post.title&&normalize(v.description)===normalize(post.text)&&
          created>=post.created-60_000&&created<=post.created+30*60_000&&
          (!seconds||!length||Math.abs(length-seconds)<=1)&&
          !db.get('SELECT 1 FROM posts WHERE video_id=?',String(v.id));
      });
      if(candidates.length!==1){
        set(id,{detail:candidates.length?'Several Page videos match this post. Check Facebook before sending it again.':'A matching video was not found. Check Facebook, including drafts, before choosing “It was not posted”.'});
        return view(row(id));
      }
      const [found]=candidates;
      set(id,{state:'processing',video_id:String(found.id),posted:Date.parse(found.created_time)||now(),detail:null});
    }
    const v=await account.watch(()=>graph.call(row(id).video_id,{token:page.token,params:{fields:'status,permalink_url,published'}})),phase=v.status?.video_status,link=address(v.permalink_url);
    if(phase==='ready'){const draft=post.draft&&!v.published;set(id,{state:draft?'draft':'posted',detail:draft?'The draft is on your Page. Publish it from Facebook.':'The video is on your Page.',...(link?{link}:{}),...(post.state==='draft'&&!draft?{posted:now()}:{})});}
    else if(phase==='error'||phase==='expired')set(id,{state:'failed',detail:'Facebook could not process the video.'});
    else set(id,{detail:'Facebook is still working on the video.',...(link?{link}:{})});
    return view(row(id));
  }
  function notPosted(id){const post=row(id);if(post?.state!=='check')throw fail(409,'Only a post that needs checking can be marked.');set(id,{state:'failed',detail:'You checked Facebook: it was not posted.'});return view(row(id));}
  function cancel(job){
    const entry=[...active].find(([id])=>row(id)?.job_id===job);if(!entry)return false;
    if(entry[1].sending)throw fail(409,'Facebook already has the video, so this can no longer be cancelled.');
    entry[1].controller.abort();return true;
  }
  /** Nothing from an earlier run is still being sent. */
  function recover(){
    db.run("UPDATE posts SET state='failed',detail='WanderHub was closed during the upload. Nothing was posted.' WHERE state='uploading'");
    db.run("UPDATE posts SET state='check',detail='WanderHub was closed while Facebook was answering. Look on Facebook before sending it again.' WHERE state='sending'");
    db.run("UPDATE posts SET detail='WanderHub was closed while Facebook was processing. Choose Check again.' WHERE state='processing'");
  }
  /** Asks once more about videos whose processing outlasted the wait, so what was planned for after posting can go out. */
  async function lookLater(pageId){
    for(const p of db.all("SELECT id FROM posts WHERE state='processing' AND page_id=? AND created>?",pageId,now()-7*86_400_000))if(!active.has(p.id))await lookAgain(p.id).catch(e=>{if(e.kind!=='rejected')throw e;});
  }
  /** Is a video of this project on its way? Its files are needed until Facebook has everything. */
  const usesProject=project=>[...active].some(([id,t])=>!t.sent&&row(id)?.project_id===project);
  return {lookLater,usesProject,list,check:async(id,kind)=>shown(await check(id,kind)),start,lookAgain,notPosted,cancel,recover,defaults,saveDefaults,row,parse,
    async close(){for(const t of active.values())t.controller.abort();await Promise.allSettled([...active.values()].map(t=>t.promise));}};
}
