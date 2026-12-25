/** The narrator's sound in the finished video: one treatment for every narration line, made from copies. The recordings, their timing and every approval stay as they are. */
import {randomUUID} from 'node:crypto';
import {existsSync} from 'node:fs';
import {rename,rm,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {run as ffmpeg} from '../audio/source-analysis.mjs';

/** Higher or lower, at the same length. */
const pitch=by=>`aresample=48000,asetrate=${Math.round(48000*by)},aresample=48000,atempo=${(48000/Math.round(48000*by)).toFixed(6)}`;
// `gain` brings each one back to about the loudness of the plain recording.
export const narratorSounds=[
  {id:'warm',label:'Warm',note:'Fuller and softer, like a storyteller close by',filter:'bass=g=5:f=160,treble=g=-3:f=5000,acompressor=threshold=0.1:ratio=2.5:attack=15:release=200',gain:3.6},
  {id:'deep',label:'Deep',note:'Lower and bigger, for drama or mystery',filter:pitch(.86)+',bass=g=4:f=130',gain:-.6},
  {id:'light',label:'Light',note:'Higher and brighter, for playful stories',filter:pitch(1.12)+',treble=g=2:f=4500',gain:.2},
  {id:'radio',label:'Old radio',note:'Thin and close, like an old broadcast',filter:'highpass=f=380:p=2,lowpass=f=3000:p=2,acompressor=threshold=0.05:ratio=6:attack=5:release=80,equalizer=f=1600:t=q:w=1:g=5',gain:12},
  {id:'memory',label:'Memory',note:'A soft echo, like remembering something',filter:'lowpass=f=5200,aecho=0.85:0.75:55|110|190:0.32|0.22|0.14',gain:3.2},
];
const BATCH=12;

export function createNarratorSound({store,media,err}){
  const {get,run,tx}=store;
  // `narrator_sound_files` only remembers finished copies: a missing one is made again.
  store.exec(`CREATE TABLE IF NOT EXISTS project_narrator_sound(project_id TEXT PRIMARY KEY REFERENCES projects(id), sound TEXT NOT NULL, updated INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS narrator_sound_files(source_id TEXT NOT NULL, sound TEXT NOT NULL, asset_id TEXT NOT NULL, PRIMARY KEY(source_id,sound))`);
  const chosen=id=>get('SELECT sound FROM project_narrator_sound WHERE project_id=?',id)?.sound??null;
  const recipe=sound=>narratorSounds.find(s=>s.id===sound)??(()=>{throw err(400,'Choose a narrator sound from the list.');})();
  const linesOf=shots=>[...new Set(shots.flatMap(q=>q.audio??[]).filter(t=>t.kind==='narration').map(t=>t.src))];
  const madeOf=(src,sound)=>{const a=get('SELECT f.asset_id FROM narrator_sound_files f JOIN assets a ON a.id=f.asset_id WHERE f.source_id=? AND f.sound=?',src,sound)?.asset_id;return a&&existsSync(join(media,a))?a:null;};
  async function make(sources,sound){
    const {label,filter,gain}=recipe(sound),af=`${filter},volume=${gain}dB,alimiter=limit=0.9:level=disabled`;
    const items=sources.map(src=>{const a=get('SELECT * FROM assets WHERE id=?',src);if(!a)throw err(409,'A narration recording is missing. Record it again in Scene Production.');return {a,id:randomUUID()};}),part=x=>join(media,x.id+'.part');
    try{
      // One run for many lines: starting the tool takes longer than the work itself.
      try{await ffmpeg(['-nostdin','-v','error',...items.flatMap(x=>['-i',join(media,x.a.id)]),...items.flatMap((x,i)=>['-map',i+':a:0','-af',af,'-ar','48000','-c:a','pcm_s16le','-f','wav','-y',part(x)])],{signal:AbortSignal.timeout(120_000)});}
      catch{throw err(422,'The narrator’s sound could not be changed. The plain recordings are kept.');}
      for(const x of items){x.bytes=(await stat(part(x))).size;await rename(part(x),join(media,x.id));}
      tx(()=>{for(const {a,id,bytes} of items){
        run('INSERT INTO assets (id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,?,?,?,?,?,?,?)',id,a.scene_id,a.project_id,a.name.replace(/\.wav$/,'')+' · '+label+'.wav','audio/wav',bytes,Date.now(),a.owner);
        run('INSERT OR REPLACE INTO narrator_sound_files VALUES (?,?,?)',a.id,sound,id);
      }});
    }catch(e){await Promise.all(items.flatMap(x=>[rm(part(x),{force:true}),rm(join(media,x.id),{force:true})]));throw e;}
  }
  let turn=Promise.resolve();
  /** Makes the copies these shots still need, one request at a time. */
  function prepare(shots,sound){
    if(!sound)return Promise.resolve();
    const work=turn.then(async()=>{const missing=linesOf(shots).filter(src=>!madeOf(src,sound));for(let i=0;i<missing.length;i+=BATCH)await make(missing.slice(i,i+BATCH),sound);});
    turn=work.catch(()=>{});return work;
  }
  return {
    chosen,prepare,
    /** The same shots with the narrator's lines in the chosen sound. */
    apply(id,shots){
      const sound=chosen(id);if(!sound)return shots;
      return shots.map(q=>q.audio?.some(t=>t.kind==='narration')?{...q,audio:q.audio.map(t=>{
        if(t.kind!=='narration')return t;
        const src=madeOf(t.src,sound);if(!src)throw err(409,'The narrator’s sound is not ready yet. Try again.');return {...t,src};})}:q);
    },
    view:(id,shots)=>({sound:chosen(id),lines:linesOf(shots).length,options:narratorSounds.map(({id,label,note})=>({id,label,note}))}),
    async choose(id,shots,sound){
      if(sound===null){run('DELETE FROM project_narrator_sound WHERE project_id=?',id);return;}
      recipe(sound);await prepare(shots,sound);
      run('INSERT OR REPLACE INTO project_narrator_sound VALUES (?,?,?)',id,sound,Date.now());
    },
    /** The first narration line in one sound, to hear before choosing. */
    async sample(shots,sound){
      const [src]=linesOf(shots);if(!src)throw err(409,'This video has no narration.');
      if(sound===null)return {src};
      recipe(sound);const first=shots.find(q=>q.audio?.some(t=>t.src===src));await prepare([{audio:first.audio.filter(t=>t.src===src)}],sound);return {src:madeOf(src,sound)};
    },
  };
}
