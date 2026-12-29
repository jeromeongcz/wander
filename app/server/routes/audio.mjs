import { trustedLocalRequest } from '../remote-access.mjs';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { MusicError } from '../music.mjs';
import { SourceError } from '../audio-sources.mjs';
import { RecognizerError } from '../audio/recognizer.mjs';
import { describeResources, AudioProductionError } from '../audio-production/profiles.mjs';
import { LibraryError } from '../audio-production/library.mjs';
import { EngineError } from '../audio-production/engines/zonos3.mjs';
import { next, uuid, idRoute, drain, Fault, jsonBody, reply } from '../http.mjs';

/** Audio Production, speech recognition, recordings of a narrator, and music. Answers the request, or returns `next` when the address is not one of these. */
export async function audioRoutes({req,res,url,p,method},{voiceProfiles,recognizer,voiceEngines,engineManager,addr,voiceStudioIntake,intakeJobs,publish,resourceManager,narrations,voiceClones,audioLibrary,audioDiscovery,
  validation,mixer,enhancer,rangeResponse,voiceUse,audioSources,sequences,music}){
  // Audio Production: global voice profiles, their consent records and the local-resources overview. Nothing here starts a heavy job.
  if(p==='/api/audio-production'||p.startsWith('/api/audio-production/')){
    try{
      if(p==='/api/audio-production'&&method==='GET')return reply(res,200,{profiles:voiceProfiles.counts(),globalAssets:voiceProfiles.globalAssets(),globalJobs:voiceProfiles.globalJobs(),resources:await describeResources({recognizer,engines:voiceEngines})});
      if(p==='/api/audio-production/catalog'&&method==='GET')return reply(res,200,await engineManager.list());
      if(p==='/api/audio-production/voicestudio/discover'&&method==='POST'){
        if(!trustedLocalRequest(req,addr.port))throw new Fault(403,'VoiceStudio discovery requires local confirmation on the WanderHub computer.');
        return reply(res,200,await engineManager.discoverVoiceStudio());
      }
      if(p==='/api/audio-production/voicestudio/connection'&&method==='POST'){
        if(!trustedLocalRequest(req,addr.port))throw new Fault(403,'VoiceStudio setup requires confirmation on the local WanderHub computer.');
        const body=await jsonBody(req,2_000);return reply(res,200,await engineManager.connectVoiceStudio(body.baseUrl));
      }
      if(p==='/api/audio-production/voicestudio/models/plan'&&method==='POST'){
        if(!trustedLocalRequest(req,addr.port))throw new Fault(403,'VoiceStudio model management requires local confirmation on the WanderHub computer.');
        const body=await jsonBody(req,4_000);return reply(res,200,await engineManager.modelPlan(body.repoId,body.action));
      }
      if(p==='/api/audio-production/voicestudio/models'&&method==='POST'){
        if(!trustedLocalRequest(req,addr.port))throw new Fault(403,'VoiceStudio model management requires local confirmation on the WanderHub computer.');
        return reply(res,202,await engineManager.modelAction(await jsonBody(req,4_000)));
      }
      const vsModelCancel=/^\/api\/audio-production\/voicestudio\/models\/cancel$/.test(p);
      if(vsModelCancel&&method==='POST'){
        if(!trustedLocalRequest(req,addr.port))throw new Fault(403,'VoiceStudio model management requires local confirmation on the WanderHub computer.');
        return reply(res,200,await engineManager.cancelModel((await jsonBody(req,2_000)).repoId));
      }
      if(p==='/api/audio-production/voice-studio/engines'&&method==='GET')return reply(res,200,await voiceStudioIntake.engines());
      const vsIntake=new RegExp(`^/api/audio-production/voice-studio/intake(?:/(${uuid}))?(/create)?$`).exec(p);
      if(vsIntake&&!vsIntake[1]&&method==='POST'){
        let name;try{name=decodeURIComponent(req.headers['x-file-name']??'');}catch{throw new Fault(400,'Invalid upload headers.');}
        const draft=await voiceStudioIntake.prepare(req,{name,size:Number(req.headers['content-length']),wait:false});
        const jobId=intakeJobs.startJob('Listening to a recording','Transcribing the sample',1);
        void voiceStudioIntake.whenReady(draft.draftId).then(()=>{const now=voiceStudioIntake.status(draft.draftId);
          if(now?.state==='ready')intakeJobs.endJob(jobId,'completed','Transcript ready',null,1);else intakeJobs.endJob(jobId,'failed','Could not listen',now?.error??'The sample was discarded.');});
        return reply(res,201,{...draft,jobId});
      }
      if(vsIntake&&vsIntake[1]&&!vsIntake[2]&&method==='GET'){
        const found=voiceStudioIntake.status(vsIntake[1]);if(!found)throw new Fault(404,'This sample is no longer available. Upload it again.');return reply(res,200,{...found,engines:await voiceStudioIntake.engines()});
      }
      if(vsIntake&&vsIntake[1]&&!vsIntake[2]&&method==='DELETE'){voiceStudioIntake.discard(vsIntake[1]);return reply(res,200,{removed:vsIntake[1]});}
      if(vsIntake&&vsIntake[1]&&vsIntake[2]&&method==='POST'){const made=await voiceStudioIntake.create(vsIntake[1],await jsonBody(req,12_000));publish();return reply(res,201,made);}
      const vsVoice=new RegExp(`^/api/audio-production/voice-studio/profiles/(${uuid})(/sample)?$`).exec(p);
      if(vsVoice&&!vsVoice[2]&&method==='DELETE'){const done=await voiceStudioIntake.remove(vsVoice[1]);publish();return reply(res,200,done);}
      if(vsVoice&&vsVoice[2]&&method==='GET'){
        const voice=voiceProfiles.list().find(item=>item.id===vsVoice[1]);
        const external=voice?.versions.find(v=>v.engine==='voicestudio'&&v.externalProfileId)?.externalProfileId;
        if(!external)throw new Fault(404,'This voice has no stored sample to play.');
        const audio=await engineManager.voiceStudio.profileAudio(external);
        res.writeHead(200,{'content-type':audio.contentType.split(';')[0],'content-length':audio.bytes.length,'cache-control':'no-store'});res.end(audio.bytes);return;
      }
      if(p==='/api/audio-production/host'&&method==='GET')return reply(res,200,{...await engineManager.host(),resourcePolicy:resourceManager.policy()});
      if(p==='/api/audio-production/installations'&&method==='GET')return reply(res,200,engineManager.installations.list());
      if(p==='/api/audio-production/profiles'&&method==='GET')return reply(res,200,voiceProfiles.list());
      if(p==='/api/audio-production/profiles'&&method==='POST'){const made=voiceProfiles.create(await jsonBody(req,8_000));publish();return reply(res,201,made);}
      if(p==='/api/audio-production/narrations'&&method==='GET')return reply(res,200,narrations.list());
      if(p==='/api/audio-production/narrations'&&method==='POST')return reply(res,201,await narrations.create(await jsonBody(req,32_000)));
      const decision=new RegExp(`^/api/audio-production/narrations/(${uuid})/(approve|reject|restore)$`).exec(p);
      if(decision&&method==='POST')return reply(res,200,await narrations[decision[2]](decision[1],await jsonBody(req,8_000)));
      const stopNarration=new RegExp(`^/api/audio-production/narrations/(${uuid})/cancel$`).exec(p);
      if(stopNarration&&method==='POST'){try{return reply(res,200,narrations.cancel(stopNarration[1]));}catch(e){if(e.status!==409)throw e;return reply(res,200,voiceEngines.cancel());}}
      const narration=new RegExp(`^/api/audio-production/narrations/(${uuid})(/generate)?$`).exec(p);
      if(narration&&!narration[2]&&method==='PUT')return reply(res,200,await narrations.update(narration[1],await jsonBody(req,32_000)));
      if(narration&&!narration[2]&&method==='DELETE')return reply(res,200,await narrations.remove(narration[1]));
      if(narration&&narration[2]&&method==='POST')return reply(res,202,await narrations.generate(narration[1],await jsonBody(req,8_000)));
      if(p==='/api/audio-production/clones'&&method==='GET')return reply(res,200,voiceClones.list());
      if(p==='/api/audio-production/clones'&&method==='POST')return reply(res,201,voiceClones.start(await jsonBody(req,2_000)));
      const cloneItem=new RegExp(`^/api/audio-production/clones/(${uuid})(/sample|/test|/approve|/back)?$`).exec(p);
      if(cloneItem){
        const [,id,step]=cloneItem;
        if(method==='PUT'&&!step)return reply(res,200,voiceClones.choose(id,await jsonBody(req,2_000)));
        if(method==='DELETE'&&!step)return reply(res,200,voiceClones.discard(id));
        if(method==='POST'&&step==='/sample')return reply(res,201,await voiceClones.sample(id,await jsonBody(req,4_000)));
        if(method==='POST'&&step==='/test')return reply(res,202,await voiceClones.test(id));
        if(method==='POST'&&step==='/approve')return reply(res,200,voiceClones.approve(id));
        if(method==='POST'&&step==='/back')return reply(res,200,voiceClones.back(id));
      }
      if(p==='/api/audio-production/engines'&&method==='GET')return reply(res,200,await voiceEngines.statusAll());
      if (['/api/audio-production/engines/voxcpm2/plan','/api/audio-production/engines/voxcpm2/install','/api/audio-production/engines/voxcpm2/install/cancel'].includes(p) && method==='POST' && !trustedLocalRequest(req,addr.port))
        throw new Fault(403,'VoxCPM2 installation requires confirmation on the local WanderHub computer.');
      if(p==='/api/audio-production/engines/voxcpm2/plan'&&method==='POST')return reply(res,200,await voiceEngines.vox.plan());
      if(p==='/api/audio-production/engines/voxcpm2/install'&&method==='POST')return reply(res,202,await voiceEngines.installVox(await jsonBody(req,2_000)));
      if(p==='/api/audio-production/engines/voxcpm2/install/cancel'&&method==='POST')return reply(res,200,voiceEngines.cancelVoxInstall());
      const configureEngine=(p==='/api/audio-production/engines/zonos3'&&method==='PUT')||
        (['/api/audio-production/engines/zonos3/detect','/api/audio-production/engines/zonos3/install','/api/audio-production/engines/zonos3/remove/plan','/api/audio-production/engines/zonos3/remove'].includes(p)&&method==='POST');
      if(configureEngine&&!trustedLocalRequest(req,addr.port))throw new Fault(403,'Configure or authorize an engine on this computer using the localhost WanderHub address. Remote access cannot change executable folders or install engines.');
      if(p==='/api/audio-production/engines/zonos3'&&method==='PUT')return reply(res,200,await voiceEngines.zonos3.setDir((await jsonBody(req,4_000)).dir??null));
      if(p==='/api/audio-production/engines/zonos3/detect'&&method==='POST')return reply(res,200,await voiceEngines.zonos3.findAgain());
      if(p==='/api/audio-production/engines/zonos3/install'&&method==='POST')return reply(res,202,await voiceEngines.install(await jsonBody(req,2_000)));
      if(p==='/api/audio-production/engines/zonos3/remove/plan'&&method==='POST')return reply(res,200,await voiceEngines.removalPlan());
      if(p==='/api/audio-production/engines/zonos3/remove'&&method==='POST')return reply(res,200,await voiceEngines.removeModels(await jsonBody(req,2_000)));
      if(p==='/api/audio-production/engines/zonos3/install/cancel'&&method==='POST')return reply(res,200,voiceEngines.cancelInstall());
      if(p==='/api/audio-production/engines/zonos3/check'&&method==='POST')return reply(res,202,await voiceEngines.check(await jsonBody(req,4_000)));
      if(p==='/api/audio-production/engines/zonos3/cancel'&&method==='POST')return reply(res,200,voiceEngines.cancel());
      if(p==='/api/audio-production/limits'&&method==='GET')return reply(res,200,audioLibrary.limits());
      if(p==='/api/audio-production/online-voices'&&method==='GET')return reply(res,200,audioLibrary.onlineVoices());
      if(p==='/api/audio-production/online-voices'&&method==='PUT')return reply(res,200,audioLibrary.setOnlineVoices(await jsonBody(req,500)));
      if(p==='/api/audio-production/limits'&&method==='PUT')return reply(res,200,audioLibrary.setLimits(await jsonBody(req,2_000)));
      if(p==='/api/audio-production/library'&&method==='GET')return reply(res,200,audioLibrary.list());
      if(p==='/api/audio-production/library'&&method==='POST'){
        let name;try{name=decodeURIComponent(req.headers['x-file-name']??'');}catch{throw new Fault(400,'Invalid upload headers.');}
        const saved=await audioLibrary.upload({name,size:Number(req.headers['content-length']),contentType:req.headers['content-type'],stream:req,forMixing:url.searchParams.get('for')==='mixing'});
        publish();return reply(res,201,saved);
      }
      if(p==='/api/audio-production/discovery'&&method==='GET')return reply(res,200,audioDiscovery.view(url.searchParams.get('project')));
      if(p==='/api/audio-production/discovery/search'&&method==='POST')return reply(res,202,audioDiscovery.search(await jsonBody(req,4_000)));
      const soundIdeas=new RegExp(`^/api/audio-production/discovery/projects/(${uuid})$`).exec(p);
      if(soundIdeas&&method==='POST')return reply(res,202,audioDiscovery.suggest(soundIdeas[1],await jsonBody(req,2_000)));
      const foundSound=new RegExp(`^/api/audio-production/discovery/sounds/(${uuid})/(listen|approve|skip)$`).exec(p);
      if(foundSound?.[2]==='listen'&&method==='GET'){
        const stop=new AbortController();res.once('close',()=>stop.abort());
        const sound=await audioDiscovery.listen(foundSound[1],req.headers.range,stop.signal);
        res.writeHead(sound.status,sound.headers);return void await pipeline(Readable.fromWeb(sound.body),res).catch(()=>res.destroy());
      }
      if(foundSound&&foundSound[2]!=='listen'&&method==='POST')return reply(res,200,await audioDiscovery[foundSound[2]](foundSound[1],await jsonBody(req,2_000)));
      if(p==='/api/audio-production/validation'&&method==='GET')return reply(res,200,await validation.report());
      if(p==='/api/audio-production/mixes'&&method==='POST')return reply(res,202,mixer.mix(await jsonBody(req,4_000)));
      if(p==='/api/audio-production/mixes/cancel'&&method==='POST')return reply(res,200,mixer.cancel());
      const enhanceItem=new RegExp(`^/api/audio-production/library/(${uuid})/(enhance|enhance/cancel)$`).exec(p);
      if(enhanceItem&&method==='POST')return enhanceItem[2]==='enhance'?reply(res,202,enhancer.enhance(enhanceItem[1],await jsonBody(req,2_000))):reply(res,200,enhancer.cancel(enhanceItem[1]));
      const libraryItem=new RegExp(`^/api/audio-production/library/(${uuid})(/file|/peaks|/cancel|/analyse|/samples|/trim)?$`).exec(p);
      if(libraryItem&&method==='PUT'&&!libraryItem[2])return reply(res,200,audioLibrary.describe(libraryItem[1],await jsonBody(req,4_000)));
      if(libraryItem&&method==='GET'&&libraryItem[2]==='/file'){const f=audioLibrary.file(libraryItem[1]);return rangeResponse(req,res,f.path,f.mime,url.searchParams.get('download')==='1'?f.name:null);}
      if(libraryItem&&method==='GET'&&libraryItem[2]==='/peaks')return reply(res,200,await audioLibrary.peaks(libraryItem[1]));
      if(libraryItem&&method==='POST'&&libraryItem[2]==='/cancel')return reply(res,202,audioLibrary.cancel(libraryItem[1]));
      if(libraryItem&&method==='POST'&&libraryItem[2]==='/analyse')return reply(res,202,audioLibrary.analyse(libraryItem[1]));
      if(libraryItem&&method==='POST'&&libraryItem[2]==='/samples'){const made=await audioLibrary.createSample(libraryItem[1],await jsonBody(req,2_000));publish();return reply(res,201,made);}
      if(libraryItem&&method==='POST'&&libraryItem[2]==='/trim'){const made=await audioLibrary.trim(libraryItem[1],await jsonBody(req,2_000));publish();return reply(res,201,made);}
      if(libraryItem&&method==='DELETE'&&!libraryItem[2])return reply(res,200,await audioLibrary.remove(libraryItem[1]));
      const profileOne=new RegExp(`^/api/audio-production/profiles/(${uuid})$`).exec(p);
      if(profileOne&&method==='PUT'){const done=voiceProfiles.update(profileOne[1],await jsonBody(req,2_000));publish();return reply(res,200,done);}
      if(profileOne&&method==='DELETE'){const done=voiceProfiles.remove(profileOne[1]);publish();return reply(res,200,done);}
      const profileUse=new RegExp(`^/api/audio-production/profiles/(${uuid})/dependencies$`).exec(p);
      if(profileUse&&method==='GET')return reply(res,200,{items:voiceUse.forProfile(profileUse[1])});
      const profileRevoke=new RegExp(`^/api/audio-production/profiles/(${uuid})/revoke$`).exec(p);
      if(profileRevoke&&method==='POST'){
        const done=voiceProfiles.revoke(profileRevoke[1],await jsonBody(req,2_000)),job=voiceEngines.running();
        if(job&&done.versions.some(v=>job.versionIds.includes(v.id)))voiceEngines.cancel();
        publish();return reply(res,200,done);
      }
      const profileTail=new RegExp(`^/api/audio-production/profiles/(${uuid})/(versions|archive|restore)$`).exec(p);
      if(profileTail&&method==='POST'){
        const made=profileTail[2]==='versions'?voiceProfiles.addVersion(profileTail[1],await jsonBody(req,16_000)):profileTail[2]==='restore'?voiceProfiles.restore(profileTail[1]):voiceProfiles.archive(profileTail[1]);
        publish();return reply(res,profileTail[2]==='versions'?201:200,made);
      }
      const versionApprove=new RegExp(`^/api/audio-production/versions/(${uuid})/approve$`).exec(p);
      if(versionApprove&&method==='POST'){const done=voiceProfiles.approve(versionApprove[1],await jsonBody(req,4_000));publish();return reply(res,200,done);}
      const versionTest=new RegExp(`^/api/audio-production/versions/(${uuid})/tests$`).exec(p);
      if(versionTest&&method==='POST')return reply(res,202,await voiceEngines.testVersion(versionTest[1],await jsonBody(req,16_000)));
      const clipReview=new RegExp(`^/api/audio-production/clips/(${uuid})/review$`).exec(p);
      if(clipReview&&method==='POST'){const done=audioLibrary.review(clipReview[1],await jsonBody(req,4_000));return reply(res,200,done);}
    }catch(error){await drain(req);if(error.dependencies)return reply(res,409,{error:error.message,dependencies:error.dependencies});if(error instanceof AudioProductionError||error instanceof LibraryError||error instanceof EngineError)throw new Fault(error.status,error.message);throw error;}
  }
  // Optional local speech recognition: status, a consent-gated model download and its cancel. Nothing downloads on its own.
  if(['/api/speech-recognition','/api/speech-recognition/runtime-check','/api/speech-recognition/install','/api/speech-recognition/cancel','/api/speech-recognition/models/plan','/api/speech-recognition/models/install','/api/speech-recognition/models/remove','/api/speech-recognition/models/activate','/api/speech-recognition/models/cancel','/api/speech-recognition/storage','/api/speech-recognition/storage/plan','/api/speech-recognition/storage/relocate'].includes(p)){
    try{
      if(p==='/api/speech-recognition'&&method==='GET')return reply(res,200,await recognizer.status());
      if(p==='/api/speech-recognition/runtime-check'&&method==='POST')return reply(res,200,await (recognizer.recheckRuntime?.()??recognizer.status()));
      if(p==='/api/speech-recognition/storage'&&method==='GET')return reply(res,200,(await recognizer.status()).storage);
      if(['/api/speech-recognition/storage/plan','/api/speech-recognition/storage/relocate'].includes(p)&&!trustedLocalRequest(req,addr.port))throw new Fault(403,'Model storage changes require confirmation on the local WanderHub computer.');
      if(p==='/api/speech-recognition/storage/plan'&&method==='POST')return reply(res,200,await recognizer.storagePlan((await jsonBody(req,4_000)).destination));
      if(p==='/api/speech-recognition/storage/relocate'&&method==='POST')return reply(res,202,await recognizer.relocateStorage(await jsonBody(req,4_000)));
      if(p==='/api/speech-recognition/install'&&method==='POST')return reply(res,202,await recognizer.install(await jsonBody(req,2_000)));
      if(p==='/api/speech-recognition/cancel'&&method==='POST')return reply(res,200,recognizer.cancelInstall());
      if(p==='/api/speech-recognition/models/plan'&&method==='POST'){const body=await jsonBody(req,4_000);return reply(res,200,recognizer.modelPlan(body.modelId,body.action));}
      if(p==='/api/speech-recognition/models/install'&&method==='POST')return reply(res,202,await recognizer.install(await jsonBody(req,4_000)));
      if(p==='/api/speech-recognition/models/remove'&&method==='POST')return reply(res,200,await recognizer.removeModel(await jsonBody(req,4_000)));
      if(p==='/api/speech-recognition/models/activate'&&method==='POST'){const body=await jsonBody(req,2_000);return reply(res,200,await recognizer.activateModel(body.modelId));}
      if(p==='/api/speech-recognition/models/cancel'&&method==='POST'){const body=await jsonBody(req,2_000);return reply(res,200,recognizer.cancelModel(body.modelId));}
    }catch(error){if(error instanceof RecognizerError||Number.isInteger(error?.status))throw new Fault(error.status,error.message);throw error;}
  }
  // Project recordings: one uploaded WAV or MP3 for the project or chosen scenes. Metadata is JSON; the upload and the file are streamed.
  const sourceFromLibrary=idRoute('projects','/audio-sources/from-library').exec(p);
  const sourceFile=idRoute('projects',`/audio-sources/(${uuid})`).exec(p);
  const sourceAnalyse=idRoute('projects',`/audio-sources/(${uuid})/analyse`).exec(p);
  const sourceCorrection=idRoute('projects',`/audio-sources/(${uuid})/transcript-corrections`).exec(p);
  const sourceList=idRoute('projects','/audio-sources').exec(p);
  if(sourceList||sourceFile||sourceAnalyse||sourceCorrection||sourceFromLibrary){
    try{
      if(sourceCorrection&&method==='POST')return reply(res,200,audioSources.putTranscriptCorrection(sourceCorrection[1],sourceCorrection[2],await jsonBody(req,110_000)));
      // A recording made or kept in Audio Production is copied into the project, so it is analysed and used exactly like an uploaded recording.
      if(sourceFromLibrary&&method==='POST'){
        const body=await jsonBody(req,8_000);
        if(typeof body.libraryId!=='string')throw new Fault(400,'Choose a recording from the Audio Production library.');
        const coverage=sequences.sourceCoverage(sourceFromLibrary[1],body.scope,body.scenes??[]);
        const entry=audioLibrary.entry(body.libraryId),found=audioLibrary.file(body.libraryId);
        if(entry.kind!=='audio'||entry.status!=='ready'||!['audio/wav','audio/mpeg'].includes(found.mime))throw new Fault(415,'Only a finished WAV or MP3 recording can be used in a video. Choose another file.');
        const info=await stat(found.path);
        const saved=await audioSources.upload(sourceFromLibrary[1],{name:found.name,size:info.size,contentType:found.mime,stream:createReadStream(found.path),scope:body.scope,...coverage,libraryId:body.libraryId});
        publish();return reply(res,201,saved);
      }
      if(sourceList&&method==='GET')return reply(res,200,audioSources.list(sourceList[1]));
      if(sourceList&&method==='POST'){
        let name,scenes;
        try{name=decodeURIComponent(req.headers['x-file-name']??'');scenes=JSON.parse(decodeURIComponent(req.headers['x-source-scenes']??'[]'));}catch{throw new Fault(400,'Invalid upload headers.');}
        const scope=req.headers['x-source-scope'];
        const coverage=sequences.sourceCoverage(sourceList[1],scope,scenes);
        const saved=await audioSources.upload(sourceList[1],{name,size:Number(req.headers['content-length']),contentType:req.headers['content-type'],stream:req,scope,...coverage});
        publish();return reply(res,201,saved);
      }
      if(sourceAnalyse&&method==='POST'){const saved=audioSources.reanalyse(sourceAnalyse[1],sourceAnalyse[2]);return reply(res,202,saved);}
      if(sourceFile&&method==='DELETE')return reply(res,200,await audioSources.remove(sourceFile[1],sourceFile[2]));
    }catch(error){
      req.resume();
      if(error instanceof SourceError||error instanceof LibraryError)throw new Fault(error.status,error.message);
      throw error;
    }
  }
  // Background music: one project-level track for now. Metadata and settings are JSON; the file is streamed.
  const musicFile=idRoute('projects','/music/file').exec(p);
  if(method==='GET'&&musicFile){
    const track=music.file(musicFile[1]);
    if(!track)throw new Fault(404,'This project has no background music.');
    return rangeResponse(req,res,track.path,track.mime);
  }
  const musicRoute=idRoute('projects','/music').exec(p);
  if(musicRoute){
    const projectId=musicRoute[1];
    try{
      if(method==='GET')return reply(res,200,music.get(projectId));
      if(method==='PATCH')return reply(res,200,music.patch(projectId,await jsonBody(req,16_000)));
      if(method==='DELETE'){const result=await music.remove(projectId);publish();return reply(res,200,result);}
      if(method==='POST'){
        let name;
        try{name=decodeURIComponent(req.headers['x-file-name']??'');}catch{throw new Fault(400,'Invalid file name.');}
        const saved=await music.upload(projectId,{name,size:Number(req.headers['content-length']),contentType:req.headers['content-type'],stream:req});
        publish();
        return reply(res,201,saved);
      }
    }catch(error){
      // A refused upload leaves its body unread; drain it so the connection can finish and close.
      req.resume();
      if(error instanceof MusicError)throw new Fault(error.status,error.message);
      throw error;
    }
  }
  return next;
}
