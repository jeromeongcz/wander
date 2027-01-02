import { createVoiceRouter } from './audio-production/engines/voice-router.mjs';
import { homedir } from 'node:os';
import {lockDirectory} from './platform.mjs';
import {createRemoteLogin,loadLocalEnvironment,readPort,readRemoteAccess,requestAccess,trustedLocalRequest} from './remote-access.mjs';
import {validatePng} from './images/png.mjs';
import {hasTransparency} from './sequence/prepare.mjs';
import {parseTextLayer} from '../shared/text-layer.ts';
import {createSequenceProduction} from './sequence/production.mjs';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { probe, makeTimeline } from './export/native.mjs';
import { randomUUID } from 'node:crypto';
import { extname, join, resolve, sep } from 'node:path';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { readFile as readStaticFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createStore } from './store.mjs';
import { createTransfers } from './transfers/inspection.mjs';
import { createContentTransfers } from './transfers/content.mjs';
import { createSeries } from './series.mjs';
import { createTimeline } from './timeline.mjs';
import { createExporter } from './export/engine.mjs';
import { createSound } from './audio/engine.mjs';
import { slots } from '../shared/sound.ts';
import { createMotion } from './motion.mjs';
import { createArtwork } from './artwork/library.mjs';
import { createCreative } from './creative/engine.mjs';
import { createPublish } from './publish.mjs';
import { createFacebook } from './facebook/index.mjs';
import { exportMark } from '../shared/watermark.ts';
import { createGates } from './gates.mjs';
import { createHeavyLock } from './heavy-lock.mjs';
import { createMusic } from './music.mjs';
import { createAudioSources } from './audio-sources.mjs';
import { createRecognizer } from './audio/recognizer.mjs';
import { createResourceManager, memoryPlanningLimit } from './engine-management/resource-manager.mjs';
import { createEngineManager } from './engine-management/index.mjs';
import { createVoiceProfiles } from './audio-production/profiles.mjs';
import { createAudioLibrary } from './audio-production/library.mjs';
import { createDependencies } from './audio-production/dependencies.mjs';
import { createVoiceClones } from './audio-production/clone.mjs';
import { createVoiceStudioIntake } from './audio-production/voice-studio-intake.mjs';
import { createGlobalJobs } from './audio-production/jobs.mjs';
import { createNarrations } from './audio-production/narration.mjs';
import { createEnhancer } from './audio-production/enhance.mjs';
import { createMixer } from './audio-production/mix.mjs';
import { createAudioDiscovery } from './audio-production/discovery.mjs';
import { createValidation } from './audio-production/validation.mjs';
import { createVoiceEngines } from './audio-production/engines/index.mjs';
import { createMediaCandidates } from './media-candidates.mjs';
import { createPictures } from './references/pictures.mjs';
import {retireGeneration} from './retire-generation.mjs';
import {shrinkHistory} from './creative/saved-versions.mjs';
import { createDiscovery } from './discovery/conversations.mjs';
import { createDiscoveryJobs } from './discovery/jobs.mjs';
import { createOutside } from './discovery/outside.mjs';
import { createLibrary } from './discovery/library.mjs';
import { createStickLibrary } from './stick/library.mjs';
import { createStoryDna } from './story-dna/index.mjs';
import { createRequirements } from './references/requirements.mjs';
import { createReferenceUpload } from './references/reference-upload.mjs';
import { createProviders } from './creative/providers.mjs';
import { createArtworkReview } from './creative/artwork-review.mjs';
import { createShotLook } from './creative/shot-look.mjs';
import { createTeaserPick } from './creative/teaser.mjs';
import { createPostWords } from './creative/post-words.mjs';
import { createAutoMusic } from './audio/auto-music.mjs';
import { createAutopilot } from './autopilot.mjs';
import { createScultaObjects } from './sculta/objects.mjs';
import { createPageChecker } from './page-checker.mjs';
import { next, uuid, idRoute, Fault, required, member, expect, jsonBody, reply, acceptsGzip } from './http.mjs';
import { transferRoutes } from './routes/transfers.mjs';
import { storyRoutes } from './routes/stories.mjs';
import { createWorlds } from './worlds/library.mjs';
import { audioRoutes } from './routes/audio.mjs';
import { mediaRoutes } from './routes/media.mjs';
import { sceneRoutes } from './routes/scenes.mjs';
import { sequenceRoutes } from './routes/sequences.mjs';
import { projectRoutes } from './routes/projects.mjs';

const MAX = 128 * 1024 * 1024;
const allowed = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'];
// Production frames take PNG, or JPEG and WebP that are converted to a PNG of the same size (Phase 3A).
const frameMimes = ['image/png', 'image/jpeg', 'image/webp'];
const mainDir = fileURLToPath(new URL('../../', import.meta.url));
const staticTypes = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
/** A built file, compressed once and kept until the file changes. */
const compressedFiles = new Map();
async function compressedFile(file, info) {
  const version = info.mtimeMs + ':' + info.size, kept = compressedFiles.get(file);
  if (kept?.version === version) return kept.body;
  const body = await promisify(gzip)(await readStaticFile(file));
  if (compressedFiles.size > 64) compressedFiles.clear();
  compressedFiles.set(file, {version, body});
  return body;
}
function validSignature(header, mime) {
  return ({
    'image/jpeg': () => header.length>=3 && header[0]===255 && header[1]===216 && header[2]===255,
    'image/png': () => header.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),
    'image/webp': () => header.subarray(0,4).toString()==='RIFF' && header.subarray(8,12).toString()==='WEBP',
    'video/mp4': () => header.subarray(4,8).toString()==='ftyp',
    'audio/wav': () => header.subarray(0,4).toString()==='RIFF' && header.subarray(8,12).toString()==='WAVE',
    'audio/mpeg': () => header.subarray(0,3).toString()==='ID3' || (header[0]===255&&(header[1]&224)===224),
    'video/webm': () => header.subarray(0,4).equals(Buffer.from([26,69,223,163])) && header.includes(Buffer.from('webm')),
  })[mime]?.() ?? false;
}

