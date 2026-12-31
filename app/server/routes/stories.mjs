import { DiscoveryError } from '../discovery/conversations.mjs';
import { StoryDnaError } from '../story-dna/index.mjs';
import { openingMessage, readConfig } from '../discovery/intelligent.mjs';
import { next, uuid, Fault, jsonBody, reply } from '../http.mjs';

/** Story Discovery, Story DNA and the saved drawings. Answers the request, or returns `next` when the address is not one of these. */
export async function storyRoutes({req,res,url,p,method},{discovery,replies,storyDna,outside,stickLibrary,library,worlds}){
  if(method==='GET'&&p==='/api/worlds/choices')return reply(res,200,worlds.choices());
  const drawings=new RegExp(`^/api/worlds/(built-in-[a-z]+|${uuid})/designs$`).exec(p);
  if(method==='GET'&&drawings)return reply(res,200,worlds.designs(drawings[1]));
  const world=new RegExp(`^/api/worlds(?:/(built-in-[a-z]+|${uuid}))?$`).exec(p);
  if(world){
    const [,id]=world;
    if(method==='GET'&&!id)return reply(res,200,worlds.list());
    if(method==='DELETE'&&id)return reply(res,200,worlds.remove(id));
    if(method==='POST'){const body=await jsonBody(req,8000);return id?reply(res,200,worlds.rename(id,body.name)):reply(res,201,body.from?worlds.copy(body.from):worlds.create(body));}
  }
  // Story Discovery: conversations that belong to no project. They are read here, never through the polled state.
  const talk=new RegExp(`^/api/discovery/conversations(?:/(${uuid})(/messages|/reply|/restore)?)?$`).exec(p);
  if(talk){
    const [,id,part]=talk,messages=part==='/messages';
    try{
      if(method==='GET'&&!part)return reply(res,200,id?discovery.read(id):{conversations:discovery.list(url.searchParams.get('q')??'')});
      if(method==='DELETE'&&id&&!part)return reply(res,200,discovery.remove(id));
      if(method==='POST'){
        const body=await jsonBody(req,32_000);
        if(part==='/reply')return reply(res,202,replies.ask(id,body));
        if(part==='/restore')return reply(res,201,discovery.restore(id,body.revisionId));
        if(!id&&body.intelligent!==undefined){
          const config=readConfig(body.intelligent,storyDna);
          const {created,...saved}=discovery.startIntelligent(config,openingMessage(config),config.direction+(config.genre?' · '+config.genre:''),body);
          return reply(res,created?201:200,saved);
        }
        if(id&&!part)return reply(res,200,discovery.rename(id,body));
        const {created,...saved}=messages?discovery.say(id,body):discovery.start(body);
        return reply(res,created?201:200,saved);
      }
    }catch(error){
      if(error instanceof DiscoveryError)throw new Fault(error.status,error.message);
      throw error;
    }
  }
  if(method==='POST'&&(p==='/api/discovery/prompt'||p==='/api/discovery/import')){
    const body=await jsonBody(req,400_000);
    try{
      if(p.endsWith('/prompt'))return reply(res,200,outside.prompt(body));
      const {preview,created,...saved}=outside.bring(body);
      return reply(res,created?201:200,preview??saved);
    }catch(error){
      if(error instanceof DiscoveryError)throw new Fault(error.status,error.message);
      throw error;
    }
  }
  const design=new RegExp(`^/api/stick-library(?:/(${uuid})(/use)?)?$`).exec(p);
  if(design){
    const [,id,use]=design;
    if(method==='GET'&&!id)return reply(res,200,url.searchParams.has('names')?stickLibrary.names():stickLibrary.list());
    if(method==='GET'&&!use)return reply(res,200,stickLibrary.read(id));
    if(method==='POST'&&!id)return reply(res,201,stickLibrary.save(await jsonBody(req,2_000)));
    if(method==='POST'&&use)return reply(res,200,stickLibrary.use(id,await jsonBody(req,2_000)));
    if(method==='DELETE'&&id&&!use)return reply(res,200,stickLibrary.remove(id));
    throw new Fault(405,'Method not allowed.');
  }
  const story=new RegExp(`^/api/discovery/stories(?:/(${uuid})(/refine)?)?$`).exec(p);
  if(story){
    const [,id,refine]=story;
    try{
      if(method==='GET'&&!id)return reply(res,200,library.list(Object.fromEntries(url.searchParams)));
      if(method==='DELETE'&&id&&!refine)return reply(res,200,library.remove(id));
      if(method==='POST'){
        const body=await jsonBody(req,32_000);
        if(id)return reply(res,200,refine?library.refine(id):library.edit(id,body));
        const {created,...saved}=library.save(body);
        return reply(res,created?201:200,saved);
      }
    }catch(error){
      if(error instanceof DiscoveryError)throw new Fault(error.status,error.message);
      throw error;
    }
  }
  const dna=new RegExp(`^/api/discovery/dna(?:/(${uuid})(?:/(duplicate|build|dna|media|references(?:/(${uuid})(/transcribe|/cancel|/media)?)?|revisions/(${uuid})/restore))?)?$`).exec(p);
  if(dna){
    const [,id,part,ref,refAction,revision]=dna;
    try{
      if(part==='media'&&method==='POST'){
        let name;try{name=decodeURIComponent(req.headers['x-file-name']??'');}catch{throw new Fault(400,'Invalid upload headers.');}
        return reply(res,201,await storyDna.upload(id,{name,language:req.headers['x-language'],size:Number(req.headers['content-length']),stream:req}));
      }
      if(ref&&refAction){
        if(method==='DELETE'&&refAction==='/media')return reply(res,200,storyDna.deleteMedia(id,ref));
        if(method==='POST'&&refAction==='/cancel')return reply(res,200,storyDna.cancelReference(id,ref));
        if(method==='POST'&&refAction==='/transcribe')return reply(res,202,await storyDna.transcribe(id,ref,await jsonBody(req,2_000)));
        throw new Fault(405,'Method not allowed.');
      }
      if(method==='GET'&&!part)return reply(res,200,id?storyDna.read(id):storyDna.list());
      if(method==='DELETE'&&id&&!part)return reply(res,200,storyDna.remove(id));
      if(method==='DELETE'&&ref)return reply(res,200,storyDna.removeReference(id,ref));
      if(method==='POST'){
        const body=await jsonBody(req,part==='references'?12_000_000:700_000);
        if(!id)return reply(res,201,storyDna.create(body));
        if(!part)return reply(res,200,storyDna.change(id,body));
        if(part==='duplicate')return reply(res,201,storyDna.duplicate(id));
        if(part==='build')return reply(res,202,storyDna.build(id,body));
        if(part==='dna')return reply(res,200,storyDna.edit(id,body));
        if(part==='references')return reply(res,201,storyDna.addReferences(id,body));
        if(ref)return reply(res,200,storyDna.changeReference(id,ref,body));
        if(revision)return reply(res,200,storyDna.restore(id,revision));
      }
    }catch(error){
      if(error instanceof StoryDnaError)throw new Fault(error.status,error.message);
      throw error;
    }
  }
  return next;
}
