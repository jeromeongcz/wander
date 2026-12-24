// Background music without anyone choosing it: a song of the user's own that fits the story, or music the app plays itself.
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {join} from 'node:path';
import {CreativeError} from '../creative/providers.mjs';
import {moodsOf,philippine,pickSong,songMoods} from '../../shared/auto-music.ts';
import {musicFile} from './own-music.mjs';
import {MUSIC_MAX_BYTES} from '../music.mjs';

const fail=(status,message)=>{throw new CreativeError(status,message);};
export function createAutoMusic({store,media,music,creative,publish}){
  const {all,get,run}=store;
  // Which library files are songs, and what they suit. A file without a row is never chosen by itself.
  store.exec(`CREATE TABLE IF NOT EXISTS music_tags(asset_id TEXT PRIMARY KEY, filipino INTEGER NOT NULL, moods TEXT NOT NULL, credit TEXT NOT NULL, updated INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS auto_music_uses(project_id TEXT PRIMARY KEY REFERENCES projects(id), asset_id TEXT, credit TEXT NOT NULL, created INTEGER NOT NULL)`);
  const songs=()=>all(`SELECT a.id,a.name,l.duration,t.filipino,t.moods,t.credit FROM music_tags t JOIN assets a ON a.id=t.asset_id JOIN audio_library l ON l.id=a.id
    WHERE l.status='ready' AND a.mime IN ('audio/mpeg','audio/wav') AND a.bytes<=?`,MUSIC_MAX_BYTES).map(r=>({id:r.id,name:r.name,duration:r.duration,filipino:!!r.filipino,moods:JSON.parse(r.moods),credit:r.credit}));
  return {
    list:()=>all('SELECT * FROM music_tags').map(r=>({assetId:r.asset_id,filipino:!!r.filipino,moods:JSON.parse(r.moods),credit:r.credit})),
    tag(assetId,{moods,filipino=false,credit=''}={}){
      if(!get("SELECT 1 AS found FROM audio_library l JOIN assets a ON a.id=l.id WHERE l.id=? AND l.status='ready' AND a.mime IN ('audio/mpeg','audio/wav')",assetId))fail(404,'Choose an MP3 or WAV from your audio assets.');
      if(!Array.isArray(moods)||moods.some(m=>!songMoods.includes(m))||typeof filipino!=='boolean'||typeof credit!=='string'||credit.length>300)fail(400,'Choose moods from the list and a credit of up to 300 characters.');
      if(moods.length&&get('SELECT bytes FROM assets WHERE id=?',assetId).bytes>MUSIC_MAX_BYTES)fail(413,'Automatic music takes songs of up to 128 MB. Save this one as an MP3 first.');
      if(!moods.length)run('DELETE FROM music_tags WHERE asset_id=?',assetId);
      else run('INSERT INTO music_tags VALUES (?,?,?,?,?) ON CONFLICT(asset_id) DO UPDATE SET filipino=excluded.filipino,moods=excluded.moods,credit=excluded.credit,updated=excluded.updated',assetId,filipino?1:0,JSON.stringify([...new Set(moods)]),credit.trim(),Date.now());
      publish();return {assetId,moods:[...new Set(moods)],filipino,credit:credit.trim()};
    },
    /** Music for one project. What someone already chose is left alone. */
    async choose(projectId){
      const now=music.get(projectId);if(now)return {kept:true,name:now.name};
      if(get("SELECT 1 AS found FROM audio_placements WHERE project_id=? AND scope='all'",projectId))return {kept:true,name:'your Audio Mixing music'};
      const {draft,config}=creative.read(projectId);if(!draft)fail(409,'Write the story first.');
      const text=[get('SELECT premise FROM projects WHERE id=?',projectId)?.premise??'',draft.title,draft.logline,draft.storyArc,...draft.scenes.flatMap(s=>[s.title,s.beat,s.narration,s.production?.emotion??''])].join(' '),moods=moodsOf(text),language=config.language;
      const recent=all('SELECT asset_id FROM auto_music_uses WHERE asset_id IS NOT NULL AND project_id<>? ORDER BY created DESC LIMIT 6',projectId).map(r=>r.asset_id),song=pickSong(songs(),{language,moods,recent});
      let saved,credit='';
      if(song){const path=join(media,song.id),{size}=await stat(path),mime=get('SELECT mime FROM assets WHERE id=?',song.id).mime;saved=await music.upload(projectId,{name:song.name,size,contentType:mime,stream:createReadStream(path)});credit=song.credit;}
      else{
        const seed=[...projectId].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)>>>0,7),bytes=musicFile({mood:moods[0],filipino:philippine(language),seed});
        saved=await music.upload(projectId,{name:`Made by WanderHub · ${moods[0]}${philippine(language)?' harana':''}.wav`,size:bytes.length,contentType:'audio/wav',stream:Readable.from([bytes])});
      }
      run('INSERT INTO auto_music_uses VALUES (?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET asset_id=excluded.asset_id,credit=excluded.credit,created=excluded.created',projectId,song?.id??null,credit,Date.now());
      publish();return {name:saved.name,mood:moods[0],own:!song,filipino:song?song.filipino:philippine(language),credit};
    },
    credit:projectId=>get('SELECT credit FROM auto_music_uses WHERE project_id=?',projectId)?.credit??'',
  };
}
