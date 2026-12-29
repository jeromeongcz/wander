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
import { gzip, gzipSync } from 'node:zlib';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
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
import { createPublish, THUMB_MAX } from './publish.mjs';
import { createFacebook } from './facebook/index.mjs';
import { exportMark } from '../shared/watermark.ts';
import { createGates } from './gates.mjs';
import { createHeavyLock } from './heavy-lock.mjs';
import { createMusic, MusicError } from './music.mjs';
import { createAudioSources, SourceError } from './audio-sources.mjs';
import { createRecognizer, RecognizerError } from './audio/recognizer.mjs';
import { createResourceManager, memoryPlanningLimit } from './engine-management/resource-manager.mjs';
import { createEngineManager } from './engine-management/index.mjs';
import { createVoiceProfiles, describeResources, AudioProductionError } from './audio-production/profiles.mjs';
import { createAudioLibrary, LibraryError } from './audio-production/library.mjs';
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
import { EngineError } from './audio-production/engines/zonos3.mjs';
import { createMediaCandidates, MediaCandidateError } from './media-candidates.mjs';
import { createPictures } from './references/pictures.mjs';
import {retireGeneration} from './retire-generation.mjs';
import {shrinkHistory} from './creative/saved-versions.mjs';
import { createDiscovery, DiscoveryError } from './discovery/conversations.mjs';
import { createDiscoveryJobs } from './discovery/jobs.mjs';
import { createOutside } from './discovery/outside.mjs';
import { createLibrary } from './discovery/library.mjs';
import { createStickLibrary } from './stick/library.mjs';
import { createStoryDna, StoryDnaError } from './story-dna/index.mjs';
import { openingMessage, readConfig } from './discovery/intelligent.mjs';
import { createRequirements } from './references/requirements.mjs';
import { createReferenceUpload } from './references/reference-upload.mjs';
import { createProviders } from './creative/providers.mjs';
import { createArtworkReview } from './creative/artwork-review.mjs';
import { createShotLook } from './creative/shot-look.mjs';
import { createTeaserPick } from './creative/teaser.mjs';
import { createPostWords } from './creative/post-words.mjs';
import { createAutoMusic } from './audio/auto-music.mjs';
import { createAutopilot } from './autopilot.mjs';
import { createPageChecker } from './page-checker.mjs';
import { formats, kinds } from '../shared/model.ts';

