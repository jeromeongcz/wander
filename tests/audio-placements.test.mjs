// Audio Mixing: MP3s over the whole video, a scene or a shot. Timing rules, uploads, saving, and the sound of a real export.
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {mkdir,mkdtemp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mixCues,parseTime,placementProblems,scopeSeconds,timeText} from '../app/shared/audio-placements.ts';
import {cueEnvelopeGain} from '../app/shared/cue-envelope.ts';
import {masterAudioPlan} from '../app/server/export/master-audio.mjs';
import {renderNative} from '../app/server/export/native.mjs';
import {mixMime} from '../app/client/scene-production/mix-files.ts';
import {chromePath} from './helpers/stick-frames.mjs';
import {selectRecords,snapshotRecords} from '../app/server/transfers/records.mjs';
import {DatabaseSync} from 'node:sqlite';
import {stickProject} from './helpers/stick-project.mjs';

if(chromePath)process.env.HYPERFRAMES_BROWSER_PATH??=chromePath;
const shots=[{id:'a1',sceneId:'a',seconds:4},{id:'a2',sceneId:'a',seconds:2},{id:'b1',sceneId:'b',seconds:5}];
const place=(p={})=>({id:'p',scope:'all',sceneId:null,shotId:null,assetId:'m',start:0,sourceStart:0,sourceEnd:3,gain:.5,fadeIn:0,fadeOut:0,...p});
const whole=shots.reduce((n,q)=>[...n,{start:n.length?n.at(-1).start+n.at(-1).seconds:0,seconds:q.seconds,sceneId:q.sceneId,shotId:q.id}],[]);
const play=(p,entries=whole,full=true)=>mixCues({placements:[place(p)],shots,entries,whole:full}).map(({start,duration,mediaStart})=>[start,duration,mediaStart])[0];

test('times are read and written the way people type them',()=>{
  for(const [text,seconds] of [['1:23.45',83.45],['83,5',83.5],['1:02:03',3723],['.5',.5],['7',7]])assert.equal(parseTime(text),seconds,text);
  for(const text of ['','abc','1:75','1::2','-3','1:2:3:4','1.2:30'])assert.equal(parseTime(text),null,text);
  assert.deepEqual([0,83.456,59.999,600].map(timeText),['0:00.00','1:23.46','1:00.00','10:00.00']);
});
test('a placement starts where its video, scene or shot starts',()=>{
  assert.deepEqual(play({start:1}),[1,3,0]);assert.deepEqual(play({scope:'scene',sceneId:'b',start:1}),[7,3,0]);assert.deepEqual(play({scope:'shot',sceneId:'a',shotId:'a2',sourceStart:5,sourceEnd:6.5}),[4,1.5,5]);
  const lead=whole.map(e=>({...e,start:e.start+2.5}));assert.deepEqual(play({start:1},lead),[3.5,3,0],'a title card before the scenes moves it with them');
});
test('one scene or one shot plays only the parts that fall inside it, from the right place in the file',()=>{
  const b=[{start:0,seconds:5,sceneId:'b',shotId:'b1'}],a2=[{start:0,seconds:2,sceneId:'a',shotId:'a2'}];
  assert.deepEqual(play({start:5,sourceStart:10,sourceEnd:14},b,false),[0,3,11],'music over everything, heard from scene b');
  assert.equal(play({start:0},b,false),undefined);assert.deepEqual(play({scope:'scene',sceneId:'a',start:3.5},a2,false),[0,2,.5]);assert.equal(play({scope:'shot',sceneId:'a',shotId:'a1'},a2,false),undefined);
});
test('what no longer fits is cut at the end of its place, still fading out, and is reported',()=>{
  const long=place({scope:'shot',sceneId:'a',shotId:'a2',sourceEnd:6,fadeOut:1}),[cue]=mixCues({placements:[long],shots,entries:whole,whole:true});
  assert.equal(cue.duration,2);assert.deepEqual(cue.fade,{start:0,end:2,fadeIn:0,fadeOut:1});assert.equal(cueEnvelopeGain(cue.fade,2),0);
  assert.match(placementProblems(long,shots,10).join(),/4s past the end of its shot \(2s\)/);
  const why=(p,seconds=10)=>placementProblems(place(p),shots,seconds).join();
  assert.equal(why(),'');assert.match(why({start:11}),/starts after the video ends/);assert.match(why({sourceEnd:12}),/ends after the audio does/);assert.match(why({fadeIn:2,fadeOut:2}),/fades are longer/);assert.match(why({sourceStart:3}),/at least/);
  assert.match(why({},null),/file is gone/);assert.match(why({scope:'shot',shotId:'zz'}),/shot is no longer/);assert.match(why({start:NaN}),/must be a number/);
  assert.equal(scopeSeconds(shots,{scope:'scene',sceneId:'a'}),6);assert.equal(scopeSeconds(shots,{scope:'scene',sceneId:'x'}),null);assert.equal(play({scope:'shot',shotId:'zz'}),undefined);
});
test('fades of awkward lengths always make a valid envelope',()=>{
  for(const [sourceStart,sourceEnd,fadeIn,fadeOut] of [[1.0001,2.3333,.6666,.6666],[0,.1,.05,.05],[7.123,9.876,1.3765,1.3765]]){
    const [{fade}]=mixCues({placements:[place({sourceStart,sourceEnd,fadeIn,fadeOut})],shots,entries:whole,whole:true});assert.ok(fade.fadeIn+fade.fadeOut<=fade.end-fade.start+1e-8);
  }
});
test('files are recognised by name when the browser does not know them',()=>{
  assert.equal(mixMime({name:'Song.MP3',type:''}),'audio/mpeg');assert.equal(mixMime({name:'clip.mov',type:''}),'video/quicktime');assert.equal(mixMime({name:'x',type:'video/webm'}),'video/webm');assert.equal(mixMime({name:'a.WAV',type:''}),'audio/wav');assert.equal(mixMime({name:'a.flac',type:'audio/flac'}),null);
});