export async function start({port=4318, dir=join(mainDir,'workspace'), development=false, creativeAdapters, renderer, remoteEnvironment=process.env, machineLock=false, requestLimits={total:5*60_000,idle:2*60_000,check:5_000}, recognizer: recognizerOverride, engine: engineOptions={}, engineManager: engineManagerOptions={}, facebook: facebookOptions={}, cloneSpeech=null} = {}) {
  const remoteAccess=readRemoteAccess(remoteEnvironment);
  const remoteLogin=createRemoteLogin(remoteEnvironment,remoteAccess);
  const media = join(dir,'media');
  await mkdir(media, {recursive:true, mode:0o700});
  const store = createStore(join(dir,'wanderer.sqlite'));
  const { get, all, run, tx } = store;
  const streams = new Set();
  const uploads = new Map();
  const workspaceWrites = new Set();
  let published = 0;
  const publish = () => {
    published++;
    for (const res of streams) {
      if (res.writableLength > 65_536) res.end();
      else res.write('event: change\ndata: {}\n\n');
    }
  };
  const notice = (job, title, detail) => run('INSERT INTO notices VALUES (?,?,?,?,?,0)',
    randomUUID(),job,title,detail,Date.now());
  const series=createSeries({store,publish});
  // OpenRouter key: stored only on this server (0600, git-ignored workspace), never returned to the browser.
  const keyFile=join(dir,'openrouter.key');
  let savedKey=(await readFile(keyFile,'utf8').catch(()=>'')).trim();
  let changingOpenRouterKey=false;
  const openRouterKey=()=>savedKey||process.env.OPENROUTER_API_KEY||'';
  const adapters=creativeAdapters??createProviders({getKey:openRouterKey});
  const withPage=createPageChecker({address:()=>`http://127.0.0.1:${addr.port}`});
  const creative=createCreative({store,publish,adapters,seriesContext:series.contextForProject,backupRepair:async()=>{
    const backups=join(dir,'plan-repair-backups');
    await mkdir(backups,{recursive:true,mode:0o700});
    await store.backup(join(backups,randomUUID()+'.sqlite'));
  },drawReference:async(look,signal)=>Buffer.from(await withPage(signal,ask=>ask('reference',look)),'base64')});
  const stickLibrary=createStickLibrary({store,creative});
  const worlds=createWorlds({store});
  const artwork=createArtwork({store,media,publish});
  const sculta=createScultaObjects({store,media,creative,publish});
  const motion=createMotion({store,publish});
  const sound=createSound({store,media,publish});
  const timeline=createTimeline({store,publish});
  const publishKits=createPublish({store,publish,dir});
  let sequences;
  const sequenceProvider={has:(...a)=>sequences.has(...a),approvalStatus:(...a)=>sequences.approvalStatus(...a),exportSnapshot:(id,opts)=>sequences.exportSnapshot(id,opts),prepareExport:(id,opts)=>sequences.prepareExport(id,opts),exportVersion:(id,scene,opts)=>sequences.exportVersion(id,scene,null,opts?.fps),sameMaster:(id,scene,made)=>sequences.sameMaster(id,scene,made),approveComposition:(id,fps)=>sequences.approveComposition(id,fps),revokeComposition:id=>sequences.revokeComposition(id)};
  const gates=createGates({store,publish,creative,motion,timeline,sequences:sequenceProvider});
  const music=createMusic({store,media});
  const audioSources=createAudioSources({store,media,publish});
  let recognizer;
  let voiceEngines;
  const voiceUse=createDependencies({store,running:()=>voiceEngines?.running()});
  const voiceProfiles=createVoiceProfiles({store,dependencies:voiceUse.forProfile});
  const audioLibrary=createAudioLibrary({store,media,publish,dependencies:voiceUse.forFile});
  // Coverage is resolved from the approved plan at the time of each request, so the sequence service is reached lazily.
  const mediaCandidates=createMediaCandidates({store,media,resolveCoverageTarget:(projectId,fingerprint,mode)=>sequences.videoCoverageTarget(projectId,fingerprint,mode),resolveCoverage:(projectId,fingerprint,coverage)=>coverage==='keyframe'?sequences.keyframeCoverage(projectId,fingerprint,coverage):sequences.openingCoverage(projectId,fingerprint,coverage)});
  // CR-002: the machine-wide lock file is used by the real launchers only (machineLock), so tests keep their own locks.
  const heavyLock=createHeavyLock({store,lockDir:machineLock?lockDirectory():null});
  const resourceManager=createResourceManager({lock:heavyLock,profile:'one-heavy-job',maxEstimatedMemoryBytes:memoryPlanningLimit()});
  recognizer=recognizerOverride??createRecognizer({dir,store,publish,resourceManager});
  voiceEngines=createVoiceEngines({store,library:audioLibrary,profiles:voiceProfiles,media,lock:heavyLock,revokedReference:voiceUse.revokedReference,publish,home:join(dir,'engines','zonos3'),
    // Places an existing ZONOS3-Mini is looked for. Tests name their own places, so they never pick up the real one.
    searchRoots:process.env.NODE_TEST_CONTEXT?[]:[join(dir,'engines'),join(homedir(),'Desktop','WanderHub','voice-lab'),join(homedir(),'WanderHub','voice-lab'),join(homedir(),'voice-lab')],
    resourceManager,
    ...engineOptions});
  const engineManager=createEngineManager({store,dir,voiceEngines,recognizer,publish,voiceStudio:{baseUrl:remoteEnvironment.WANDERHUB_VOICESTUDIO_URL,...engineManagerOptions.voiceStudio},...engineManagerOptions});
  await engineManager.installer.recover();
  const voiceClones=createVoiceClones({store,library:audioLibrary,profiles:voiceProfiles,engines:voiceEngines,voiceStudio:engineManager.voiceStudio,media,publish});
  // Voice Cloning from an upload: the file is never kept, only a short sample in memory until the voice is made or the draft expires.
  const voiceStudioIntake=createVoiceStudioIntake({voiceStudio:engineManager.voiceStudio,profiles:voiceProfiles,library:audioLibrary,vox:voiceEngines.vox});
  const intakeJobs=createGlobalJobs({store,publish});
  void voiceStudioIntake.sweep();
  const intakeSweep=setInterval(()=>void voiceStudioIntake.sweep(),5*60_000);intakeSweep.unref();
  const enhancer=createEnhancer({store,library:audioLibrary,media,publish});
  const validation=createValidation({store,media,engines:voiceEngines,recognizer});
  const mixer=createMixer({store,library:audioLibrary,media,publish});
  const narrations=createNarrations({store,library:audioLibrary,profiles:voiceProfiles,engines:voiceEngines,voiceStudio:engineManager.voiceStudio,media,publish});
  const exporter=await createExporter({store,dir,media,publish,motion,sound,creative,timeline,renderer,lock:heavyLock,sequences:sequenceProvider,requireCheck:id=>autopilot.videoCheck.require(id)});
  const requirements=createRequirements({store,publish,artwork});
  const imagegen=createPictures({store,publish,requirements});
  const referenceUpload=createReferenceUpload({store,media,publish,requirements});
  sequences=createSequenceProduction({store,creative,imagegen,publish,media,lock:heavyLock,exporter,sources:audioSources,recognizer,cloneSpeech,voices:voiceProfiles,cloneVoices:createVoiceRouter({local:voiceEngines,profiles:voiceProfiles,studio:engineManager.voiceStudio})});
  const artworkReview=createArtworkReview({store,media,creative,sequences,requirements,imagegen,publish});
  const shotLook=createShotLook({store,creative,publish}),teaserPick=createTeaserPick({creative,sequences}),postWords=createPostWords({creative,store,sequences,creditsOf:id=>audioDiscovery.creditsOf(id,sequences.soundsUsed(id))});
  const autoMusic=createAutoMusic({store,media,music,creative,publish}),audioDiscovery=createAudioDiscovery({store,library:audioLibrary,autoMusic,creative,publish});
  const autopilot=createAutopilot({store,creative,sculta,sequences,shotLook,teaserPick,exporter,gates,autoMusic,publish,watermark:id=>exportMark(publishKits.watermark(id)),withPage});
  // What played when in a finished export, to say later at which scene viewers left.
  const exportShots=(project,job)=>{
    try{
      const row=get('SELECT p.manifest,j.options FROM export_plans p JOIN export_jobs j ON j.id=p.job_id WHERE j.id=? AND j.project_id=?',job,project),manifest=JSON.parse(row.manifest),o=manifest.options;
      return makeTimeline(manifest.scenes,o.fps,{lead:o.intro?.text?o.intro.seconds:0,tail:o.outro?.text?o.outro.seconds:0}).timeline.map((s,i)=>({title:s.teaser?'Teaser':s.sequence?.title??'Shot '+(i+1),start:s.start,seconds:s.seconds}));
    }catch{return [];}
  };
  const facebook=createFacebook({dir,store,origins:remoteAccess.origins,port:()=>addr.port,publish,jobs:intakeJobs,notice,exporter,kits:publishKits,facts:postWords.facts,shotsOf:exportShots,languageOf:id=>creative.read(id).config.language,timelineVersion:id=>timeline.read(id).version,creative,
    remoteLocked:req=>!remoteEnvironment.WANDERER_REMOTE_TOKEN?.trim()&&!trustedLocalRequest(req,addr.port),options:facebookOptions});
  store.exec(`CREATE TABLE IF NOT EXISTS scene_import_jobs(job_id TEXT PRIMARY KEY REFERENCES jobs(id));
    INSERT OR IGNORE INTO scene_import_jobs SELECT id FROM jobs WHERE stage IN ('Receiving file','Saving asset','Import failed','Import cancelled','Import interrupted')
      AND id NOT IN (SELECT job_id FROM sound_jobs);`);
  const getJob = id => get('SELECT * FROM jobs WHERE id=?',id);
  const transfers = createTransfers({store, dir, publish});
  const contentTransfers = createContentTransfers({store, dir, publish, isWriting:()=>workspaceWrites.size>0, verify:()=>bootstrap({strict:true})});
  const bootstrap = ({strict=false,project=null,req=null}={}) => {
    const {jobs,notices,unread,...creativeState}=creative.stats({strict,project});
    const artIds=artwork.jobIds(), soundIds=sound.jobIds(), exp=exporter.stats(), talk=replies.stats(), dna=storyDna.stats();
    return ({
    ...creativeState,
    recoveryRequired:contentTransfers.recoveryRequired(),
    needsRestart:contentTransfers.needsRestart(),
    motion:motion.list(),sound:sound.list(),exports:exp.items,timelines:timeline.list(),publish:publishKits.list(),facebook:facebook.status(req),gates:gates.list(),imagegen:{results:imagegen.stateResults(),requirements:requirements.list()},series:series.listAll(),
    library:artwork.list(),artLayers:artwork.layers(),autopilot:autopilot.list(),
    projects: all('SELECT * FROM projects ORDER BY updated DESC'),
    scenes: timeline.allScenes(),
    assets: all('SELECT * FROM assets ORDER BY created DESC'),
    jobs: [...jobs,...talk.jobs,...dna.jobs,...exp.jobs,...all('SELECT j.*,r.kind AS sequence_operation,i.job_id AS scene_import FROM jobs j LEFT JOIN sequence_job_requests r ON r.job_id=j.id LEFT JOIN scene_import_jobs i ON i.job_id=j.id ORDER BY j.created DESC LIMIT 150').map(j=>({...j,sequenceRetry:!!j.sequence_operation,importRetry:!!j.scene_import,localArtwork:artIds.has(j.id)||soundIds.has(j.id)}))].sort((a,b)=>b.created-a.created),
    notices: [...notices,...talk.notices,...dna.notices,...exp.notices,...all('SELECT * FROM notices ORDER BY created DESC LIMIT 100')].sort((a,b)=>b.created-a.created),
    unread: unread+talk.unread+dna.unread+exp.unread+get('SELECT count(*) AS count FROM notices WHERE seen=0').count,
  });};
  // Every open page asks for the state after every change. Pages that ask about the same moment share one answer.
  let answer = null;
  const replyState = async (req,res,project) => {
    const key = JSON.stringify([project,published,get('SELECT total_changes() AS n').n,facebook.status(req)]);
    if (answer?.key !== key || Date.now()-answer.at > 2000) {
      answer = {key, at:Date.now(), text:JSON.stringify(bootstrap({project,req})), zipped:null};
      const mine = answer;
      setTimeout(() => { if (answer === mine) answer = null; }, 2000).unref();
    }
    const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store',vary:'Accept-Encoding'};
    let body = answer.text;
    if (body.length > 4096 && acceptsGzip(req)) {
      // Compressed off the main thread, so voices, progress and other pages go on meanwhile.
      body = await (answer.zipped ??= promisify(gzip)(body, {level:4}));
      headers['content-encoding'] = 'gzip';
      headers['content-length'] = body.length;
    }
    if (res.destroyed) return;
    res.writeHead(200, headers);
    res.end(body);
  };
  let addr;
  let discovery,replies,outside,library,storyDna;
  let closing = false;
  let ready = false;

  async function receive(req,res,sceneId,url,slot=null,frame=null) {
    const scene = expect(get('SELECT * FROM scenes WHERE id=?',sceneId),'Scene');
    if(slot!==null)member(slot,slots,'sound track');
    const mime = member(req.headers['content-type'],frame?frameMimes:slot?['audio/wav','audio/mpeg']:allowed,'media type');
    const size = Number(req.headers['content-length']);
    if (!Number.isSafeInteger(size) || size<16 || size>MAX) throw new Fault(413,'Choose a file from 16 bytes to 128 MB.');
    if(frame&&size>32*1024*1024)throw new Fault(413,'A prepared frame must be at most 32 MB.');
    let name;
    try { name = decodeURIComponent(req.headers['x-file-name'] ?? ''); } catch { throw new Fault(400,'Invalid file name.'); }
    name = required(name,200,'file name');
    // Wording placed on a saved version of this frame travels with the finished picture, so it stays editable.
    let textLayer=null,textSource=null;
    const layerHeader=frame&&req.headers['x-text-layer'];
    if(layerHeader){
      if(layerHeader.length>12000)throw new Fault(413,'Shorten the wording on this picture.');
      try{textLayer=parseTextLayer(JSON.parse(decodeURIComponent(layerHeader)));}
      catch(e){throw new Fault(400,e instanceof SyntaxError||e instanceof URIError?'Invalid text layer.':e.message);}
      const row=get("SELECT meta FROM imagegen_results WHERE id=? AND project_id=? AND state!='discarded'",textLayer.source,scene.project_id);
      textSource=row&&JSON.parse(row.meta);
      if(textSource?.sequenceKey!==frame||textSource.textLayer)throw new Fault(409,'Add text to a saved version of this frame.');
    }
    if (get("SELECT id FROM jobs WHERE scene_id=? AND state='running'",scene.id))
      throw new Fault(409,'This scene already has an active import.');
    const retry = url.searchParams.get('retry');
    let job = randomUUID();
    if (retry&&(slot||frame))throw new Fault(400,'Retry an audio upload from the selected track.');
    if (retry) {
      const previous = expect(getJob(retry),'Job');
      if (previous.scene_id!==scene.id || !['failed','cancelled','interrupted'].includes(previous.state) || !get('SELECT job_id FROM scene_import_jobs WHERE job_id=?',retry) || previous.name!==name)
        throw new Fault(409,'Retry requires the original file for this scene.');
      job=retry;
      run("UPDATE jobs SET state='running',stage='Receiving file',done=0,total=?,created=?,updated=?,detail=NULL WHERE id=?",size,Date.now(),Date.now(),job);
    } else {
      tx(()=>{
        run('INSERT INTO jobs(id,scene_id,name,state,stage,done,total,created,updated,detail) VALUES (?,?,?,?,?,?,?,?,?,?)',job,scene.id,name,'running','Receiving file',0,size,Date.now(),Date.now(),null);
        if(slot)run('INSERT INTO sound_jobs VALUES (?)',job);
        else if(!frame)run('INSERT INTO scene_import_jobs VALUES (?)',job);
      });
    }
    const active = { cancelled:false, req };
    uploads.set(job,active);
    publish();
    const asset = randomUUID(), saved = join(media,asset);
    const tmp = saved+'.part';
    let fh, count=0, header=Buffer.alloc(0), checkpoint=0, committed=false;
    // A converted picture keeps its uploaded file as its own asset; the production picture is the PNG.
    let original=null, storedMime=mime, storedBytes=size, converted=false;
    try {
      fh = await open(tmp,'wx',0o600);
      for await (const chunk of req) {
        if (active.cancelled) throw new Fault(409,'Import cancelled.');
        count += chunk.length;
        if (count > size) throw new Fault(400,'Received unexpected file size.');
        if (header.length<256) header=Buffer.concat([header,chunk.subarray(0,256-header.length)]);
        for (let at=0; at<chunk.length;) {
          const {bytesWritten}=await fh.write(chunk,at,chunk.length-at);
          if (!bytesWritten) throw new Error('Incomplete disk write');
          at+=bytesWritten;
        }
        const now=Date.now();
        if (now-checkpoint>175) {
          run('UPDATE jobs SET done=?, updated=? WHERE id=?',count,now,job); publish(); checkpoint=now;
        }
      }
      if (count!==size || !validSignature(header,mime)) throw new Fault(415,'File is incomplete or does not match the selected media type.');
      run("UPDATE jobs SET stage='Saving asset', done=?, updated=? WHERE id=?",size,Date.now(),job); publish();
      await fh.sync(); await fh.close(); fh=undefined;
      await rename(tmp,saved);
      if (active.cancelled) throw new Fault(409,'Import cancelled.');
      let image=null,fullFrame=false;
      if(frame&&mime!=='image/png'){
        const originalId=randomUUID(), originalPath=join(media,originalId), derived=saved+'.derived.png';
        await rename(saved,originalPath);
        original={id:originalId,path:originalPath,mime,bytes:size};
        converted=true;
        await new Promise((resolve,reject)=>execFile(process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg',
          ['-nostdin','-v','error','-i',originalPath,'-frames:v','1','-f','image2','-c:v','png','-y',derived],{timeout:60_000},
          error=>error?reject(new Fault(422,'This picture could not be read. Export it again as a standard PNG, JPEG or WebP.')):resolve()));
        const source=(await probe(originalPath)).streams?.find(stream=>stream.codec_type==='video');
        await rename(derived,saved);
        const produced=validatePng(await readFile(saved));
        if(!source||produced.width!==source.width||produced.height!==source.height)
          throw new Fault(422,'The picture could not be converted without changing its size. Export it as a PNG and import again.');
        storedMime='image/png';
        storedBytes=(await stat(saved)).size;
      }
      if(frame){
        const bytes=await readFile(saved);
        try{image=validatePng(bytes);}catch(e){throw new Fault(415,'Invalid sequence PNG: '+e.message);}
        fullFrame=sequences.isFullFrame(scene.project_id,frame);
        if(fullFrame&&hasTransparency(bytes))
          throw new Fault(415,'Complete shot artwork must be opaque. Place this image on its background in an image editor, then import it again.');
        if(textLayer&&(!fullFrame||image.width!==textSource.width||image.height!==textSource.height))
          throw new Fault(415,'The text must be placed on the complete saved picture at its original size.');
      }
      tx(() => {
        const now = Date.now();
        if(original)run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',original.id,scene.id,'Original · '+name,original.mime,original.bytes,now);
        run('INSERT INTO assets (id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',asset,scene.id,name,storedMime,storedBytes,now);
        if(frame)run("INSERT INTO imagegen_results (id,job_id,scene_id,project_id,state,meta,created,requirement_id) VALUES (?,?,?,?,'candidate',?,?,NULL)",
          asset,job,scene.id,scene.project_id,JSON.stringify({model:'local-import',sequenceKey:frame,seconds:0,alpha:fullFrame?false:image.alpha,
            width:image.width,height:image.height,name,flags:[],rights:'Imported local production artwork. Review its license before publishing.',
            // A converted picture records what was uploaded and how it was converted. Nothing is cropped, scaled or rotated.
            ...(original?{original:{asset:original.id,mime:original.mime,bytes:original.bytes},normalization:{from:original.mime,to:'image/png',method:'decoded at the original size; no crop, scale or rotation',colorConversion:original.mime==='image/jpeg'?'YUV to RGB by the decoder':'none'}}:{}),
            // The picture underneath keeps its references and rights, so replacing them still marks this version outdated.
            ...(textLayer?{textLayer,source:{asset:textLayer.source},reference:textSource.reference??null,
              ...(textSource.fullFrame?{fullFrame:true,frameBaseKey:textSource.frameBaseKey}:{}),rights:textSource.rights}:{})}),now);
        else if(slot)sound.writeTrack(scene.id,slot,asset);
        else run('UPDATE scenes SET asset_id=? WHERE id=?',asset,scene.id);
        run('UPDATE projects SET updated=? WHERE id=?',now,scene.project_id);
        run("UPDATE jobs SET state='completed',stage='Saved',done=?,updated=? WHERE id=?",size,now,job);
        notice(job,frame?'Sequence frame imported':slot?'Sound imported':'Preview imported',`${name} is saved in ${scene.title}.`);
      });
      committed=true;
      publish();
      reply(res,201,{id:asset,job});
    } catch (err) {
      if (committed) throw err;
      if (converted) { await rm(saved,{force:true}).catch(()=>{}); if (original) await rm(original.path,{force:true}).catch(()=>{}); }
      const state=active.cancelled?'cancelled':req.aborted?'interrupted':'failed';
      const detail=active.cancelled?'Import cancelled. The previously saved preview was kept.'
        :req.aborted?'Connection interrupted. Select the same file to retry.':
          err instanceof Fault?err.message:'The file could not be saved. Check available disk space and try again.';
      tx(() => {
        run('UPDATE jobs SET state=?,stage=?,detail=?,updated=? WHERE id=?',state,'Import '+state,detail,Date.now(),job);
        notice(job,'Import '+state,detail);
      });
      publish();
      if (!res.destroyed) reply(res,state==='failed'?(err.status ?? 500):409,{error:detail,job});
    } finally {
      uploads.delete(job);
      await fh?.close().catch(() => {});
      await rm(tmp,{force:true}).catch(() => {});
      if (!committed) await rm(saved,{force:true}).catch(() => {});
    }
  }

  async function assetResponse(req,res,id) {
    // A project recording is served like an asset, so the player and the export use one address form.
    const a=get('SELECT * FROM assets WHERE id=?',id)??expect(audioSources.lookup(id),'Asset');
    return rangeResponse(req,res,join(media,a.id),a.mime);
  }
  async function rangeResponse(req,res,file,mime,downloadName=null) {
    const {size}=await stat(file);
    const baseHeaders={'content-type':mime,'accept-ranges':'bytes','cache-control':'private, max-age=3600',...(downloadName?{'content-disposition':`attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`}:{})};
    const range=req.headers.range;
    let startByte=0,endByte=size-1;
    if (range) {
      const parsed=/^bytes=(\d*)-(\d*)$/.exec(range);
      if (parsed?.[1]) {
        startByte=Number(parsed[1]); endByte=parsed[2]?Math.min(Number(parsed[2]),size-1):size-1;
      } else if (parsed?.[2]) startByte=Math.max(0,size-Number(parsed[2]));
      if (!parsed || (!parsed[1]&&!parsed[2]) || startByte>=size || endByte<startByte) {
        res.writeHead(416,{'content-range':`bytes */${size}`}); res.end(); return;
      }
    }
    const rangeHeaders=range?{'content-range':`bytes ${startByte}-${endByte}/${size}`}:{};
    res.writeHead(range?206:200,{...baseHeaders,...rangeHeaders,'content-length':endByte-startByte+1});
    if(req.method==='HEAD') return res.end();
    const fileStream=createReadStream(file,{start:startByte,end:endByte});
    fileStream.once('error',()=>res.destroy());
    res.once('close',()=>fileStream.destroy());
    fileStream.pipe(res);
  }

  async function dispatch(req,res) {
    if (!ready || closing) throw new Fault(503,'Studio is shutting down.');
    const access=requestAccess(req,addr.port,development,remoteAccess);
    if(access==='host')throw new Fault(403,'Use the local WanderHub address or a configured private HTTPS address.');
    if(await facebook.callback(req,res))return;
    if(await remoteLogin(req,res,addr.port))return;
    if(access==='origin')throw new Fault(403,'Request is not from WanderHub.');
    const url=new URL(req.url,'http://127.0.0.1');
    const p=url.pathname;
    const method=req.method;
    const call={req,res,url,p,method};
    // A half-undone import can pair old records with new files. Only status stays readable until a restart finishes it.
    if(contentTransfers.recoveryRequired()&&p.startsWith('/api/')&&!(['GET','HEAD'].includes(method)&&(['/api/state','/api/events','/api/transfers/history'].includes(p)||idRoute('transfers','/result').test(p))))throw new Fault(409,'Recovery is incomplete. A failed import could not be fully undone, so the workspace is locked. Free up disk space, then restart WanderHub to finish the recovery.');
    if(contentTransfers.needsRestart()&&!p.startsWith('/api/transfers/')&&!(['GET','HEAD'].includes(method)&&['/api/state','/api/events'].includes(p))&&p.startsWith('/api/'))throw new Fault(409,'Workspace restored. Restart WanderHub before continuing.');
    if(!['GET','HEAD'].includes(method)&&contentTransfers.busy()&&!p.startsWith('/api/transfers/')&&!new RegExp('^/api/jobs/'+uuid+'/cancel$').test(p))throw new Fault(409,'A content transfer is in progress. Wait before changing the workspace.');
    if(await transferRoutes(call,{contentTransfers,rangeResponse,transfers})!==next)return;
    if(p.startsWith('/api/facebook/')){
      const answer=await facebook.handle(req,url,()=>jsonBody(req,64_000));if(answer===undefined)throw new Fault(404,'Not found.');
      if(answer?.image){res.writeHead(200,{'content-type':answer.type,'content-length':answer.image.length,'cache-control':'private, max-age=3600','x-content-type-options':'nosniff'});return res.end(answer.image);}
      return reply(res,200,answer);
    }
    if(await storyRoutes(call,{discovery,replies,storyDna,outside,stickLibrary,library,worlds})!==next)return;
    if(await audioRoutes(call,{voiceProfiles,recognizer,voiceEngines,engineManager,addr,voiceStudioIntake,intakeJobs,publish,resourceManager,narrations,voiceClones,audioLibrary,audioDiscovery,
      validation,mixer,enhancer,rangeResponse,voiceUse,audioSources,sequences,music})!==next)return;
    if(await mediaRoutes(call,{sculta,mediaCandidates,publish,rangeResponse,get,all,facebook,music,audioSources,tx,store,run,dir,publishKits,media})!==next)return;
    if (method==='GET'&&p==='/api/state') return await replyState(req,res,new URL(req.url,'http://127.0.0.1').searchParams.get('project'));
    if (method==='GET'&&p==='/api/events') {
      res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache','connection':'keep-alive'});
      res.write('event: change\ndata: {}\n\n');
      streams.add(res);
      const keep=setInterval(()=>res.write(': heartbeat\n\n'),15_000);
      res.once('close',()=>{clearInterval(keep);streams.delete(res);});
      return;
    }
    if(await sceneRoutes(call,{series,exporter,timeline,rangeResponse,receive,sound,motion,artwork})!==next)return;
    if(method==='POST'&&p==='/api/ai/catalog'){
      const b=await jsonBody(req);
      return reply(res,200,{models:await creative.catalog(b.provider,true,b.test===true)});
    }
    if(method==='GET'&&p==='/api/ai/openrouter-key')
      return reply(res,200,{configured:!!openRouterKey(),source:savedKey?'saved':process.env.OPENROUTER_API_KEY?'environment':null});
    if(method==='POST'&&p==='/api/ai/openrouter-key'){
      const {key}=await jsonBody(req);
      if(changingOpenRouterKey)throw new Fault(409,'An OpenRouter credential change is already in progress.');
      changingOpenRouterKey=true;
      try{
        if(key===null){
          await rm(keyFile,{force:true});savedKey='';publish();
          return reply(res,200,{configured:!!openRouterKey(),source:process.env.OPENROUTER_API_KEY?'environment':null});
        }
        if(typeof key!=='string'||!/^sk-or-[!-~]{10,294}$/.test(key.trim()))throw new Fault(400,'Enter a regular OpenRouter API key (it starts with sk-or-).');
        const candidate=key.trim();
        // A temporary catalog outage does not invalidate an authenticated key.
        // Do not expose an unverified candidate to concurrent requests.
        await creative.verifyOpenRouterKey(candidate);
        const staged=keyFile+'.'+randomUUID()+'.part';
        try{
          await writeFile(staged,candidate+'\n',{mode:0o600,flag:'wx'});
          await rename(staged,keyFile);
        }catch(e){await rm(staged,{force:true}).catch(()=>{});throw e;}
        savedKey=candidate;publish();
        return reply(res,200,{configured:true,source:'saved'});
      }finally{changingOpenRouterKey=false;}
    }
    if(method==='POST'&&p==='/api/ai/signin'){const page=await creative.signIn((await jsonBody(req)).provider);return reply(res,202,{started:true,...(page?.url?{url:page.url}:{})});}
    if(method==='POST'&&p==='/api/ai/signin/finish'){const b=await jsonBody(req);await creative.finishSignIn(b.provider,b.code);return reply(res,200,{signedIn:true});}
    if(method==='POST'&&p==='/api/ai/routes')return reply(res,200,await creative.saveRoutes(await jsonBody(req)));
    if(method==='POST'&&p==='/api/ai/clear-limit'){
      const b=await jsonBody(req);creative.clearLimit(b.provider);return reply(res,200,{});
    }
    if(method==='GET'&&p==='/api/sculta-assets')return reply(res,200,sculta.assets());
    const scultaRoute=idRoute('projects','/sculta-objects(/([0-9a-f-]{36})/(generate|approve|save|use))?').exec(p);
    if(scultaRoute){
      const [,projectId,,objectId,operation]=scultaRoute;
      if(method==='GET'&&!operation)return reply(res,200,sculta.list(projectId));
      if(method==='POST'&&operation){
        if(autopilot.running(projectId))throw new Fault(409,'Pause Autopilot before editing object references.');
        const body=await jsonBody(req,2000);
        if(operation==='generate')return reply(res,202,sculta.start(projectId,objectId,body));
        if(operation==='approve')return reply(res,200,sculta.approve(projectId,objectId,body.modelId));
        if(operation==='save')return reply(res,200,sculta.save(projectId,objectId,body.modelId));
        if(operation==='use')return reply(res,200,sculta.link(projectId,objectId,body.assetId,body.referenceId));
      }
    }
    if(await sequenceRoutes(call,{sequences,publish,receive,autopilot,autoMusic,teaserPick,creative,shotLook,artworkReview})!==next)return;
    if(await projectRoutes(call,{sculta,all,run,tx,sequences,creative,publish,get,gates,publishKits,postWords,rangeResponse,receive,requirements,referenceUpload,imagegen,audioDiscovery,contentTransfers,
      transfers,replies,storyDna,artwork,sound,exporter,facebook,uploads,getJob,assetResponse})!==next)return;
    if (p.startsWith('/api/') || method!=='GET') throw new Fault(404,'Not found.');
    const dist=join(mainDir,'dist');
    const file=p==='/'?join(dist,'index.html'):resolve(dist,'.'+p);
    if (!file.startsWith(dist+sep) || !staticTypes[extname(file)]) throw new Fault(404,'Not found.');
    const info=await stat(file).catch(()=>null);
    if (!info?.isFile()) throw new Fault(404,'Run npm run build, or open the Vite development address.');
    // Files under /assets/ are named after their contents, so a browser can keep them; the page that names them is always rechecked.
    const headers={'content-type':staticTypes[extname(file)],vary:'Accept-Encoding',
      'cache-control':file.startsWith(join(dist,'assets')+sep)?'public, max-age=31536000, immutable':'no-cache',
      'content-security-policy':"default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"};
    if (acceptsGzip(req)) {
      const body=await compressedFile(file,info);
      res.writeHead(200,{...headers,'content-encoding':'gzip','content-length':body.length});
      return res.end(body);
    }
    res.writeHead(200,{...headers,'content-length':info.size});
    const fileStream=createReadStream(file);
    fileStream.once('error',()=>res.destroy());
    res.once('close',()=>fileStream.destroy());
    fileStream.pipe(res);
  }
  // A request has to arrive within a fixed time, except a package upload: that may take as long as it keeps arriving.
  function limitArrival(req,res,path){
    if(!req.socket)return;
    const upload=req.method==='POST'&&path==='/api/transfers/upload',began=Date.now();
    let seen=req.socket.bytesRead,moved=began;
    const timer=setInterval(()=>{
      if(req.complete){clearInterval(timer);return;}
      const now=Date.now(),read=req.socket.bytesRead;
      if(read!==seen){seen=read;moved=now;}
      if(upload?now-moved<requestLimits.idle:now-began<requestLimits.total)return;
      clearInterval(timer);
      const socket=req.socket;
      if(!res.headersSent){res.shouldKeepAlive=false;res.writeHead(408,{connection:'close'});res.end(()=>socket.destroy());}
      else socket.destroy();
    },requestLimits.check);
    timer.unref();res.once('close',()=>clearInterval(timer));
  }
  const server=createServer((req,res)=>{
    res.setHeader('x-content-type-options','nosniff');
    res.setHeader('referrer-policy','no-referrer');
    // A stopping server must not keep a connection for the next retry of a page that is still open, or it never finishes stopping.
    if (closing) res.shouldKeepAlive=false;
    res.once('finish',()=>{if(closing)setImmediate(()=>server.closeIdleConnections());});
    // Hold a write lease across body reads, uploads and every awaited mutation.
    // A transfer must not start while a previously admitted write can still commit.
    // This runs outside dispatch's error handling: a target such as `//` is not a URL, and a throw here would end the process.
    let path;
    try{path=new URL(req.url,'http://127.0.0.1').pathname;}
    catch{res.writeHead(400,{connection:'close'});res.end();return;}
    limitArrival(req,res,path);
    const transferRoute=['/api/transfers/export','/api/transfers/upload/start','/api/transfers/upload','/api/transfers/preview','/api/transfers/import'].includes(path);
    const write=path.startsWith('/api/')&&!['GET','HEAD'].includes(req.method)&&!transferRoute&&!new RegExp('^/api/jobs/'+uuid+'/cancel$').test(path);
    if(write)workspaceWrites.add(req);
    dispatch(req,res).catch(err=>{
      if (res.destroyed) return;
      if (res.headersSent) { res.destroy(); return; }
      if (!err.status) console.error('[WanderHub]',err.code ?? err.name);
      reply(res,err.status ?? 500,{error: err.status?err.message:'WanderHub could not complete the request.',...(err.status&&err.choices?{choices:err.choices}:{}),...(err.code==='signed-out'?{signedOut:true}:{})});
    }).finally(()=>workspaceWrites.delete(req));
  });
  // Node's own limit cannot tell an upload from anything else. limitArrival replaces it; the header timeout still applies.
  server.requestTimeout=0;
  try {
    await new Promise((ok,fail)=>{
      server.once('error',fail);
      server.listen(port,'127.0.0.1',()=>{server.removeListener('error',fail);addr=server.address();ok();});
    });
    for(const kind of ['sequence-landmarks','sequence-audio','sequence-prepare','imagegen'])heavyLock.releaseKind(kind);
    await retireGeneration(store,dir);
    discovery=await createDiscovery({store,dir});
    replies=createDiscoveryJobs({store,publish,conversations:discovery,creative,adapters});
    outside=createOutside({store,conversations:discovery});
    library=createLibrary({store,conversations:discovery});
    storyDna=await createStoryDna({store,dir,publish,creative,adapters,recognizer,lock:heavyLock,limits:audioLibrary.limits});
    tx(() => {
      for (const job of all("SELECT j.id,j.name,r.kind AS sequence_operation,i.job_id AS scene_import FROM jobs j LEFT JOIN sequence_job_requests r ON r.job_id=j.id LEFT JOIN scene_import_jobs i ON i.job_id=j.id WHERE j.state='running'")) {
        const detail=job.sequence_operation?'WanderHub stopped during this sequence operation. Completed work was kept; retry the saved operation.':
          job.scene_import?'WanderHub stopped before the file was saved. Select the same file to retry this import.':
          'WanderHub stopped during this operation. Open the affected workspace to start it again.';
        run("UPDATE jobs SET state='interrupted', stage='Interrupted', detail=?, updated=? WHERE id=?",detail,Date.now(),job.id);
        notice(job.id,job.scene_import?'Import interrupted':'Local operation interrupted',detail);
      }
    });
    await contentTransfers.recover();
    // Recover transfer journals before sweeping files, and retain imported unlinked media.
    for (const file of contentTransfers.recoveryRequired()?[]:await readdir(media)) {
      if (get('SELECT 1 FROM transfer_retained_files WHERE path=?','media/'+file))continue;
      if (new RegExp(`^${uuid}\\.part$`).test(file) || (new RegExp(`^${uuid}$`).test(file) && !get('SELECT id FROM assets WHERE id=?',file) && !mediaCandidates.isKnownFile(file) && !audioSources.isKnownFile(file) && !get('SELECT id FROM project_music WHERE id=?',file)))
        await rm(join(media,file),{force:true});
      else if (new RegExp(`^${uuid}\\.thumb\\.png$`).test(file) && !mediaCandidates.isKnownFile(file))
        await rm(join(media,file),{force:true});
    }
    creative.recover();
    replies.recover();
    storyDna.recover();
    if(!contentTransfers.recoveryRequired())await exporter.recover();
    facebook.recover();
    if(!contentTransfers.recoveryRequired())await shrinkHistory(store,dir);
    if(!contentTransfers.recoveryRequired())await sequences.warm(join(dir,'loudness.json'));
    ready=true;
  } catch (err) {
    if (server.listening) await new Promise(ok=>server.close(ok));
    await facebook.close();
    store.close();
    throw err;
  }
  return {
    port:addr.port,
    close: async () => {
      closing=true;clearInterval(intakeSweep);
      for (const res of streams) res.end();
      for (const active of uploads.values()) active.req.destroy();
      await new Promise((ok,fail)=>server.close(err=>err?fail(err):ok()));
      await autopilot.close();await sculta.close();await facebook.close();
      await Promise.all([contentTransfers.close(),transfers.close(),creative.close(),audioDiscovery.close(),replies?.close(),storyDna?.close(),artwork.close(),sound.close(),sequences.close(),exporter.close(),voiceEngines.close(),enhancer.close(),mixer.close(),audioLibrary.close()]);
      while (uploads.size) await new Promise(ok=>setTimeout(ok,10));
      store.close();
    },
  };
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  loadLocalEnvironment(join(mainDir,'.env'));
  const server=await start({port:readPort(process.env.WANDERER_PORT),development:process.argv.includes('--dev'),dir:process.env.WANDERER_DATA_DIR || undefined,machineLock:true});
  console.log(`WanderHub listening on http://127.0.0.1:${server.port}`);
  for (const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>void server.close());
}
