import {createHash,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {lstat,mkdir,readFile,realpath,rename,rm,writeFile} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGlobalJobs} from '../audio-production/jobs.mjs';
import {inspectArtifact} from '../engine-management/integrity.mjs';
import {validatePng} from '../images/png.mjs';
import {SAM2_CATALOG} from './sam2-catalog.mjs';
import {CreativeError} from '../creative/providers.mjs';
import {cleanEnvironment} from '../platform.mjs';
import {mapSam2WslInput,WSL_PYTHON,wslArgs} from './sam2-wsl.mjs';
import {SAM2_UPSTREAM} from './sam2-catalog.mjs';

const worker=fileURLToPath(new URL('./sam2-worker.py',import.meta.url));
const fail=(status,message)=>{throw new CreativeError(status,message,'validation');};
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
// Planned shots use 32 hexadecimal characters; older/manual shots may use UUIDs.
const shotIdentifier=value=>uuid(value)||(typeof value==='string'&&/^[0-9a-f]{32}$/i.test(value));
const within=(root,path)=>{const rel=resolve(path).slice(resolve(root).length);return rel===''||rel.startsWith(sep);};

export function runSam2Worker(input,{command=process.platform==='win32'?'python':'python3',args=[worker],timeoutMs=8*60_000,spawnProcess=spawn}={}){
  return new Promise((resolvePromise,reject)=>{
    const child=spawnProcess(command,args,{stdio:['pipe','pipe','pipe'],windowsHide:true,env:cleanEnvironment()});
    let out='',err='',failure=null,settled=false,killTimer;
    const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);clearTimeout(killTimer);error?reject(error):resolvePromise(value);};
    // Keep the resource lease until close confirms the worker has stopped.
    const stop=error=>{if(failure)return;failure=error;child.kill();killTimer=setTimeout(()=>child.kill('SIGKILL'),5_000);killTimer.unref?.();};
    const timer=setTimeout(()=>stop(new Error('SAM 2 segmentation timed out.')),timeoutMs);
    child.stdout.on('data',chunk=>{if(failure)return;out+=chunk.toString();if(out.length>32_000)stop(new Error('SAM 2 worker returned too much output.'));});
    child.stderr.on('data',chunk=>{err+=chunk.toString();if(err.length>8_000)err=err.slice(-8_000);});
    child.once('error',error=>{failure??=new Error('Could not start the local SAM 2 runtime: '+error.message.slice(0,200));});
    child.once('close',code=>{
      if(failure)return finish(failure);
      if(code!==0)return finish(new Error((err.trim()||'SAM 2 returned an error.').slice(0,500)));
      try{finish(null,JSON.parse(out.trim().split('\n').at(-1)));}catch{finish(new Error('SAM 2 returned invalid result metadata.'));}
    });
    child.stdin.on('error',()=>{/* close reports worker failure */});
    child.stdin.end(JSON.stringify(input));
  });
}

export async function runSam2WslWorker(input, runtime, runWsl){
  if(input.device!=='cpu')throw new Error('The SAM 2 WSL runtime supports CPU only. Select CPU explicitly.');
  const mapped=await mapSam2WslInput(input,runtime.distro,worker,runWsl);
  return runSam2Worker(mapped.input,{command:'wsl.exe',args:wslArgs(runtime.distro,
    ['python3','-c',WSL_PYTHON,runtime.id,SAM2_UPSTREAM.revision,mapped.worker])});
}