const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args]);
const tone=(hz,from,seconds)=>`aevalsrc=0.5*sin(2*PI*${hz}*t)*gte(t\\,${from}):s=48000:d=${seconds}`;
test('MP3s, WAVs and videos go in, a video is kept as an MP3 only, and placements are saved, reused, protected and removed',{timeout:120_000},async t=>{
  const f=await stickProject(t,{shots:2}),work=await mkdtemp(join(tmpdir(),'mix-files-'));t.after(()=>rm(work,{recursive:true,force:true}));
  const at=name=>join(work,name),media=()=>readdir(join(f.dir,'media'));
  ff('-f','lavfi','-i',tone(440,0,6),'-c:a','libmp3lame',at('song.mp3'));
  ff('-f','lavfi','-i','color=c=red:s=64x64:d=3','-f','lavfi','-i',tone(660,0,3),'-shortest','-c:v','libx264','-c:a','aac',at('clip.mp4'));
  ff('-f','lavfi','-i','color=c=red:s=64x64:d=1','-c:v','libx264',at('silent.mp4'));ff('-f','lavfi','-i',tone(440,0,3),at('a.wav'));ff('-f','lavfi','-i',tone(440,0,1),at('a.flac'));
  const send=async(name,type,query='?for=mixing')=>{const r=await fetch(f.url+'/api/audio-production/library'+query,{method:'POST',headers:{'x-wanderer':'1','content-type':type,'x-file-name':encodeURIComponent(name)},body:readFileSync(at(name))});return {status:r.status,body:await r.json()};};
  const song=await send('song.mp3','audio/mpeg');assert.equal(song.status,201);assert.equal(song.body.mime,'audio/mpeg');assert.ok(Math.abs(song.body.duration-6)<.1);
  const again=await send('song.mp3','audio/mpeg');assert.equal(again.status,201);assert.equal(again.body.id,song.body.id);assert.equal(again.body.existing,true);
  const before=await media(),clip=await send('clip.mp4','video/mp4');assert.equal(clip.status,201,JSON.stringify(clip.body));
  assert.equal(clip.body.mime,'audio/mpeg');assert.equal(clip.body.name,'clip.mp3');assert.equal(clip.body.kind,'audio');assert.ok(Math.abs(clip.body.duration-3)<.15);
  assert.deepEqual((await media()).filter(x=>!before.includes(x)),[clip.body.id],'only the MP3 was added: no video, no temporary file');
  assert.equal(JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',join(f.dir,'media',clip.body.id)])).streams.map(s=>s.codec_name).join(),'mp3');
  const silent=await send('silent.mp4','video/mp4');assert.equal(silent.status,422);assert.match(silent.body.error,/no audio track/);assert.match((await send('a.flac','audio/flac')).body.error,/Use an MP3 or WAV/);
  // A WAV added in Assets is the same file here, and it can be placed like an MP3.
  const wav=await send('a.wav','audio/wav','');assert.equal(wav.status,201);assert.equal((await send('a.wav','audio/wav')).body.id,wav.body.id);
  assert.deepEqual((await media()).filter(x=>x.includes('part')),[]);
  assert.equal((await send('clip.mp4','video/mp4','')).body.kind,'video','the library in Assets still keeps videos');
  const peaks=await f.ok(`/audio-production/library/${song.body.id}/peaks`);assert.equal(peaks.peaks.length,1200);assert.ok(Math.max(...peaks.peaks)>.4);

  const base=`/projects/${f.id}/sequences`,sheet=()=>f.ok(base),s0=await sheet(),[q1,q2]=s0.shots;assert.deepEqual(s0.placements,[]);
  const save=(more,status=200)=>f.ok(base+'/audio-placement',{scope:'shot',sceneId:q1.sceneId,shotId:q1.id,assetId:song.body.id,start:.5,sourceStart:1,sourceEnd:3,gain:.5,fadeIn:.2,fadeOut:.3,...more},status);
  const one=await save();await save({start:1,assetId:clip.body.id,sourceStart:0,sourceEnd:2.5});await save({scope:'scene',shotId:null,start:2,sourceStart:0,sourceEnd:5});await save({scope:'all',sceneId:null,shotId:null,start:0,sourceStart:0,sourceEnd:6});
  const spoken=await save({assetId:wav.body.id,sourceStart:0,sourceEnd:2});
  const played=await f.ok(base+'/preview',{all:true,visualOnly:true});assert.ok(JSON.stringify(played).includes(wav.body.id),'the preview plays the WAV');await f.ok(base+'/audio-placement-remove',{id:spoken.id});
  assert.match((await save({sourceEnd:6},400)).error,/past the end of its shot/);assert.match((await save({fadeIn:3},400)).error,/fades/);assert.equal((await save({assetId:'nope'},404)).error,'Choose an MP3 or WAV from your assets.');
  const listed=(await sheet()).placements;assert.equal(listed.length,4);assert.ok(listed.every(p=>!p.problems.length));assert.equal(new Set(listed.map(p=>p.assetId)).size,2,'one file is used by three placements');
  const row=listed.find(p=>p.id===one.id);await save({id:row.id,revision:row.revision,start:1.25});assert.equal((await save({id:row.id,revision:row.revision},409)).error.includes('changed somewhere else'),true);

  const heard=async body=>(await f.ok(base+'/preview',{fps:30,visualOnly:true,...body})).master.mix.map(m=>[m.start,m.duration,m.mediaStart]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  assert.deepEqual(await heard({all:true}),[[0,6,0],[1,2.5,0],[1.25,2,1],[2,5,0]]);
  assert.deepEqual(await heard({shotId:q2.id}),[[0,2,4],[0,3,2]],'the second shot hears the rest of the scene and video music');
  assert.equal((await heard({sceneId:q1.sceneId})).length,4);

  const refused=await fetch(f.url+'/api/audio-production/library/'+song.body.id,{method:'DELETE',headers:{'x-wanderer':'1'}});assert.equal(refused.status,409);
  await f.ok(base+'/audio-placement-remove',{id:one.id});assert.equal((await sheet()).placements.length,3);assert.ok((await media()).includes(song.body.id),'the file stays');
  assert.equal((await f.call(base+'/audio-placement-remove',{id:one.id})).status,404);
});

test('the exported video plays every placement where, as loud and as faded as the preview does, over the narration',{skip:chromePath?false:'Chrome is not installed',timeout:240_000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'mix-export-'));t.after(()=>rm(dir,{recursive:true,force:true}));const media=join(dir,'media');await mkdir(media,{recursive:true});
  // Each file is silent for its first two seconds, so a wrong part of it would be heard as silence.
  for(const hz of [300,700,1100,1700])ff('-f','lavfi','-i',tone(hz,2,9),'-c:a','libmp3lame','-b:a','192k','-f','mp3',join(media,'m'+hz));
  ff('-f','lavfi','-i',tone(2600,0,2),'-f','wav',join(media,'voice'));
  const plan=[{id:'a1',sceneId:'a',seconds:2},{id:'a2',sceneId:'a',seconds:1},{id:'b1',sceneId:'b',seconds:3}],p=(hz,more)=>({...place({id:'p'+hz,assetId:'m'+hz,sourceStart:2}),...more});
  const placements=[p(300,{start:.5,sourceEnd:7,gain:.3,fadeIn:1,fadeOut:1}),p(700,{scope:'scene',sceneId:'b',start:1,sourceEnd:3.5,gain:.6}),p(1100,{scope:'shot',sceneId:'a',shotId:'a1',start:.2,sourceEnd:3.4,gain:.5}),p(1700,{scope:'shot',sceneId:'a',shotId:'a1',start:.6,sourceEnd:3,gain:.4})];
  const mix={placements,shots:plan,whole:true,assets:Object.fromEntries(placements.map(x=>[x.assetId,{id:x.assetId,mime:'audio/mpeg'}]))},masterSound={sceneSound:{},music:null,mix};
  const scenes=plan.map((q,i)=>({id:q.id,sceneId:q.sceneId,seconds:q.seconds,fixedLength:true,layers:[],asset:null,motion:{seconds:q.seconds},sound:null,
    sequence:{id:q.id,seconds:q.seconds,start:0,end:q.seconds,layers:[],effects:[],cues:[],camera:{pan:0,tilt:0,zoom:1,shake:0,start:0,end:q.seconds,easing:'linear'},audio:i?[]:[{id:'v',kind:'narration',asset:{id:'voice',mime:'audio/wav'},start:0,offset:0,duration:2,gain:.8}]}}));
  const out=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null,intro:{text:'Hello',seconds:1}},scenes,masterSound},{dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  const raw=execFileSync('ffmpeg',['-v','error','-i',out.destination,'-vn','-ac','1','-ar','48000','-f','s16le','-'],{maxBuffer:1<<28}),pcm=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2);
  /** How strong one tone is around a moment, 0 to 1. */
  const level=(hz,at,width=.1)=>{const from=Math.round((at-width/2)*48000),n=Math.round(width*48000);let re=0,im=0;for(let i=0;i<n;i++){const v=(pcm[from+i]??0)/32768,a=2*Math.PI*hz*i/48000;re+=v*Math.cos(a);im+=v*Math.sin(a);}return 2*Math.hypot(re,im)/n;};
  const cues=masterAudioPlan({masterSound,videoSeconds:7,timeline:plan.map((q,i)=>({start:1+[0,2,3][i],seconds:q.seconds,sceneId:q.sceneId,shotId:q.id,sequence:{audio:[]}}))}).mix;assert.equal(cues.length,4);
  let checked=0;
  for(const cue of cues){const hz=Number(cue.assetId.slice(1));for(let at=.1;at<6.95;at+=.15){
    const edge=[cue.start,cue.start+cue.duration].some(x=>Math.abs(at-x)<.12);if(edge)continue;
    const inside=at>cue.start&&at<cue.start+cue.duration,want=inside?.5*cue.volume*cueEnvelopeGain(cue.fade,cue.mediaStart+at-cue.start):0,got=level(hz,at);
    assert.ok(Math.abs(got-want)<.02,`${hz} Hz at ${at.toFixed(2)}s: ${got.toFixed(3)} instead of ${want.toFixed(3)}`);checked++;}}
  assert.ok(Math.abs(level(2600,2)-.4)<.02,'narration keeps its own level under them');assert.ok(checked>120);
});
test('placements and the MP3s they use travel with an exported project',{timeout:60_000},async t=>{
  const f=await stickProject(t),work=await mkdtemp(join(tmpdir(),'mix-pack-'));t.after(()=>rm(work,{recursive:true,force:true}));
  ff('-f','lavfi','-i',tone(440,0,4),'-c:a','libmp3lame',join(work,'a.mp3'));
  const song=await (await fetch(f.url+'/api/audio-production/library?for=mixing',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/mpeg','x-file-name':'a.mp3'},body:readFileSync(join(work,'a.mp3'))})).json();
  await f.ok(`/projects/${f.id}/sequences/audio-placement`,{scope:'all',assetId:song.id,start:0,sourceStart:0,sourceEnd:3,gain:1,fadeIn:0,fadeOut:0});
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'),{readOnly:true}),{data}=selectRecords(snapshotRecords({all:(q,...a)=>db.prepare(q).all(...a),get:(q,...a)=>db.prepare(q).get(...a)}),{kind:'projects',selection:'specific',ids:[f.id]});db.close();
  assert.equal(data.tables.audio_placements.rows.length,1);for(const table of ['assets','audio_library'])assert.ok(data.tables[table].rows.some(r=>r.id===song.id),table);
});
