import { next, idRoute, jsonBody, reply } from '../http.mjs';

/** Series, the timeline, export, and the sound, motion and artwork of a scene. Answers the request, or returns `next` when the address is not one of these. */
export async function sceneRoutes({req,res,url,p,method},{series,exporter,timeline,rangeResponse,receive,sound,motion,artwork}){
  if(method==='POST'&&p==='/api/series')return reply(res,201,series.add(await jsonBody(req)));
  const shows=idRoute('series','/(save|episodes)').exec(p);
  if(method==='POST'&&shows){
    const [,id,op]=shows;const b=await jsonBody(req,op==='save'?45_000:16_384);
    return reply(res,200,op==='save'?series.save(id,b):series.link(id,b));
  }
  const episode=idRoute('episodes','/(save|approve|check)').exec(p);
  if(method==='POST'&&episode){
    const [,id,op]=episode,b=await jsonBody(req,24_000);
    return reply(res,200,op==='check'?series.report(id,b):series.episodeSave(id,b,op==='approve'));
  }
  const queueAction=idRoute('jobs','/native').exec(p);
  if(method==='POST'&&queueAction){const b=await jsonBody(req);return reply(res,200,await exporter.handle(queueAction[1],b.action));}
  const edit=idRoute('projects','/timeline').exec(p);
  if(method==='POST'&&edit)return reply(res,200,timeline.perform(edit[1],await jsonBody(req)));
  const render=idRoute('projects','/export').exec(p);
  if(method==='POST'&&render)return reply(res,202,await exporter.start(render[1],await jsonBody(req)));
  const reviewMap=idRoute('exports','/review-map').exec(p);
  if(method==='GET'&&reviewMap)return reply(res,200,{map:exporter.reviewMap(reviewMap[1])});
  const exported=idRoute('exports','/(mp4|srt)').exec(p);
  if(['GET','HEAD'].includes(method)&&exported)
    return rangeResponse(req,res,exporter.file(exported[1],exported[2]),exported[2]==='mp4'?'video/mp4':'text/plain; charset=utf-8');
  const audioUpload=idRoute('scenes','/sound/import/(voice|bed|effect)').exec(p);
  if(method==='POST'&&audioUpload)return receive(req,res,audioUpload[1],url,audioUpload[2]);
  const soundAction=idRoute('scenes','/sound/(save|synthesize|remove)').exec(p);
  if(method==='POST'&&soundAction){
    const [,id,op]=soundAction,b=await jsonBody(req);
    return reply(res,op==='synthesize'?202:200,op==='save'?sound.save(id,b):op==='remove'?sound.remove(id,b.slot):sound.synth(id,b));
  }
  const moving=idRoute('scenes','/motion/(save|approve)').exec(p);
  if(method==='POST'&&moving)return reply(res,200,motion.save(moving[1],await jsonBody(req),moving[2]==='approve'));
  const promote=idRoute('assets','/library').exec(p);
  if(method==='POST'&&promote)return reply(res,200,await artwork.promote(promote[1],await jsonBody(req)));
  const review=idRoute('library','/approve').exec(p);
  if(method==='POST'&&review)return reply(res,200,artwork.approve(review[1]));
  const art=idRoute('scenes','/artwork/(generate|attach|prompt|detach)').exec(p);
  if(method==='POST'&&art){
    const [,id,op]=art,b=await jsonBody(req);
    return reply(res,op==='prompt'?200:202,op==='prompt'?artwork.prompt(id):op==='attach'?artwork.attach(id,b.id):op==='detach'?artwork.detach(id,b.id):artwork.generate(id,b));
  }
  return next;
}
