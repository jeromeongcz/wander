import { randomUUID } from 'node:crypto';
import { THUMB_MAX } from '../publish.mjs';
import { formats, kinds } from '../../shared/model.ts';
import { next, idRoute, Fault, required, member, expect, projectBody, jsonBody, rawBody, reply } from '../http.mjs';

/** Projects, publishing, references and jobs. Answers the request, or returns `next` when the address is not one of these. */
export async function projectRoutes({req,res,url,p,method},{all,run,tx,sequences,creative,publish,get,gates,publishKits,postWords,rangeResponse,receive,requirements,referenceUpload,imagegen,sculta,audioDiscovery,contentTransfers,
  transfers,replies,storyDna,artwork,sound,exporter,facebook,uploads,getJob,assetResponse}){
  // Names only: a page that lists videos must not load every plan (the state is many megabytes).
  if (method==='GET'&&p==='/api/project-list') return reply(res,200,{projects:all('SELECT id,title FROM projects ORDER BY updated DESC')});
  if (method==='POST'&&p==='/api/projects') {
    const b=await projectBody(req), id=randomUUID();
    const typed=typeof b.title==='string'&&b.title.trim()!=='';
    if (b.premise!==undefined&&(typeof b.premise!=='string'||b.premise.length>40_000))
      throw new Fault(400,'The production notes may not exceed 40,000 characters.');
    const insert=()=>run('INSERT INTO projects (id,title,format,kind,premise,step,updated,title_custom) VALUES (?,?,?,?,?,?,?,?)',id,
      typed?required(b.title,100,'title'):'Untitled video',
      member(b.format,formats,'aspect ratio'),member(b.kind,kinds,'content type'),b.premise??'',0,Date.now(),typed?1:0);
    // A submitted brief is a new active project, so it always enters full-frame.
    // Historical project fixtures without a saved brief remain readable by the
    // compatibility paths while those paths are being retired.
    if(b.config!==undefined){
      const supplied=b.config;
      const config={...supplied,details:{...supplied.details,research:supplied.details?.research??'automatic',
        fields:{...supplied.details?.fields,'Production plan format':'Sequences'}}};
      const version=tx(()=>{insert();sequences.startAudio(id);return creative.initialize(id,config).version;});
      publish();return reply(res,201,{id,version});
    }
    tx(()=>{insert();sequences.startAudio(id);});publish();return reply(res,201,{id});
  }
  let match=idRoute('projects').exec(p);
  if (method==='POST'&&match) {
    const b=await projectBody(req);
    const project=expect(get('SELECT * FROM projects WHERE id=?',match[1]),'Project');
    if (b.step!==undefined && (!Number.isInteger(b.step) || b.step<0 || b.step>3))
      throw new Fault(400,'Invalid workflow step.');
    if (b.step!==undefined) gates.requireStep(project.id,b.step);
    if ((['premise','kind','format'].some(k=>b[k]!==undefined&&b[k]!==project[k]))&&creative.read(project.id).approved)
      throw new Fault(409,'Unlock the approved creative plan before changing the concept, content type or aspect ratio.');
    if (b.premise!==undefined && (typeof b.premise!=='string'||b.premise.length>40_000))
      throw new Fault(400,'The production notes may not exceed 40,000 characters.');
    let title=project.title,custom=project.title_custom;
    if (b.title!==undefined) {
      const next=required(b.title,100,'title');
      if (next!==project.title||custom===0) {title=next;custom=1;}
    }
    if (b.followPlan===true) {
      custom=0;
      const plan=get('SELECT draft FROM creative_plans WHERE project_id=?',project.id);
      let planTitle=''; try {planTitle=JSON.parse(plan?.draft??'null')?.title??'';} catch { /* no usable draft */ }
      if (typeof planTitle==='string'&&planTitle.trim()) title=planTitle.trim().slice(0,100);
    }
    run('UPDATE projects SET title=?,title_custom=?,format=?,kind=?,premise=?,step=?,updated=? WHERE id=?',
      title,custom,
      b.format===undefined?project.format:member(b.format,formats,'aspect ratio'),
      b.kind===undefined?project.kind:member(b.kind,kinds,'content type'),b.premise??project.premise,
      b.step??project.step,Date.now(),project.id);
    publish(); return reply(res,200,{id:project.id});
  }
  match=idRoute('projects','/compose/(approve|revoke)').exec(p);
  if (method==='POST'&&match) {
    const b=await jsonBody(req);
    expect(get('SELECT id FROM projects WHERE id=?',match[1]),'Project');
    return reply(res,200,match[2]==='approve'?gates.approveCompose(match[1],b):gates.revokeCompose(match[1]));
  }
  match=idRoute('projects','/publish').exec(p);
  if (method==='POST'&&match) return reply(res,200,publishKits.save(match[1],await jsonBody(req,64_000)));
  match=idRoute('projects','/publish/words').exec(p);
  if(match&&method==='GET')return reply(res,200,postWords.view(match[1]));
  if(match&&method==='POST')return reply(res,202,postWords.start(match[1],await jsonBody(req)));
  match=idRoute('projects','/publish/facts').exec(p);
  if(match&&method==='GET')return reply(res,200,postWords.facts(match[1]));
  match=idRoute('projects','/publish/thumbnail').exec(p);
  if(match&&method==='GET')return rangeResponse(req,res,publishKits.pictureFile(match[1]),'image/png');
  if(match&&method==='POST'){
    if(req.headers['content-type']!=='image/png')throw new Fault(415,'Send the thumbnail as a PNG.');
    return reply(res,200,await publishKits.savePicture(match[1],await rawBody(req,THUMB_MAX)));
  }
  match=idRoute('projects','/scenes').exec(p);
  if (method==='POST'&&match) {
    const project=expect(get('SELECT id FROM projects WHERE id=?',match[1]),'Project');
    const b=await jsonBody(req), id=randomUUID(), now=Date.now();
    tx(()=>{
      run('INSERT INTO scenes VALUES (?,?,?,?,?)',id,project.id,required(b.title,100,'scene title'),null,now);
      run('UPDATE projects SET updated=? WHERE id=?',now,project.id);
    });
    publish(); return reply(res,201,{id});
  }
  match=idRoute('scenes','/import').exec(p);
  if (method==='POST'&&match) return receive(req,res,match[1],url);
  match=idRoute('projects','/asset-list/sync').exec(p);
  if(method==='POST'&&match)return reply(res,200,requirements.sync(match[1]));
  match=idRoute('projects','/style-impact').exec(p);
  if(method==='GET'&&match){
    const impact=requirements.styleImpact(match[1],url.searchParams.get('style'));
    // Names and downstream approvals are added only when something is affected.
    const details=impact.references||impact.shotPictures?{referenceNames:requirements.styleAffectedNames(match[1],impact.style),...sequences.approvedPictureImpact(match[1])}:null;
    return reply(res,200,details?{...impact,details}:impact);
  }
  match=idRoute('projects','/asset-list').exec(p);
  if(method==='POST'&&match)return reply(res,201,requirements.add(match[1],await jsonBody(req)));
  // Phase 2: an externally made reference image becomes a candidate of the asset; the copied prompt is deterministic.
  match=idRoute('asset-list','/upload').exec(p);
  if(method==='POST'&&match){
    try{
      let name;
      try{name=decodeURIComponent(req.headers['x-file-name']??'');}catch{throw new Fault(400,'Invalid file name.');}
      return reply(res,201,await referenceUpload.upload(match[1],{name,size:Number(req.headers['content-length']),contentType:req.headers['content-type'],stream:req}));
    }catch(error){req.resume();throw error;}
  }
  match=idRoute('asset-list','/external-prompt').exec(p);
  if(method==='GET'&&match){
    const result=imagegen.externalPrompt(match[1],url.searchParams.get('sequenceId'),url.searchParams.get('stateId'),url.searchParams.get('profile')??'universal');
    return reply(res,200,result);
  }
  match=idRoute('asset-list','/(update|delete|approve|adopt|face)').exec(p);
  if(method==='POST'&&match){
    const body=await jsonBody(req,16_000);
    return reply(res,200,match[2]==='update'?requirements.update(match[1],body):match[2]==='delete'?requirements.remove(match[1]):match[2]==='face'?requirements.addFace(match[1]):match[2]==='adopt'?requirements.adopt(match[1],body):await requirements.approve(match[1],body));
  }
  if(method==='POST'&&idRoute('imagegen/results','/(edit-cutout|remove-background|refine-cutout)').test(p))
    throw new Fault(410,'WanderHub no longer makes cutouts. Saved artwork is unchanged.');
  match=idRoute('imagegen/results','/(use|unuse|discard|restore)').exec(p);
  if(method==='POST'&&match)return reply(res,200,match[2]==='use'?imagegen.use(match[1]):match[2]==='unuse'?imagegen.unuse(match[1]):match[2]==='restore'?imagegen.restore(match[1]):imagegen.discard(match[1]));
  match=idRoute('jobs','/sequence-retry').exec(p);
  if(method==='POST'&&match)return reply(res,202,await sequences.retryJob(match[1],await jsonBody(req,16_000)));
  match=idRoute('jobs','/creative-retry').exec(p);
  if(method==='POST'&&match)return reply(res,202,await creative.retry(match[1],await jsonBody(req)));
  match=idRoute('projects','/creative/response-history').exec(p);
  if(method==='GET'&&match)return reply(res,200,creative.responseHistory(match[1],{offset:Number(url.searchParams.get('offset')??0)}));
  match=idRoute('projects','/creative/response-detail').exec(p);
  if(method==='POST'&&match){const body=await jsonBody(req);return reply(res,200,creative.responseDetail(match[1],body.receipt));}
  match=idRoute('projects','/creative/response-retention').exec(p);
  if(method==='POST'&&match)return reply(res,200,creative.responseRetention(match[1],await jsonBody(req)));
  match=idRoute('jobs','/creative-recover-preview').exec(p);
  if(method==='POST'&&match)return reply(res,200,creative.previewRejected(match[1],await jsonBody(req,2_500_000)));
  match=idRoute('jobs','/creative-recover').exec(p);
  if(method==='POST'&&match)return reply(res,200,creative.recoverRejected(match[1],await jsonBody(req,2_500_000)));
  match=idRoute('jobs','/cancel').exec(p);
  if (method==='POST'&&match) {
    if(sculta.cancelIfActive(match[1])||audioDiscovery.cancel(match[1])||contentTransfers.cancel(match[1])||transfers.cancel(match[1])||sequences.cancel(match[1])||creative.cancel(match[1])||replies.cancel(match[1])||storyDna.cancel(match[1])||artwork.cancel(match[1])||sound.cancel(match[1])||exporter.cancel(match[1])||facebook.cancel(match[1])) return reply(res,202,{});
    const active=uploads.get(match[1]);
    if (!active || getJob(match[1])?.state!=='running') throw new Fault(409,'This import is no longer running.');
    active.cancelled=true;
    active.req.destroy();
    return reply(res,202,{});
  }
  if (method==='POST' && p==='/api/notices/read') {
    const b=await jsonBody(req);
    if (b.id) run('UPDATE notices SET seen=1 WHERE id=?',b.id);
    else run('UPDATE notices SET seen=1');
    creative.mark(b.id);exporter.mark(b.id);replies.mark(b.id);storyDna.mark(b.id);
    publish(); return reply(res,200,{});
  }
  match=idRoute('assets').exec(p);
  if (['GET','HEAD'].includes(method)&&match) return assetResponse(req,res,match[1]);
  return next;
}