const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const idRoute = (base, tail = '') => new RegExp(`^/api/${base}/(${uuid})${tail}$`);
const MAX = 128 * 1024 * 1024;
const allowed = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'];
// Production frames take PNG, or JPEG and WebP that are converted to a PNG of the same size (Phase 3A).
const frameMimes = ['image/png', 'image/jpeg', 'image/webp'];
const mainDir = fileURLToPath(new URL('../../', import.meta.url));
const staticTypes = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
/** Let a refused upload's remaining bytes arrive (up to a cap), so the browser receives the refusal instead of a reset connection. */
const drain=(req,limit=16*1024*1024,ms=3000)=>new Promise(resolve=>{
  let seen=0;const finish=()=>{clearTimeout(timer);req.off('data',onData);req.off('end',finish);req.off('close',finish);resolve();};
  const onData=chunk=>{seen+=chunk.length;if(seen>=limit)finish();};
  const timer=setTimeout(finish,ms);req.on('data',onData);req.once('end',finish);req.once('close',finish);
});
class Fault extends Error { constructor(status, message) { super(message); this.status = status; } }
function required(value, limit, name) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit || /[\x00-\x1f]/.test(value))
    throw new Fault(400, `Enter a valid ${name} (1–${limit} characters).`);
  return value.trim();
}
function member(x, values, name) {
  if (!values.includes(x)) throw new Fault(400, `Choose a supported ${name}.`);
  return x;
}
function expect(row, name) {
  if (!row) throw new Fault(404, `${name} not found.`);
  return row;
}
/** A project's story idea may be long. Everything else in the request keeps the ordinary size limit. */
async function projectBody(req) {
  const body=await jsonBody(req,200_000);
  if(body&&typeof body==='object'&&Buffer.byteLength(JSON.stringify({...body,premise:undefined}))>16_384)throw new Fault(413,'Request is too large.');
  return body;
}
async function jsonBody(req,max=16_384) {
  if (req.headers['content-type'] !== 'application/json') throw new Fault(415, 'Expected JSON.');
  if (Number(req.headers['content-length']) > max) {req.resume();throw new Fault(413, 'Request is too large.');}
  let bytes = 0;
  const chunks = [];
  // Hard limit before allocating the request body.
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > max) throw new Fault(413, 'Request is too large.');
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new Fault(400, 'Invalid JSON.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Fault(400, 'Expected a JSON object.');
  return body;
}
async function rawBody(req,max){
  if(Number(req.headers['content-length'])>max){req.resume();throw new Fault(413,'The file is too large.');}
  let bytes=0;const chunks=[];
  for await(const chunk of req){bytes+=chunk.length;if(bytes>max)throw new Fault(413,'The file is too large.');chunks.push(chunk);}
  return Buffer.concat(chunks);
}
// WanderHub is also opened from a phone over a slow link: text goes compressed where the browser accepts it.
const acceptsGzip = req => /(^|,)\s*gzip\s*(,|;(?!\s*q=0(\.0*)?\s*(,|$))|$)/i.test(String(req?.headers['accept-encoding'] ?? ''));
function reply(res, status, value) {
  const headers = {'content-type':'application/json; charset=utf-8','cache-control':'no-store',vary:'Accept-Encoding'};
  let body = JSON.stringify(value);
  if (body !== undefined && body.length > 4096 && acceptsGzip(res.req)) {
    body = gzipSync(body, {level:4});
    headers['content-encoding'] = 'gzip';
    headers['content-length'] = body.length;
  }
  res.writeHead(status, headers);
  res.end(body);
}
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
  const artwork=createArtwork({store,media,publish});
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
  const autopilot=createAutopilot({store,creative,sequences,shotLook,teaserPick,exporter,gates,autoMusic,publish,watermark:id=>exportMark(publishKits.watermark(id)),withPage});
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
    // A half-undone import can pair old records with new files. Only status stays readable until a restart finishes it.
    if(contentTransfers.recoveryRequired()&&p.startsWith('/api/')&&!(['GET','HEAD'].includes(method)&&(['/api/state','/api/events','/api/transfers/history'].includes(p)||idRoute('transfers','/result').test(p))))throw new Fault(409,'Recovery is incomplete. A failed import could not be fully undone, so the workspace is locked. Free up disk space, then restart WanderHub to finish the recovery.');
    if(contentTransfers.needsRestart()&&!p.startsWith('/api/transfers/')&&!(['GET','HEAD'].includes(method)&&['/api/state','/api/events'].includes(p))&&p.startsWith('/api/'))throw new Fault(409,'Workspace restored. Restart WanderHub before continuing.');
    if(!['GET','HEAD'].includes(method)&&contentTransfers.busy()&&!p.startsWith('/api/transfers/')&&!new RegExp('^/api/jobs/'+uuid+'/cancel$').test(p))throw new Fault(409,'A content transfer is in progress. Wait before changing the workspace.');
    if(method==='GET'&&p==='/api/transfers/catalog')return reply(res,200,contentTransfers.catalog(url.searchParams.get('kind')));
    if(method==='POST'&&p==='/api/transfers/export')return reply(res,202,contentTransfers.export(await jsonBody(req,9_000_000)));
    if(method==='POST'&&p==='/api/transfers/upload/start')return reply(res,202,contentTransfers.reserveUpload(await jsonBody(req,2_000)));
    if(method==='POST'&&p==='/api/transfers/upload')return reply(res,202,await contentTransfers.upload(req,url.searchParams.get('jobId')??undefined));
    if(method==='POST'&&p==='/api/transfers/preview')return reply(res,202,contentTransfers.preview(await jsonBody(req,128_000)));
    if(method==='POST'&&p==='/api/transfers/import')return reply(res,202,contentTransfers.import(await jsonBody(req,128_000)));
    if(method==='GET'&&p==='/api/transfers/history')return reply(res,200,contentTransfers.history());
    if(method==='GET'&&p==='/api/transfers/safety')return reply(res,200,await contentTransfers.safetyCopies());
    if(method==='POST'&&p==='/api/transfers/safety/delete')return reply(res,200,await contentTransfers.deleteSafetyCopy(await jsonBody(req,2_000)));
    if(method==='GET'&&p==='/api/transfers/exports')return reply(res,200,await contentTransfers.savedExports());
    if(method==='POST'&&p==='/api/transfers/exports/delete')return reply(res,200,await contentTransfers.deleteSavedExport(await jsonBody(req,2_000)));
    const packageResult=idRoute('transfers','/result').exec(p);
    if(method==='GET'&&packageResult)return reply(res,200,contentTransfers.result(packageResult[1]));
    const packageDownload=idRoute('transfers','/download').exec(p);
    if(['GET','HEAD'].includes(method)&&packageDownload){res.setHeader('content-disposition','attachment; filename="WanderHub-'+packageDownload[1]+'.wanderhub"');return rangeResponse(req,res,contentTransfers.file(packageDownload[1]),'application/octet-stream');}
    if(method==='POST'&&p==='/api/transfers/inspect'){
      if(contentTransfers.busy()||contentTransfers.needsRestart())throw new Fault(409,'Wait for the transfer and any required restart before inspecting coverage.');
      return reply(res,202,transfers.start(await jsonBody(req,128_000)));
    }
    const transferReport=idRoute('transfers','/report').exec(p);
    if(method==='GET'&&transferReport)return reply(res,200,transfers.report(transferReport[1]));
    if(p.startsWith('/api/facebook/')){
      const answer=await facebook.handle(req,url,()=>jsonBody(req,64_000));if(answer===undefined)throw new Fault(404,'Not found.');
      if(answer?.image){res.writeHead(200,{'content-type':answer.type,'content-length':answer.image.length,'cache-control':'private, max-age=3600','x-content-type-options':'nosniff'});return res.end(answer.image);}
      return reply(res,200,answer);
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
    // Uploaded production media (Phase 1B): originals are kept; each upload is an unapproved candidate for one target.
    const mediaRoute=new RegExp(`^/api/projects/(${uuid})/media-candidates(?:/(${uuid})(?:/(file|thumbnail|approve|discard|retime|coverage-options|coverage))?)?$`).exec(p);
    if(mediaRoute){
      const [,projectId,candidateId,action]=mediaRoute;
      try{
        if(!candidateId&&method==='GET')return reply(res,200,mediaCandidates.list(projectId,url.searchParams.get('target')));
        if(!candidateId&&method==='POST'){
          let name;
          try{name=decodeURIComponent(req.headers['x-file-name']??'');}catch{throw new Fault(400,'Invalid file name.');}
          const saved=await mediaCandidates.upload(projectId,{targetText:url.searchParams.get('target'),coverage:url.searchParams.get('coverage'),keepAudio:url.searchParams.get('keepAudio')==='1',name,size:Number(req.headers['content-length']),contentType:req.headers['content-type'],stream:req});
          publish();
          return reply(res,201,saved);
        }
        if(candidateId&&!action&&method==='GET')return reply(res,200,mediaCandidates.get(projectId,candidateId));
        if(candidateId&&action==='file'&&method==='GET'){const file=mediaCandidates.file(projectId,candidateId);return rangeResponse(req,res,file.path,file.mime);}
        if(candidateId&&action==='thumbnail'&&method==='GET'){const thumb=await mediaCandidates.thumbnail(projectId,candidateId,{seconds:Number(url.searchParams.get('t')??0)});return rangeResponse(req,res,thumb.path,thumb.mime);}
        if(candidateId&&action==='approve'&&method==='POST'){const body=req.headers['content-type']==='application/json'?await jsonBody(req,2_000):null;const saved=mediaCandidates.approve(projectId,candidateId,{startSeconds:body?.startSeconds});publish();return reply(res,200,saved);}
        if(candidateId&&action==='discard'&&method==='POST'){const saved=mediaCandidates.discard(projectId,candidateId);publish();return reply(res,200,saved);}
        if(candidateId&&action==='coverage-options'&&method==='GET')return reply(res,200,mediaCandidates.coverageOptions(projectId,candidateId));
        if(candidateId&&action==='coverage'&&method==='POST'){const body=await jsonBody(req,2_000);const made=await mediaCandidates.derive(projectId,candidateId,{startSeconds:Number(body?.startSeconds),endSeconds:Number(body?.endSeconds),speed:Number(body?.speed),keepAudio:body?.keepAudio===true,coverageMode:body?.mode??''});publish();return reply(res,201,made);}
        if(candidateId&&action==='retime'&&method==='POST'){const body=await jsonBody(req,2_000);const made=await mediaCandidates.derive(projectId,candidateId,{startSeconds:Number(body?.startSeconds),endSeconds:Number(body?.endSeconds),speed:Number(body?.speed),keepAudio:body?.keepAudio===true});publish();return reply(res,201,made);}
      }catch(error){
        req.resume();
        if(error instanceof MediaCandidateError)throw new Fault(error.status,error.message);
        throw error;
      }
    }
    let deleteProject=idRoute('projects').exec(p);
    if(method==='DELETE'&&deleteProject){
      const id=deleteProject[1],project=expect(get('SELECT id FROM projects WHERE id=?',id),'Project');
      if(get('SELECT id FROM episodes WHERE project_id=?',id))throw new Fault(409,'Remove this episode from its Series before deleting the project.');
      const tables=all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").map(row=>row.name);
      const activeProjectJob=tables.some(table=>{
        const columns=all('PRAGMA table_info("'+table.replaceAll('"','""')+'")').map(column=>column.name);
        if(!columns.includes('project_id')||!columns.includes('state'))return false;
        return !!get(`SELECT 1 FROM "${table.replaceAll('\"','\"\"')}" WHERE project_id=? AND state IN ('running','queued','paused') LIMIT 1`,id);
      });
      if(activeProjectJob||facebook.usesProject(id)||get("SELECT id FROM jobs WHERE state IN ('running','queued') AND scene_id IN (SELECT id FROM scenes WHERE project_id=?) LIMIT 1",id))throw new Fault(409,'Wait for active project jobs to finish before deleting this project.');
      const references=new Map(tables.map(table=>[table,all('PRAGMA foreign_key_list("'+table.replaceAll('"','""')+'")')]));
      const musicIds=music.fileIdsFor(id),sourceIds=audioSources.fileIdsFor(id);
      const mediaIds=mediaCandidates.fileIdsFor(id);
      const exportIds=all('SELECT id FROM export_jobs WHERE project_id=?',id).map(row=>row.id);
      tx(()=>{
        store.exec('PRAGMA defer_foreign_keys=ON');
        run('DELETE FROM creative_rejected WHERE job IN (SELECT id FROM creative_jobs WHERE project_id=?)',id);
        run("UPDATE assets SET scene_id=NULL,project_id=NULL,owner='retained' WHERE scene_id IN (SELECT id FROM scenes WHERE project_id=?)",id);
        const removed=new Map();
        const processed=new Map();
        const pending=[{table:'projects',values:[id]}];
        while(pending.length){
          const parent=pending.shift();
          const seen=processed.get(parent.table)??new Set();
          const freshParent=parent.values.filter(value=>!seen.has(value));
          for(const value of freshParent)seen.add(value);processed.set(parent.table,seen);
          parent.values=freshParent;
          for(const child of tables){
            if(child==='assets')continue;
            for(const fk of references.get(child)??[]){
              if(fk.table!==parent.table||!parent.values.length)continue;
              const placeholders=parent.values.map(()=>'?').join(',');
              const childKey=all('PRAGMA table_info("'+child+'")').find(column=>column.pk)?.name||'rowid';
              const rows=all('SELECT rowid,"'+childKey+'" AS value FROM "'+child+'" WHERE "'+fk.from+'" IN ('+placeholders+')',...parent.values);
              if(!rows.length)continue;
              const rowids=removed.get(child)??new Set();
              for(const row of rows)rowids.add(row.rowid);
              removed.set(child,rowids);
              const values=rows.map(row=>row.value).filter(value=>value!=null);
              if(values.length)pending.push({table:child,values});
            }
          }
        }
        for(const [table,rowids] of [...removed].reverse()){
          if(table==='assets'||!rowids.size)continue;
          const ids=[...rowids];run('DELETE FROM "'+table+'" WHERE rowid IN ('+ids.map(()=>'?').join(',')+')',...ids);
        }
        run('DELETE FROM projects WHERE id=?',project.id);
      });
      await music.removeFiles(musicIds);
      await audioSources.removeFiles(sourceIds);
      await mediaCandidates.removeFiles(mediaIds);
      await Promise.all(exportIds.flatMap(job=>['.mp4','.srt'].map(ext=>rm(join(dir,'exports',job+ext),{force:true}))));
      await publishKits.removePicture(project.id);
      publish();return reply(res,200,{id});
    }
    let deleteAsset=idRoute('assets').exec(p);
    if(method==='DELETE'&&deleteAsset){
      const id=deleteAsset[1];expect(get('SELECT id FROM assets WHERE id=?',id),'Asset');
      // CR-009: artwork that an approved composition still holds cannot be deleted; the snapshot is JSON, so foreign keys do not see it.
      if(all('SELECT snapshot FROM sequence_compose_approvals WHERE snapshot IS NOT NULL').some(row=>row.snapshot.includes(id)))throw new Fault(409,'This artwork is part of an approved composition. Revoke or replace that composition before deleting it.');
      if(get('SELECT 1 FROM sequence_scene_versions WHERE instr(snapshot,?)>0 LIMIT 1',JSON.stringify(id)))throw new Fault(409,'This media is retained by an approved scene version. Keep the historical version or delete the owning project explicitly.');
      // Only the explicitly disposable records are removed. Unknown dependencies fail closed.
      // Keep this check and its mutations in one transaction: no awaited operation may separate them.
      tx(()=>{
        const asset=get('SELECT scene_id FROM assets WHERE id=?',id);
        const shared=all('SELECT s.title,p.title AS project FROM scenes s JOIN projects p ON p.id=s.project_id WHERE s.asset_id=? AND s.id IS NOT ?',id,asset.scene_id);
        if(shared.length)throw new Fault(409,'This file is used by '+shared.map(x=>'“'+x.title+'” in “'+x.project+'”').join(', ')+'. Replace those scene references before deleting it.');
        const saved=all('SELECT id,title,approved FROM library_entries WHERE asset_id=?',id);
        const approved=saved.filter(x=>x.approved!==null);
        if(approved.length)throw new Fault(409,'Approved Asset Library items are protected: '+approved.map(x=>'“'+x.title+'”').join(', ')+'. Keep their file and use the Library version workflow to replace them.');
        for(const item of saved){
          if(get('SELECT 1 FROM artwork_layers WHERE item_id=?',item.id)||get('SELECT 1 FROM library_entries WHERE parent_id=? AND asset_id!=?',item.id,id))
            throw new Fault(409,'The Asset Library item “'+item.title+'” is in use. Remove it from scenes and dependent Library versions before deleting its file.');
        }
        // Schema inspection detects dependencies; it never decides to cascade-delete them.
        const tables=all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
        const quote=name=>'"'+name.replaceAll('"','""')+'"';
        for(const {name} of tables){
          for(const fk of all('PRAGMA foreign_key_list('+quote(name)+')')){
            if(fk.table!=='assets'||['scenes','library_entries'].includes(name))continue;
            if(get('SELECT 1 FROM '+quote(name)+' WHERE '+quote(fk.from)+'=? LIMIT 1',id))
              throw new Fault(409,'This file is retained by '+name.replaceAll('_',' ')+'. Remove or replace it through that feature before deleting it.');
          }
        }
        run('UPDATE scenes SET asset_id=NULL WHERE id=? AND asset_id=?',asset.scene_id,id);
        // Same-file unapproved versions can reference one another; defer their FK check until all are removed.
        store.exec('PRAGMA defer_foreign_keys=ON');
        run('DELETE FROM library_entries WHERE asset_id=?',id);
        run('DELETE FROM assets WHERE id=?',id);
      });
      await rm(join(media,id),{force:true});publish();return reply(res,200,{id});
    }
    if (method==='GET'&&p==='/api/state') return await replyState(req,res,new URL(req.url,'http://127.0.0.1').searchParams.get('project'));
    if (method==='GET'&&p==='/api/events') {
      res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache','connection':'keep-alive'});
      res.write('event: change\ndata: {}\n\n');
      streams.add(res);
      const keep=setInterval(()=>res.write(': heartbeat\n\n'),15_000);
      res.once('close',()=>{clearInterval(keep);streams.delete(res);});
      return;
    }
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
    if(method==='POST'&&p==='/api/ai/signin'){await creative.signIn((await jsonBody(req)).provider);return reply(res,202,{started:true});}
    if(method==='POST'&&p==='/api/ai/routes')return reply(res,200,await creative.saveRoutes(await jsonBody(req)));
    if(method==='POST'&&p==='/api/ai/clear-limit'){
      const b=await jsonBody(req);creative.clearLimit(b.provider);return reply(res,200,{});
    }
    // Phase 3C: a shot's picture is an approved full-shot video (server side; the activation control waits for Phase 8 preview).
    // Phase 8 continuity: the boundaries of a shot's media, with review notes from the plan.
    const shotContinuity=new RegExp(`^/api/projects/(${uuid})/shots/([A-Za-z0-9_.:-]{1,160})/continuity$`).exec(p);
    if(shotContinuity&&method==='GET')return reply(res,200,sequences.continuityNotes(shotContinuity[1],shotContinuity[2]));
    // Phase 8 intervals: approved clips that own a keyframe's or the opening's interval of a shot.
    const shotIntervals=new RegExp(`^/api/projects/(${uuid})/shots/([A-Za-z0-9_.:-]{1,160})/source-intervals(/remove)?$`).exec(p);
    if(shotIntervals){
      const [,projectId,shotId,remove]=shotIntervals;
      if(method==='GET'&&!remove)return reply(res,200,{shotId,intervals:sequences.shotIntervals(projectId,shotId)});
      if(method==='POST'&&remove){const body=await jsonBody(req,2_000);const out=sequences.deactivateShotInterval(projectId,shotId,String(body?.candidateId??''));publish();return reply(res,200,out);}
      if(method==='POST'){const body=await jsonBody(req,2_000);const out=sequences.activateShotInterval(projectId,shotId,String(body?.candidateId??''),{replaceCoverage:body?.replaceCoverage===true});publish();return reply(res,200,out);}
    }
    const shotVideo=new RegExp(`^/api/projects/(${uuid})/shots/([A-Za-z0-9_.:-]{1,160})/source-video(/remove)?$`).exec(p);
    if(shotVideo){
      const [,projectId,shotId,remove]=shotVideo;
      if(method==='GET'&&!remove)return reply(res,200,sequences.shotVideo(projectId,shotId));
      if(method==='POST'&&remove){const removed=sequences.deactivateShotVideo(projectId,shotId);publish();return reply(res,200,removed);}
      if(method==='POST'&&!remove){const body=await jsonBody(req,2_000);const active=sequences.activateShotVideo(projectId,shotId,String(body?.candidateId??''),{replaceCoverage:body?.replaceCoverage===true});publish();return reply(res,200,active);}
    }
    const seqPrompt=idRoute('projects','/sequences/prompt/([0-9a-f]{32})').exec(p);
    if(method==='GET'&&seqPrompt)return reply(res,200,sequences.externalFramePrompt(seqPrompt[1],seqPrompt[2],url.searchParams.get('profile')??'universal'));
    const seqVideoPrompt=idRoute('projects','/sequences/video-prompt/([0-9a-f]{32})').exec(p);
    if(method==='GET'&&seqVideoPrompt)return reply(res,200,sequences.videoPrompt(seqVideoPrompt[1],seqVideoPrompt[2],url.searchParams.get('coverage'),url.searchParams.get('profile')??'universal-video'));
    const seqReferences=idRoute('projects','/sequences/references/([0-9a-f]{32})').exec(p);
    if(method==='GET'&&seqReferences)return reply(res,200,sequences.pictureReferences(seqReferences[1],seqReferences[2]));
    const seqImport=idRoute('projects','/sequences/import/([0-9a-f]{32})').exec(p);
    if(method==='POST'&&seqImport)return receive(req,res,sequences.frameDestination(seqImport[1],seqImport[2]),url,null,seqImport[2]);
    const seqHistory=idRoute('projects','/sequences/history/([0-9a-f]{32})').exec(p);
    if(method==='GET'&&seqHistory)return reply(res,200,sequences.candidateHistory(seqHistory[1],seqHistory[2],url.searchParams.get('before'),url.searchParams.getAll('skip')));
    const seqCompose=idRoute('projects','/sequences/composition').exec(p);
    if(method==='GET'&&seqCompose)return reply(res,200,sequences.composition(seqCompose[1],{fps:url.searchParams.has('fps')?Number(url.searchParams.get('fps')):undefined}));
    if(method==='POST'&&seqCompose)return reply(res,200,sequences.saveComposition(seqCompose[1],await jsonBody(req,160_000)));
    const autoRoute=idRoute('projects','/autopilot(/cancel|/pause|/recreate|/made)?').exec(p);
    if(autoRoute?.[2]==='/made'&&method==='GET')return reply(res,200,autopilot.made(autoRoute[1]));
    if(autoRoute&&method==='GET'&&(!autoRoute[2]||autoRoute[2]==='/recreate'))return reply(res,200,autopilot.estimate(autoRoute[1],!!autoRoute[2]));
    if(autoRoute?.[2]==='/recreate'&&method==='POST')return reply(res,202,autopilot.recreate(autoRoute[1],await jsonBody(req,1_000)));
    if(autoRoute&&method==='POST'&&autoRoute[2]!=='/made')return autoRoute[2]?reply(res,200,autopilot[autoRoute[2]==='/pause'?'pause':'cancel'](autoRoute[1])):reply(res,202,autopilot.start(autoRoute[1],await jsonBody(req,1_000)));
    if(method==='GET'&&p==='/api/music-tags')return reply(res,200,autoMusic.list());
    const fitRoute=idRoute('projects','/fit-voices').exec(p);
    if(method==='POST'&&fitRoute){await jsonBody(req,1_000);return reply(res,200,await autopilot.fitVoices(fitRoute[1]));}
    const trimRoute=idRoute('projects','/trim-silence').exec(p);
    if(method==='POST'&&trimRoute)return reply(res,200,autopilot.trimSilence(trimRoute[1],{preview:(await jsonBody(req,1_000))?.preview===true}));
    const tagRoute=idRoute('assets','/music').exec(p);
    if(method==='POST'&&tagRoute)return reply(res,200,autoMusic.tag(tagRoute[1],await jsonBody(req,2_000)));
    const videoCheck=idRoute('projects','/video-check').exec(p);
    if(videoCheck&&method==='GET')return reply(res,200,{kept:autopilot.videoCheck.kept(videoCheck[1])});
    if(videoCheck&&method==='POST'){
      const b=await jsonBody(req);if(b?.passed===undefined)return reply(res,200,{kept:autopilot.videoCheck.keep(videoCheck[1],b?.kept)});
      autopilot.videoCheck.pass(videoCheck[1],b.passed);return reply(res,200,{passed:true});
    }
    const teaserRoute=idRoute('projects','/teaser(/pick)?').exec(p);
    if(method==='GET'&&teaserRoute&&!teaserRoute[2])return reply(res,200,teaserPick.view(teaserRoute[1]));
    if(method==='POST'&&teaserRoute){const body=await jsonBody(req);if(teaserRoute[2])return reply(res,202,teaserPick.start(teaserRoute[1],body));sequences.setTeaser(teaserRoute[1],{shotId:body.shotId??null,picked:'person'});return reply(res,200,teaserPick.view(teaserRoute[1]));}
    const fixesRoute=idRoute('projects','/shot-fixes(/cancel|/undo)?').exec(p);
    if(fixesRoute&&method==='GET'&&!fixesRoute[2])return reply(res,200,autopilot.fixes.view(fixesRoute[1]));
    if(fixesRoute&&method==='POST'){
      const body=await jsonBody(req,80_000);if(fixesRoute[2]==='/cancel')return reply(res,200,autopilot.fixes.cancel(fixesRoute[1]));
      return fixesRoute[2]?reply(res,200,autopilot.fixes.undo(fixesRoute[1],body)):reply(res,202,autopilot.fixes.start(fixesRoute[1],body));
    }
    const narratorRoute=idRoute('projects','/narrator-sound(/sample)?').exec(p);
    if(narratorRoute&&method==='GET'&&!narratorRoute[2])return reply(res,200,sequences.narratorSound(narratorRoute[1]));
    if(narratorRoute&&method==='POST'){const body=await jsonBody(req,1_000);return reply(res,200,await (narratorRoute[2]?sequences.narratorSample:sequences.setNarratorSound)(narratorRoute[1],body));}
    const photoRoute=new RegExp(`^/api/projects/(${uuid})/reference-photos(?:/(${uuid}))?$`).exec(p);
    if(photoRoute){
      const stop=new AbortController();res.once('close',()=>stop.abort());
      if(method==='GET'&&photoRoute[2]){const {bytes,mime}=await creative.photos.file(photoRoute[1],photoRoute[2],'small',stop.signal);res.writeHead(200,{'content-type':mime,'content-length':bytes.length,'cache-control':'private, max-age=86400','x-content-type-options':'nosniff'});return res.end(bytes);}
      if(method==='GET')return reply(res,200,creative.photos.list(photoRoute[1],url.searchParams.get('target')));
      if(method==='POST'&&!photoRoute[2])return reply(res,200,await creative.photos.search(photoRoute[1],await jsonBody(req,2_000),stop.signal));
    }
    const lookRoute=idRoute('projects','/shot-look').exec(p);
    if(method==='GET'&&lookRoute)return reply(res,200,shotLook.list(lookRoute[1]));
    if(method==='POST'&&lookRoute)return reply(res,202,shotLook.start(lookRoute[1],await jsonBody(req,24_000_000)));
    const reviewRoute=idRoute('projects','/artwork-review').exec(p);
    if(method==='GET'&&reviewRoute)return reply(res,200,url.searchParams.has('saved')?artworkReview.reviews(reviewRoute[1]):artworkReview.list(reviewRoute[1]));
    if(method==='POST'&&reviewRoute)return reply(res,202,artworkReview.start(reviewRoute[1],await jsonBody(req,4_000)));
    const planningBudget=idRoute('projects','/sequences/planning-budget').exec(p);
    if(method==='GET'&&planningBudget)return reply(res,200,sequences.planningBudget(planningBudget[1],{shotId:url.searchParams.get('shotId')||undefined,sceneId:url.searchParams.get('sceneId')||undefined}));
    const effectProposal=idRoute('projects','/sequences/effects/proposals/([0-9a-f-]{36})').exec(p);
    if(method==='GET'&&effectProposal)return reply(res,200,creative.effectProposal(effectProposal[1],effectProposal[2]));
    const effectAction=idRoute('projects','/sequences/effects/(propose|apply|library|remove)').exec(p);
    if(method==='POST'&&effectAction){const body=await jsonBody(req,24_000);const projectId=effectAction[1],action=effectAction[2];
      if(action==='propose')return reply(res,202,creative.suggestEffects(projectId,body));
      if(action==='apply')return reply(res,200,sequences.applyEffectProposal(projectId,body));
      if(action==='library')return reply(res,200,sequences.applyLibraryEffect(projectId,body));
      return reply(res,200,sequences.removeEffect(projectId,body));
    }
    const seqRoute=idRoute('projects','/sequences').exec(p);
    if(method==='GET'&&seqRoute)return reply(res,200,sequences.inspect(seqRoute[1],{fps:url.searchParams.has('fps')?Number(url.searchParams.get('fps')):undefined}));
    const seqAction=idRoute('projects','/sequences/(prepare|approve-frames|audio|audio-restore|audio-accept|audio-discard|audio-fit|narration-words|voice-delivery|voice-audition|voice-profile|cue-direction|fix-timing|source-align|source-windows|source-apply|source-clear|audio-levels|audio-placement|audio-placement-remove|intro-audio|stick-sounds|stick-stage|artwork-style|audio-mix|caption-style|caption-cues|caption-fit|voice|voice-override|voice-upgrade|preview|confirm-shot-motion|approve-shots|approve-all-shots|adjust-motion|attach-layer|landmarks|disable-mouth|production-assets|output-rate|visual-review)').exec(p);
    if(method==='POST'&&seqAction){
      const body=await jsonBody(req,['approve-shots','approve-all-shots'].includes(seqAction[2])?104_000:16_384);
      if(seqAction[2]==='visual-review')return reply(res,200,sequences.saveVisualReview(seqAction[1],body));
      if(seqAction[2]==='production-assets')return reply(res,200,sequences.requiredReferenceList(seqAction[1],body));
      if(seqAction[2]==='confirm-shot-motion')return reply(res,200,sequences.confirmShotMotion(seqAction[1],body));
      if(seqAction[2]==='approve-all-shots')return reply(res,200,sequences.approveAllShots(seqAction[1],body));
      if(seqAction[2]==='approve-shots')return reply(res,200,sequences.approveShots(seqAction[1],body));
      if(seqAction[2]==='output-rate')return reply(res,200,sequences.setOutputRate(seqAction[1],body));
      if(seqAction[2]==='adjust-motion')return reply(res,200,sequences.adjustMotion(seqAction[1],body));
      if(seqAction[2]==='landmarks')return reply(res,202,sequences.analyzeLandmarks(seqAction[1],body));
      if(seqAction[2]==='disable-mouth')return reply(res,200,sequences.disableMouth(seqAction[1],body));
      if(seqAction[2]==='attach-layer')return reply(res,200,sequences.attachLayer(seqAction[1],body));
      if(seqAction[2]==='preview')return reply(res,200,await sequences.play(seqAction[1],body));
      if(seqAction[2]==='caption-style')return reply(res,200,sequences.saveCaptionStyle(seqAction[1],body));
      if(seqAction[2]==='caption-fit')return reply(res,200,sequences.fitCaptions(seqAction[1]));
      if(seqAction[2]==='caption-cues')return reply(res,200,sequences.saveCaptionCues(seqAction[1],body));
      if(seqAction[2]==='voice')return reply(res,200,sequences.setVoice(seqAction[1],body));
      if(seqAction[2]==='voice-override')return reply(res,200,sequences.setVoiceOverride(seqAction[1],body));
      if(seqAction[2]==='voice-upgrade')return reply(res,200,sequences.upgradeVoice(seqAction[1],body));
      if(seqAction[2]==='audio-restore')return reply(res,200,sequences.restoreAudio(seqAction[1],body));
      if(seqAction[2]==='audio-fit'){const out=await sequences.fitAudio(seqAction[1],body);return reply(res,out.total?202:200,out);}
      if(seqAction[2]==='narration-words'){const out=await sequences.narrationWords(seqAction[1],body);return reply(res,out.total?202:200,out);}
      if(seqAction[2]==='fix-timing')return reply(res,202,await sequences.fixTiming(seqAction[1],body));
      if(seqAction[2]==='source-align')return reply(res,202,await sequences.alignSource(seqAction[1],body));
      if(seqAction[2]==='source-windows')return reply(res,200,sequences.saveWindows(seqAction[1],body));
      if(seqAction[2]==='source-apply')return reply(res,202,await sequences.applyWindows(seqAction[1],body));
      if(seqAction[2]==='source-clear')return reply(res,200,sequences.clearWindows(seqAction[1],body));
      if(seqAction[2]==='voice-profile')return reply(res,200,sequences.setProfile(seqAction[1],body));
      if(seqAction[2]==='cue-direction')return reply(res,200,sequences.setDirection(seqAction[1],body));
      if(seqAction[2]==='audio-placement')return reply(res,200,sequences.savePlacement(seqAction[1],body));
      if(seqAction[2]==='intro-audio')return reply(res,200,sequences.saveIntro(seqAction[1],body));
      if(seqAction[2]==='audio-placement-remove')return reply(res,200,sequences.removePlacement(seqAction[1],body));
      if(seqAction[2]==='audio-levels')return reply(res,200,sequences.setLevel(seqAction[1],body));
      if(seqAction[2]==='artwork-style')return reply(res,200,sequences.restyle(seqAction[1],body));
      if(seqAction[2]==='stick-stage')return reply(res,200,sequences.setStickStage(seqAction[1],body));
      if(seqAction[2]==='stick-sounds')return reply(res,200,await sequences.setStickSound(seqAction[1],body));
      if(seqAction[2]==='voice-delivery')return reply(res,200,sequences.setDelivery(seqAction[1],body));
      if(seqAction[2]==='voice-audition'){const sample=await sequences.audition(seqAction[1],body);res.writeHead(200,{'content-type':'audio/wav','content-length':sample.bytes.length,'cache-control':'no-store'});return res.end(sample.bytes);}
      if(seqAction[2]==='audio-accept')return reply(res,200,sequences.acceptAudio(seqAction[1],body));
      if(seqAction[2]==='audio-discard')return reply(res,200,sequences.discardAudio(seqAction[1],body));
      if(seqAction[2]==='audio-mix')return reply(res,200,sequences.saveAudioMix(seqAction[1],body));
      if(seqAction[2]==='audio')return reply(res,202,await sequences.prepareAudio(seqAction[1],body));
      return seqAction[2]==='prepare'?reply(res,202,sequences.prepare(seqAction[1],body)):reply(res,200,sequences.approveFrames(seqAction[1],body));
    }

    const scopedRepairRoute=idRoute('projects','/creative/scoped-production-repair').exec(p);
    if(method==='POST'&&scopedRepairRoute){
      const body=await jsonBody(req,16_000);
      return reply(res,body.operation==='start'?202:200,await creative.scopedProductionRepair(scopedRepairRoute[1],body));
    }
    const planning=idRoute('projects','/creative/(config|draft|generate|approve|approve-script|approve-scene|unlock-script|confirm-scene-plan|confirm-scene-plans|unlock|restore|production-repair|timing-repair|speech-rebalance|restore-receipts)').exec(p);
    if(method==='POST'&&planning){
      // A plan carries its drawn places, and one place with its reference view can be 1.3 MB.
      const [,id,op]=planning;const b=await jsonBody(req,op==='draft'?24_000_000:40_000);
      const map={config:'saveConfig',draft:'saveDraft',generate:'generate',approve:'approve','approve-script':'approveScript','approve-scene':'approveScene','unlock-script':'unlockScript','confirm-scene-plan':'confirmScenePlan','confirm-scene-plans':'confirmScenePlans',unlock:'unlock',restore:'restore','production-repair':'productionRepair','timing-repair':'timingRepair','speech-rebalance':'speechRebalance','restore-receipts':'restoreReceipts'};
      return reply(res,op==='generate'?202:200,await creative[map[op]](id,b));
    }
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
      if(audioDiscovery.cancel(match[1])||contentTransfers.cancel(match[1])||transfers.cancel(match[1])||sequences.cancel(match[1])||creative.cancel(match[1])||replies.cancel(match[1])||storyDna.cancel(match[1])||artwork.cancel(match[1])||sound.cancel(match[1])||exporter.cancel(match[1])||facebook.cancel(match[1])) return reply(res,202,{});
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
      reply(res,err.status ?? 500,{error: err.status?err.message:'WanderHub could not complete the request.',...(err.status&&err.choices?{choices:err.choices}:{})});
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
      await autopilot.close();await facebook.close();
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
