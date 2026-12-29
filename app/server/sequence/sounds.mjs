import {soundEvents,soundKinds,soundTracks} from '../../shared/stick/sound-events.mjs';
import {designTargets} from '../creative/stick-design.mjs';
import {builtInSound} from '../audio/built-in-sounds.mjs';
import {floors} from '../../shared/stick/kinds.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {err} from './common.mjs';

/** Sound levels, and the footsteps, rain and other sounds of drawn shots. */
export function createSounds({store,media,load,placements,invalidate,publish}){
  const {get,all,run,tx}=store;
  // One level for each kind of sound. Speech stays audible and below clipping; a bed or effect may be muted.
  const levelKinds={narration:[.05,1.2],dialogue:[.05,1.2],ambience:[0,2],sound:[0,2]};
  function levelsOf(id){
    const levels=Object.fromEntries(Object.keys(levelKinds).map(kind=>[kind,1]));
    for(const row of all('SELECT kind,gain FROM sequence_audio_levels WHERE project_id=?',id))if(row.kind in levels)levels[row.kind]=row.gain;
    return levels;
  }
  // The audio library is created by its own module, so it is joined at request time; a deleted recording drops out.
  const stickChoices=id=>Object.fromEntries(all('SELECT s.kind,s.asset_id,s.gain,l.duration FROM sequence_stick_sounds s JOIN audio_library l ON l.id=s.asset_id WHERE s.project_id=?',id).map(r=>[r.kind,{assetId:r.asset_id,gain:r.gain,seconds:r.duration}]));
  const stickSoundSheet=(id,draft)=>draft.scenes?.some(s=>s.production?.shots.some(q=>q.stage))?{choices:Object.fromEntries(Object.entries(stickChoices(id)).filter(([kind])=>soundKinds.includes(kind))),kinds:soundKinds,music:!!get('SELECT 1 FROM project_music WHERE project_id=?',id),
    library:all("SELECT l.id,a.name FROM audio_library l JOIN assets a ON a.id=l.id WHERE a.mime LIKE 'audio/%' ORDER BY l.created DESC")}:undefined;
  const stickSheet=draft=>({stickDesigns:draft.stickDesigns??{characters:[],models:[],movements:[],effects:[],approved:{}},
    stickCast:draft.characters.map(c=>({id:c.identity?.id,name:c.name})),stickThings:designTargets(draft).models.map(({id,name,use})=>({id,name,use})),needsRegeneration:!!draft.scenes?.some(s=>s.production?.shots.some(q=>!q.stage))});
  /** The app's own sound for a kind, as a file in Assets. It is made once and shared by all projects. */
  function builtInAsset(kind){
    const sound=builtInSound(kind),sha=createHash('sha256').update(sound.bytes).digest('hex'),known=get('SELECT id FROM audio_library WHERE sha256=? AND source_id IS NULL',sha)?.id;
    if(known)return known;
    const asset=randomUUID();writeFileSync(join(media,asset),sound.bytes,{mode:0o600,flag:'wx'});
    run("INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,NULL,NULL,?,?,?,?,'global')",asset,sound.name,sound.mime,sound.bytes.length,Date.now());
    run("INSERT INTO audio_library(id,kind,source_id,sha256,duration,sample_rate,channels,status,created,role,category) VALUES (?,'audio',NULL,?,?,?,1,'ready',?,'original','effect')",asset,sha,sound.seconds,sound.rate,Date.now());
    for(const credit of sound.credits)run('INSERT OR IGNORE INTO audio_credits VALUES (?,?,1)',asset,credit);
    return asset;
  }
  // The app's own footsteps bring the steps for every floor with them.
  const builtInChoice=(id,kind)=>{for(const k of kind==='footstep'?[kind,...floors.map(floor=>'footstep-'+floor)]:[kind])run('INSERT INTO sequence_stick_sounds VALUES (?,?,?,1) ON CONFLICT(project_id,kind) DO NOTHING',id,k,builtInAsset(k));};
  /** The files the automatic sounds of a video really use, for naming their makers. */
  const soundsUsed=id=>{const loaded=load(id),chosen=stickChoices(id),level=levelsOf(id).sound;return [...new Set(loaded.shots.filter(q=>q.stage).flatMap(q=>soundTracks(soundEvents(q.stage,loaded.draft.stickDesigns,q.seconds),chosen,level,q.id).map(t=>t.src)))];};
  /** What every new video starts with: the usual intro, footsteps, and the sound of rain for when it rains. Called inside the transaction that makes the project. */
  const startAudio=id=>{placements.startIntro(id);for(const kind of ['footstep','rain'])builtInChoice(id,kind);};
  /** Gives every kind that has no sound yet the app's own one. */
  function useBuiltInSounds(id){
    load(id);
    const chosen=stickChoices(id);
    tx(()=>{for(const kind of soundKinds.filter(k=>!chosen[k]))builtInChoice(id,kind);});
    invalidate(id);publish();return {message:'Built-in sounds added. Review the affected shots again before approval.'};
  }
  function setStickSound(id,body){
    if(body?.builtIn===true)return useBuiltInSounds(id);
    load(id);
    const {kind,assetId,gain=1}=body??{};
    if(!soundKinds.includes(kind))throw err(400,'Choose one of the automatic sounds.');
    const floorsToo=()=>{if(kind==='footstep')run("DELETE FROM sequence_stick_sounds WHERE project_id=? AND kind LIKE 'footstep-%'",id);};
    if(assetId===null)tx(()=>{run('DELETE FROM sequence_stick_sounds WHERE project_id=? AND kind=?',id,kind);floorsToo();});
    else{
      if(typeof gain!=='number'||!Number.isFinite(gain)||gain<0||gain>2)throw err(400,'Choose a volume from 0% to 200%.');
      if(!get("SELECT 1 FROM audio_library l JOIN assets a ON a.id=l.id WHERE l.id=? AND a.mime LIKE 'audio/%'",assetId))throw err(404,'Choose a sound from the audio library.');
      tx(()=>{
        run('INSERT INTO sequence_stick_sounds VALUES (?,?,?,?) ON CONFLICT(project_id,kind) DO UPDATE SET asset_id=excluded.asset_id,gain=excluded.gain',id,kind,assetId,gain);
        floorsToo();if(kind==='footstep'&&assetId===builtInAsset(kind))builtInChoice(id,kind);
      });
    }
    invalidate(id);publish();return {message:'Sound choice saved. Review the affected shots again before approval.'};
  }
  function setLevel(id,body){
    load(id);
    const range=levelKinds[body?.kind],gain=body?.gain;
    if(!range)throw err(400,'Choose narration, dialogue, ambience or sound effects.');
    if(typeof gain!=='number'||!Number.isFinite(gain)||gain<range[0]||gain>range[1])throw err(400,'Choose a level from '+Math.round(range[0]*100)+'% to '+Math.round(range[1]*100)+'% for '+body.kind+'.');
    if(gain===1)run('DELETE FROM sequence_audio_levels WHERE project_id=? AND kind=?',id,body.kind);
    else run('INSERT INTO sequence_audio_levels VALUES (?,?,?) ON CONFLICT(project_id,kind) DO UPDATE SET gain=excluded.gain',id,body.kind,Math.round(gain*100)/100);
    invalidate(id);publish();return {levels:levelsOf(id),message:'Level saved. Review the affected shots again before approval.'};
  }
  return {levelsOf,stickChoices,stickSoundSheet,stickSheet,soundsUsed,startAudio,setStickSound,setLevel};
}