/** SAM output is stored as a new pending asset. Source media and approved artwork are never overwritten. */
export function createSam2Subjects({store,dir,media,installations,resourceManager,publish=()=>{},shotsFor,videoForShot,extractVideoFrames,validMaskSource,maskFrameTimes,changed=()=>{},runtimePython=()=>null,runtimeWsl=()=>null,runtimeNative=()=>null,runWsl,runner=input=>process.platform==='win32'&&runtimeWsl()?runSam2WslWorker(input,runtimeWsl(),runWsl):runSam2Worker(input,{command:runtimePython()??'python3'}),catalog=SAM2_CATALOG}={}){
  const {all,get,run,tx}=store,jobs=createGlobalJobs({store,publish}),workRoot=join(media,'sam2-work');
  function checkPlatform(){
    if(['darwin','linux'].includes(process.platform))return;
    if(process.platform!=='win32'||(!runtimeWsl()&&!runtimeNative()))fail(409,'Set up a SAM 2 Windows runtime in Production settings first.');
  }
  function checkDevice(device){
    if(!['cpu','mps','cuda'].includes(device))fail(400,'Choose CPU, Metal or CUDA explicitly; SAM 2 will not switch devices automatically.');
    if(process.platform==='win32'&&device!=='cpu'&&!(device==='cuda'&&runtimeNative()?.device==='cuda'))
      fail(400,'This Windows runtime does not support the selected device. Choose CPU or install the native CUDA runtime explicitly.');
  }
  store.exec(`CREATE TABLE IF NOT EXISTS sequence_subject_masks(
    project_id TEXT NOT NULL REFERENCES projects(id), mask_id TEXT NOT NULL, shot_id TEXT NOT NULL,
    source_asset_id TEXT NOT NULL REFERENCES assets(id), mask_asset_id TEXT NOT NULL REFERENCES assets(id),
    model_id TEXT NOT NULL, model_version TEXT NOT NULL, device TEXT NOT NULL, score REAL NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected')), review TEXT NOT NULL DEFAULT '',
    created INTEGER NOT NULL, reviewed INTEGER, tracking_id TEXT, track_time REAL, source_video_id TEXT,
    PRIMARY KEY(project_id,mask_id)
  )`);
  const maskColumns=store.all('PRAGMA table_info(sequence_subject_masks)');
  if(!maskColumns.some(row=>row.name==='tracking_id'))store.exec('ALTER TABLE sequence_subject_masks ADD COLUMN tracking_id TEXT');
  if(!maskColumns.some(row=>row.name==='track_time'))store.exec('ALTER TABLE sequence_subject_masks ADD COLUMN track_time REAL');
  if(!maskColumns.some(row=>row.name==='source_video_id'))store.exec('ALTER TABLE sequence_subject_masks ADD COLUMN source_video_id TEXT');
  const list=(projectId,shotId=null)=>all(`SELECT m.mask_id AS id,m.shot_id AS shotId,m.source_asset_id AS sourceAssetId,
    m.mask_asset_id AS maskAssetId,m.model_id AS modelId,m.model_version AS modelVersion,m.device,m.score,m.status,m.review,m.created,m.reviewed,m.tracking_id AS trackingId,m.track_time AS trackTime,m.source_video_id AS sourceVideoId,
    a.name AS maskName FROM sequence_subject_masks m JOIN assets a ON a.id=m.mask_asset_id WHERE m.project_id=? ${shotId?'AND m.shot_id=?':''} ORDER BY m.created DESC`,...(shotId?[projectId,shotId]:[projectId]));
  async function segment(projectId,body,existingJobId=null){
    checkPlatform();
    const {shotId,sourceAssetId,modelId,device,points}=body??{};
    if(!shotIdentifier(shotId)||!uuid(sourceAssetId))fail(400,'Choose a shot and source image from this project.');
    const shots=shotsFor(projectId),shot=shots.find(row=>row.id===shotId);if(!shot)fail(404,'Shot not found in this project.');
    checkDevice(device);
    if(!Array.isArray(points)||points.length<1||points.length>24||points.some(p=>!p||!['include','exclude'].includes(p.label)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1))fail(400,'Add 1–24 include or exclude points within the image.');
    const entry=catalog.find(item=>item.id===modelId);if(!entry)fail(400,'Choose a supported SAM 2.1 checkpoint.');
    const installation=installations.list(modelId).find(row=>row.installed_version===entry.supportedVersions[0]&&row.state!=='uninstalled');
    if(!installation?.actual_path||installation.ownership!=='managed')fail(409,'Install this SAM 2.1 checkpoint from the local model manager first.');
    if(installation.integrity_status!=='verified')fail(409,'The SAM 2.1 checkpoint is not verified. Repair or reinstall it before use.');
    const managedRoot=await realpath(join(dir,'managed-models')).catch(()=>null),modelLink=await lstat(installation.actual_path).catch(()=>null);
    const modelPath=await realpath(installation.actual_path).catch(()=>null);
    if(!managedRoot||!modelLink?.isFile()||modelLink.isSymbolicLink()||!modelPath||!within(managedRoot,modelPath))fail(409,'The managed SAM 2 checkpoint is missing or outside WanderHub’s model folder.');
    const source=all(`SELECT a.id,a.scene_id,a.mime,a.bytes,s.project_id FROM assets a JOIN scenes s ON s.id=a.scene_id WHERE a.id=? AND s.project_id=?`,sourceAssetId,projectId)[0];
    if(!source)fail(404,'The source image is not owned by this project.');
    if(validMaskSource&&!validMaskSource(projectId,shotId,sourceAssetId))fail(409,'Choose active approved artwork for this shot.');
    if(!['image/png','image/jpeg','image/webp'].includes(source.mime)||source.bytes>32*1024*1024)fail(415,'Choose an image under 32 MB.');
    const sourcePath=join(media,sourceAssetId),sourceInfo=await lstat(sourcePath).catch(()=>null);
    if(!sourceInfo?.isFile()||sourceInfo.isSymbolicLink())fail(409,'The source image is missing or unsafe.');
    const modelInfo=await inspectArtifact(modelPath,entry.artifact);
    if(!modelInfo.valid)fail(409,'The installed SAM 2.1 checkpoint failed its integrity check.');
    const owner=randomUUID(),lease=resourceManager.acquire('sam2-segmentation',owner);
    if(!lease.acquired)fail(409,'Another heavy inference or media job is running. Wait for it to finish.');
    const jobId=existingJobId??jobs.startJob('Segment subject with SAM 2','Preparing local image segmentation',null),maskId=randomUUID(),assetId=randomUUID(),work=join(workRoot,owner),output=join(work,'mask.png'),temp=join(work,'mask.promote');
    try{
      await mkdir(work,{recursive:true,mode:0o700});
      jobs.stageJob(jobId,'Running SAM 2 image segmentation',null,null);
      const config=modelId.endsWith('tiny')?'configs/sam2.1/sam2.1_hiera_t.yaml':modelId.endsWith('small')?'configs/sam2.1/sam2.1_hiera_s.yaml':'configs/sam2.1/sam2.1_hiera_l.yaml';
      const result=await runner({image:sourcePath,output,checkpoint:modelPath,config,device,points});
      const bytes=await readFile(output),mask=validatePng(bytes,{maxBytes:32*1024*1024,maxPixels:16_000_000,maxSide:4096});
      if(mask.width!==result.width||mask.height!==result.height)fail(422,'SAM 2 mask dimensions do not match the source image.');
      await mkdir(media,{recursive:true,mode:0o700});await rename(output,temp);await rename(temp,join(media,assetId));
      const now=Date.now();
      try{tx(()=>{
        run('INSERT INTO assets(id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',assetId,source.scene_id,'SAM 2 pending mask · '+shot.title,'image/png',bytes.length,now);
        run(`INSERT INTO sequence_subject_masks(project_id,mask_id,shot_id,source_asset_id,mask_asset_id,model_id,model_version,device,score,status,review,created,reviewed)
          VALUES (?,?,?,?,?,?,?,?,?,'pending','',?,NULL)`,projectId,maskId,shotId,sourceAssetId,assetId,modelId,entry.supportedVersions[0],device,result.score,now);
        run('UPDATE projects SET updated=? WHERE id=?',now,projectId);
      });}catch(error){await rm(join(media,assetId),{force:true});throw error;}
      jobs.endJob(jobId,'completed','Mask pending review',null,1);publish();
      return {jobId,mask:{id:maskId,shotId,sourceAssetId,maskAssetId:assetId,modelId,modelVersion:entry.supportedVersions[0],device,score:result.score,status:'pending',width:mask.width,height:mask.height}};
    }catch(error){jobs.endJob(jobId,'failed','SAM 2 segmentation failed',String(error.message??'SAM 2 failed.').slice(0,300));throw error;}
    finally{await rm(work,{recursive:true,force:true}).catch(()=>{});resourceManager.release(owner);}
  }
  /** Track a prompted subject through an ordered set of saved shot images using SAM2's video predictor. */
  async function track(projectId,body,existingJobId=null){
    checkPlatform();
    const {shotId,sourceAssetIds,anchorIndex,modelId,device,points}=body??{};
    if(!shotIdentifier(shotId)||!Array.isArray(sourceAssetIds)||sourceAssetIds.length<2||sourceAssetIds.length>24||sourceAssetIds.some(id=>!uuid(id))||new Set(sourceAssetIds).size!==sourceAssetIds.length)fail(400,'Choose 2–24 distinct saved images in this shot, in timeline order.');
    const shots=shotsFor(projectId),shot=shots.find(row=>row.id===shotId);if(!shot)fail(404,'Shot not found in this project.');
    if(!Number.isSafeInteger(anchorIndex)||anchorIndex<0||anchorIndex>=sourceAssetIds.length)fail(400,'Choose a valid tracking anchor frame.');
    checkDevice(device);
    if(!Array.isArray(points)||points.length<1||points.length>24||points.some(p=>!p||!['include','exclude'].includes(p.label)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1))fail(400,'Add 1–24 include or exclude points within the image.');
    const entry=catalog.find(item=>item.id===modelId);if(!entry)fail(400,'Choose a supported SAM 2.1 checkpoint.');
    const installation=installations.list(modelId).find(row=>row.installed_version===entry.supportedVersions[0]&&row.state!=='uninstalled');
    if(!installation?.actual_path||installation.ownership!=='managed'||installation.integrity_status!=='verified')fail(409,'Install and verify this WanderHub-managed SAM 2.1 checkpoint first.');
    const managedRoot=await realpath(join(dir,'managed-models')).catch(()=>null),modelLink=await lstat(installation.actual_path).catch(()=>null),modelPath=await realpath(installation.actual_path).catch(()=>null);
    if(!managedRoot||!modelLink?.isFile()||modelLink.isSymbolicLink()||!modelPath||!within(managedRoot,modelPath))fail(409,'The managed SAM 2 checkpoint is missing or outside WanderHub’s model folder.');
    const placeholders=sourceAssetIds.map(()=>'?').join(','),sources=all(`SELECT a.id,a.scene_id,a.mime,a.bytes,s.project_id FROM assets a JOIN scenes s ON s.id=a.scene_id WHERE a.id IN (${placeholders}) AND s.project_id=?`,...sourceAssetIds,projectId);
    if(sources.length!==sourceAssetIds.length||sources.some(row=>row.scene_id!==sources[0].scene_id||!['image/png','image/jpeg','image/webp'].includes(row.mime)||row.bytes>32*1024*1024))fail(404,'Choose image frames under 32 MB from a single scene in this project.');
    if(validMaskSource&&sourceAssetIds.some(id=>!validMaskSource(projectId,shotId,id)))fail(409,'Choose active approved artwork for this shot.');
    const times=maskFrameTimes?maskFrameTimes(projectId,shotId,sourceAssetIds):sourceAssetIds.map((_,i)=>shot.seconds*i/sourceAssetIds.length);
    const order=new Map(sourceAssetIds.map((id,i)=>[id,i]));sources.sort((a,b)=>order.get(a.id)-order.get(b.id));
    const framePaths=[];
    for(const source of sources){const path=join(media,source.id),info=await lstat(path).catch(()=>null);if(!info?.isFile()||info.isSymbolicLink())fail(409,'A selected tracking frame is missing or unsafe.');framePaths.push(path);}
    if(!Number.isFinite(shot.seconds)||shot.seconds<=0)fail(400,'The selected shot has no valid duration.');
    const modelInfo=await inspectArtifact(modelPath,entry.artifact);if(!modelInfo.valid)fail(409,'The installed SAM 2.1 checkpoint failed its integrity check.');
    const owner=randomUUID(),lease=resourceManager.acquire('sam2-video-tracking',owner);if(!lease.acquired)fail(409,'Another heavy inference or media job is running. Wait for it to finish.');
    const jobId=existingJobId??jobs.startJob('Track subject with SAM 2','Preparing local video tracking',null),trackingId=randomUUID(),work=join(workRoot,owner),framesDir=join(work,'frames'),outputDir=join(work,'masks');
    try{
      await mkdir(framesDir,{recursive:true,mode:0o700});await mkdir(outputDir,{recursive:true,mode:0o700});
      // SAM2's video predictor consumes a numbered image sequence. Encode the selected saved states as a local sequence;
      // no source assets are modified and no untrusted video path is passed to the model worker.
      jobs.stageJob(jobId,'Running SAM 2 video object tracking',null,null);
      const config=modelId.endsWith('tiny')?'configs/sam2.1/sam2.1_hiera_t.yaml':modelId.endsWith('small')?'configs/sam2.1/sam2.1_hiera_s.yaml':'configs/sam2.1/sam2.1_hiera_l.yaml';
      const result=await runner({mode:'track',sourceFrames:framePaths,framesDir,outputDir,checkpoint:modelPath,config,device,points,anchorIndex});
      if(!Array.isArray(result.frames)||result.frames.length!==sourceAssetIds.length)fail(422,'SAM 2 did not return one tracked mask for every selected frame.');
      const created=[],promoted=[],now=Date.now();
      for(let i=0;i<result.frames.length;i++){
        const item=result.frames[i],bytes=await readFile(join(outputDir,`${String(i).padStart(5,'0')}.png`)),mask=validatePng(bytes,{maxBytes:32*1024*1024,maxPixels:16_000_000,maxSide:4096});
        if(!Number.isFinite(item.score)||item.score<0||item.score>1)fail(422,'SAM 2 returned an invalid tracking confidence.');
        created.push({id:randomUUID(),shotId,sourceAssetId:sourceAssetIds[i],maskAssetId:randomUUID(),modelId,modelVersion:entry.supportedVersions[0],device,score:item.score,status:'pending',trackingId,trackTime:times[i],bytes:bytes.length,stagedPath:join(outputDir,`${String(i).padStart(5,'0')}.png`)});
      }
      try{
        for(const mask of created){const target=join(media,mask.maskAssetId);await rename(mask.stagedPath,target);promoted.push(target);}
        tx(()=>{
          for(const [i,mask]of created.entries()){
            run('INSERT INTO assets(id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',mask.maskAssetId,sources[0].scene_id,`SAM 2 pending tracked mask ${i+1} · ${shot.title}`,'image/png',mask.bytes,now+i);
            run(`INSERT INTO sequence_subject_masks(project_id,mask_id,shot_id,source_asset_id,mask_asset_id,model_id,model_version,device,score,status,review,created,reviewed,tracking_id,track_time)
              VALUES (?,?,?,?,?,?,?,?,?,'pending','',?,NULL,?,?)`,projectId,mask.id,shotId,mask.sourceAssetId,mask.maskAssetId,modelId,entry.supportedVersions[0],device,mask.score,now+i,trackingId,mask.trackTime);
            delete mask.bytes;delete mask.stagedPath;
          }
          run('UPDATE projects SET updated=? WHERE id=?',Date.now(),projectId);
        });
      }catch(error){await Promise.all(promoted.map(path=>rm(path,{force:true}).catch(()=>{})));throw error;}
      jobs.endJob(jobId,'completed',`${created.length} tracked masks pending review`,null,1);publish();return {jobId,trackingId,masks:created};
    }catch(error){jobs.endJob(jobId,'failed','SAM 2 video tracking failed',String(error.message??'SAM 2 failed.').slice(0,300));throw error;}
    finally{await rm(work,{recursive:true,force:true}).catch(()=>{});resourceManager.release(owner);}
  }
  /** Track from an already-approved full-shot clip; the caller can supply IDs/timing, never a filesystem path. */
  async function trackVideo(projectId,body,existingJobId=null){
    if(!['darwin','linux'].includes(process.platform))fail(409,'SAM 2 inference is unavailable on native Windows. Run WanderHub inside WSL as recommended by the pinned upstream project.');
    if(typeof videoForShot!=='function'||typeof extractVideoFrames!=='function')fail(503,'Uploaded-video tracking is unavailable in this environment.');
    const {shotId,anchorTime,modelId,device,points}=body??{};
    if(!shotIdentifier(shotId))fail(400,'Choose a shot with an approved full-shot video.');
    const shots=shotsFor(projectId),shot=shots.find(row=>row.id===shotId);if(!shot)fail(404,'Shot not found in this project.');
    if(!Number.isFinite(anchorTime)||anchorTime<0||anchorTime>=shot.seconds)fail(400,'Choose a video frame within the shot duration.');
    if(!['cpu','mps','cuda'].includes(device))fail(400,'Choose CPU, Metal or CUDA explicitly; SAM 2 will not switch devices automatically.');
    if(!Array.isArray(points)||points.length<1||points.length>24||points.some(p=>!p||!['include','exclude'].includes(p.label)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1))fail(400,'Add 1–24 include or exclude points within the video frame.');
    const entry=catalog.find(item=>item.id===modelId);if(!entry)fail(400,'Choose a supported SAM 2.1 checkpoint.');
    const installation=installations.list(modelId).find(row=>row.installed_version===entry.supportedVersions[0]&&row.state!=='uninstalled');
    if(!installation?.actual_path||installation.ownership!=='managed'||installation.integrity_status!=='verified')fail(409,'Install and verify this WanderHub-managed SAM 2.1 checkpoint first.');
    const managedRoot=await realpath(join(dir,'managed-models')).catch(()=>null),modelLink=await lstat(installation.actual_path).catch(()=>null),modelPath=await realpath(installation.actual_path).catch(()=>null);
    if(!managedRoot||!modelLink?.isFile()||modelLink.isSymbolicLink()||!modelPath||!within(managedRoot,modelPath))fail(409,'The managed SAM 2 checkpoint is missing or outside WanderHub’s model folder.');
    const video=await videoForShot(projectId,shotId);
    if(!video?.active||!video.candidateId||!/^video\//.test(video.mime??'')||!video.path||!video.sha256)fail(409,'The shot no longer has an approved full-shot video source.');
    const videoLink=await lstat(video.path).catch(()=>null),videoPath=await realpath(video.path).catch(()=>null),mediaRoot=await realpath(media).catch(()=>null);
    if(!videoLink?.isFile()||videoLink.isSymbolicLink()||!videoPath||!mediaRoot||!within(mediaRoot,videoPath))fail(409,'The approved shot video is missing or unsafe.');
    const videoHash=createHash('sha256');for await(const chunk of createReadStream(videoPath))videoHash.update(chunk);
    if(videoHash.digest('hex')!==video.sha256)fail(409,'The approved shot video changed after review. Reapprove the video before tracking it.');
    const modelInfo=await inspectArtifact(modelPath,entry.artifact);if(!modelInfo.valid)fail(409,'The installed SAM 2.1 checkpoint failed its integrity check.');
    const owner=randomUUID(),lease=resourceManager.acquire('sam2-video-tracking',owner);if(!lease.acquired)fail(409,'Another heavy inference or media job is running. Wait for it to finish.');
    const jobId=existingJobId??jobs.startJob('Track subject in shot video','Preparing approved video tracking',null),trackingId=randomUUID(),work=join(workRoot,owner),framesDir=join(work,'video-frames'),outputDir=join(work,'masks');
    let promoted=[];
    try{
      const extracted=await extractVideoFrames({path:videoPath,destination:framesDir,trimStartSeconds:video.trimStartSeconds??0,seconds:shot.seconds});
      const framePaths=extracted?.frames,rate=extracted?.rate;
      if(!Array.isArray(framePaths)||framePaths.length<2||framePaths.length>48||!Number.isFinite(rate)||rate<=0)fail(422,'FFmpeg did not produce a bounded frame sequence for this shot.');
      if(framePaths.some(path=>!within(framesDir,path)||!/^\d{5}\.jpg$/.test(path.slice(framesDir.length+1))))fail(422,'Extracted frame paths did not match the managed tracking workspace.');
      const anchorIndex=Math.max(0,Math.min(framePaths.length-1,Math.round(anchorTime*rate)));
      const sceneId=shot.localSceneId??get('SELECT scene_id FROM creative_scene_keys WHERE project_id=? AND plan_id=? AND present=1',projectId,shot.sceneId)?.scene_id??get('SELECT id FROM scenes WHERE project_id=? ORDER BY created LIMIT 1',projectId)?.id;
      if(!sceneId)fail(409,'The shot has no local scene to store reviewed tracking assets in.');
      const ownerImage=await lstat(framePaths[anchorIndex]).catch(()=>null);
      if(!ownerImage?.isFile()||ownerImage.isSymbolicLink())fail(409,'The extracted anchor frame is missing or unsafe.');
      await mkdir(outputDir,{recursive:true,mode:0o700});jobs.stageJob(jobId,'Running SAM 2 video object tracking',null,null);
      const config=modelId.endsWith('tiny')?'configs/sam2.1/sam2.1_hiera_t.yaml':modelId.endsWith('small')?'configs/sam2.1/sam2.1_hiera_s.yaml':'configs/sam2.1/sam2.1_hiera_l.yaml';
      const result=await runner({mode:'track',sourceFrames:framePaths,framesDir,outputDir,checkpoint:modelPath,config,device,points,anchorIndex});
      if(!Array.isArray(result.frames)||result.frames.length!==framePaths.length)fail(422,'SAM 2 did not return one tracked mask for every extracted video frame.');
      const anchorBytes=await readFile(framePaths[anchorIndex]);
      if(anchorBytes.length>16*1024*1024||anchorBytes[0]!==0xff||anchorBytes[1]!==0xd8||anchorBytes.at(-2)!==0xff||anchorBytes.at(-1)!==0xd9)fail(422,'The extracted video anchor frame is not a valid bounded JPEG.');
      const anchorAssetId=randomUUID(),anchorTarget=join(media,anchorAssetId),now=Date.now(),created=[];
      await writeFile(anchorTarget,anchorBytes,{flag:'wx',mode:0o600});promoted.push(anchorTarget);
      for(let i=0;i<result.frames.length;i++){
        const item=result.frames[i],stagedPath=join(outputDir,`${String(i).padStart(5,'0')}.png`),bytes=await readFile(stagedPath);
        validatePng(bytes,{maxBytes:32*1024*1024,maxPixels:16_000_000,maxSide:4096});
        if(!Number.isFinite(item.score)||item.score<0||item.score>1)fail(422,'SAM 2 returned an invalid tracking score.');
        created.push({id:randomUUID(),shotId,sourceAssetId:anchorAssetId,maskAssetId:randomUUID(),modelId,modelVersion:entry.supportedVersions[0],device,score:item.score,status:'pending',trackingId,trackTime:Math.min(shot.seconds-1e-4,i/rate),sourceVideoId:video.candidateId,bytes:bytes.length,stagedPath});
      }
      for(const mask of created){const target=join(media,mask.maskAssetId);await rename(mask.stagedPath,target);promoted.push(target);}
      tx(()=>{
        run('INSERT INTO assets(id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',anchorAssetId,sceneId,`SAM 2 tracked video anchor · ${shot.title}`,'image/jpeg',anchorBytes.length,now);
        for(const [i,mask]of created.entries()){
          run('INSERT INTO assets(id,scene_id,name,mime,bytes,created) VALUES (?,?,?,?,?,?)',mask.maskAssetId,sceneId,`SAM 2 pending video mask ${i+1} · ${shot.title}`,'image/png',mask.bytes,now+i+1);
          run(`INSERT INTO sequence_subject_masks(project_id,mask_id,shot_id,source_asset_id,mask_asset_id,model_id,model_version,device,score,status,review,created,reviewed,tracking_id,track_time,source_video_id)
            VALUES (?,?,?,?,?,?,?,?,?,'pending','',?,NULL,?,?,?)`,projectId,mask.id,shotId,anchorAssetId,mask.maskAssetId,modelId,mask.modelVersion,device,mask.score,now+i+1,trackingId,mask.trackTime,video.candidateId);
          delete mask.bytes;delete mask.stagedPath;
        }
        run('UPDATE projects SET updated=? WHERE id=?',Date.now(),projectId);
      });
      jobs.endJob(jobId,'completed',`${created.length} video-tracked masks pending review`,null,1);publish();return {jobId,trackingId,sourceVideoId:video.candidateId,anchorAssetId,masks:created};
    }catch(error){await Promise.all(promoted.map(path=>rm(path,{force:true}).catch(()=>{})));jobs.endJob(jobId,'failed','SAM 2 video tracking failed',String(error.message??'SAM 2 failed.').slice(0,300));throw error;}
    finally{await rm(work,{recursive:true,force:true}).catch(()=>{});resourceManager.release(owner);}
  }
  function review(projectId,maskId,body){
    if(body?.confirm===true&&body.action==='unapprove'){
      const row=all('SELECT status FROM sequence_subject_masks WHERE project_id=? AND mask_id=?',projectId,maskId)[0];
      if(!row)fail(404,'Subject mask not found.');
      if(row.status!=='approved')fail(409,'Only approved masks can be unapproved.');
      let removedEffects=0;
      tx(()=>{
        const hasEffects=all("SELECT 1 FROM sqlite_master WHERE type='table' AND name='sequence_visual_effects'").length;
        const linked=hasEffects?all('SELECT instance_id FROM sequence_visual_effects WHERE project_id=? AND mask_id=?',projectId,maskId):[];
        if(linked.length&&body.removeEffects!==true)fail(409,'This mask has applied effects. Confirm unapproval to remove those effects from the current shot.');
        if(linked.length)removedEffects=run('DELETE FROM sequence_visual_effects WHERE project_id=? AND mask_id=?',projectId,maskId).changes;
        run("UPDATE sequence_subject_masks SET status='rejected',review='Unapproved in Motion & Animation',reviewed=? WHERE project_id=? AND mask_id=?",Date.now(),projectId,maskId);
      });
      changed(projectId);
      run('UPDATE projects SET updated=? WHERE id=?',Date.now(),projectId);publish();return {...list(projectId).find(item=>item.id===maskId),removedEffects};
    }
    if(body?.confirm!==true||!['approve','reject'].includes(body.action))fail(400,'Confirm whether this pending mask should be approved or rejected.');
    const row=all('SELECT status FROM sequence_subject_masks WHERE project_id=? AND mask_id=?',projectId,maskId)[0];
    if(!row)fail(404,'Subject mask not found.');if(row.status!=='pending')fail(409,'This mask has already been reviewed; create a new mask to refine it.');
    const note=typeof body.note==='string'?body.note.trim().slice(0,400):'';
    run('UPDATE sequence_subject_masks SET status=?,review=?,reviewed=? WHERE project_id=? AND mask_id=? AND status=\'pending\'',body.action==='approve'?'approved':'rejected',note,Date.now(),projectId,maskId);
    run('UPDATE projects SET updated=? WHERE id=?',Date.now(),projectId);publish();return list(projectId).find(item=>item.id===maskId);
  }
  // Inference can take minutes on CPU. Return a job ID immediately so browser and proxy
  // timeouts cannot discard a successful result or hide a worker failure.
  const owners=new Map();
  function start(projectId,action,body){
    const handlers={segment,track,'track-video':trackVideo};
    const handler=Object.hasOwn(handlers,action)?handlers[action]:null;
    if(!handler||!body||typeof body!=='object'||Array.isArray(body))fail(400,'Choose a SAM 2 operation.');
    const jobId=jobs.startJob(action==='segment'?'Segment subject with SAM 2':'Track subject with SAM 2','Preparing SAM 2 request',null);
    owners.set(jobId,projectId);
    setImmediate(async()=>{
      try{await handler(projectId,body,jobId);}
      catch(error){
        const current=all('SELECT state FROM jobs WHERE id=?',jobId)[0];
        if(current?.state==='running')jobs.endJob(jobId,'failed','SAM 2 operation failed',String(error?.message??'SAM 2 failed.').slice(0,500));
      }finally{
        const expiry=setTimeout(()=>owners.delete(jobId),60*60_000);expiry.unref?.();
      }
    });
    return {jobId};
  }
  function jobStatus(projectId,jobId){
    if(owners.get(jobId)!==projectId)fail(404,'SAM 2 job is unavailable. Check Jobs and refresh mask review.');
    const job=all('SELECT id,state,stage,detail,done,total FROM jobs WHERE id=?',jobId)[0];
    if(!job)fail(404,'SAM 2 job not found.');
    return job;
  }
  /** Delete rejected generated masks only. Tracking groups are removed together to preserve their timing. */
  async function removeRejected(projectId,maskId,body){
    if(body?.confirm!==true||!uuid(maskId))fail(400,'Confirm deletion of the rejected mask.');
    let assetIds=[],removedEffects=0;
    tx(()=>{
      const row=all('SELECT * FROM sequence_subject_masks WHERE project_id=? AND mask_id=?',projectId,maskId)[0];
      if(!row)fail(404,'Subject mask not found.');
      const group=row.tracking_id?all('SELECT * FROM sequence_subject_masks WHERE project_id=? AND tracking_id=?',projectId,row.tracking_id):[row];
      if(group.some(mask=>mask.status!=='rejected'))fail(409,'Only rejected masks can be deleted. Reject every mask in a tracking group before deleting that group.');
      const tables=all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
      const exists=name=>tables.some(t=>t.name===name);
      const quote=name=>'"'+name.replaceAll('"','""')+'"';
      for(const mask of group){
        const asset=all('SELECT a.id FROM assets a JOIN scenes s ON s.id=a.scene_id WHERE a.id=? AND s.project_id=?',mask.mask_asset_id,projectId)[0];
        if(!asset||!uuid(asset.id)||asset.id===mask.source_asset_id)fail(409,'The generated mask asset could not be verified.');
        if(all('SELECT 1 FROM scenes WHERE asset_id=? LIMIT 1',asset.id).length)
          fail(409,'This mask asset is used by a scene.');
        for(const [table,column] of [['sequence_compose_approvals','snapshot'],['sequence_scene_versions','snapshot']]){
          if(exists(table)&&all('SELECT 1 FROM '+quote(table)+' WHERE instr('+quote(column)+',?)>0 LIMIT 1',asset.id).length)
            fail(409,'This mask is retained by an approved production version.');
        }
      }
      assetIds=group.map(mask=>mask.mask_asset_id);
      if(exists('sequence_visual_effects'))for(const mask of group)
        removedEffects+=run('DELETE FROM sequence_visual_effects WHERE project_id=? AND mask_id=?',projectId,mask.mask_id).changes;
      for(const mask of group)run('DELETE FROM sequence_subject_masks WHERE project_id=? AND mask_id=?',projectId,mask.mask_id);
      // Any remaining reference, including library items, protects the asset.
      for(const assetId of assetIds){
        for(const {name} of tables)for(const fk of all('PRAGMA foreign_key_list('+quote(name)+')')){
          if(fk.table==='assets'&&all('SELECT 1 FROM '+quote(name)+' WHERE '+quote(fk.from)+'=? LIMIT 1',assetId).length)
            fail(409,'This mask is retained by '+name.replaceAll('_',' ')+'. Remove that reference first.');
        }
        run('DELETE FROM assets WHERE id=?',assetId);
      }
      run('UPDATE projects SET updated=? WHERE id=?',Date.now(),projectId);
    });
    const cleanup=await Promise.allSettled(assetIds.map(id=>rm(join(media,id),{force:true})));
    if(removedEffects)changed(projectId);
    publish();return {removed:assetIds.length,removedEffects,cleanupPending:cleanup.some(result=>result.status==='rejected')};
  }
  return {list,segment,track,trackVideo,review,removeRejected,start,jobStatus};
}
