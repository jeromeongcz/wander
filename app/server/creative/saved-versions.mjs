// Saved versions of a plan. The drawings of its places are nearly all of its size and seldom change, so each different drawing is stored once
// for a project, and a version names the ones it uses. A version that still holds its drawings itself reads the same.
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';

export const savedVersionTables=`CREATE TABLE IF NOT EXISTS creative_history_drawings (
  project_id TEXT NOT NULL REFERENCES projects(id), hash TEXT NOT NULL, drawing TEXT NOT NULL, PRIMARY KEY(project_id,hash));`;
const nameOf=model=>typeof model?.savedDrawing==='string'&&Object.keys(model).length===1?model.savedDrawing:null;
const withModels=(draft,change)=>Array.isArray(draft?.stickDesigns?.models)?{...draft,stickDesigns:{...draft.stickDesigns,models:draft.stickDesigns.models.map(change)}}:draft;
/** The text of a version with its drawings taken out, and those drawings by name. */
export function packVersion(draft){
  const drawings=new Map();
  const text=JSON.stringify(withModels(draft,model=>{
    if(nameOf(model))return model;
    const drawing=JSON.stringify(model),hash=createHash('sha256').update(drawing).digest('hex');
    drawings.set(hash,drawing);return {savedDrawing:hash};
  }));
  return {text,drawings};
}
/** The draft of a saved version. Pass the same `seen` for several versions of one project to read each drawing once; they then share it, so only read them. */
export function readVersion(store,id,text,seen=new Map()){
  return withModels(JSON.parse(text),model=>{
    const hash=nameOf(model);if(!hash)return model;
    if(!seen.has(hash)){
      const row=store.get('SELECT drawing FROM creative_history_drawings WHERE project_id=? AND hash=?',id,hash);
      if(!row)throw new Error('A drawing of this saved version is missing.');
      seen.set(hash,JSON.parse(row.drawing));
    }
    return seen.get(hash);
  });
}
const keepDrawings=(store,id,drawings)=>{for(const [hash,drawing] of drawings)store.run('INSERT OR IGNORE INTO creative_history_drawings VALUES (?,?,?)',id,hash,drawing);};
/** Saves a version once; a version that is already there stays as it is. */
export function saveVersion(store,id,c,created){
  const {text,drawings}=packVersion(c.draft);
  keepDrawings(store,id,drawings);
  store.run('INSERT OR IGNORE INTO creative_history VALUES (?,?,?,?,?)',id,c.version,text,c.approved,created);
}
/** Keeps the newest 30 versions and the last approved one, and only the drawings they use. */
export function dropOldVersions(store,id){
  if(!store.run('DELETE FROM creative_history WHERE project_id=? AND version NOT IN (SELECT version FROM creative_history WHERE project_id=? ORDER BY version DESC LIMIT 30) AND version IS NOT (SELECT MAX(version) FROM creative_history WHERE project_id=? AND approved IS NOT NULL)',id,id,id).changes)return;
  store.run(`DELETE FROM creative_history_drawings WHERE project_id=? AND hash NOT IN (
    SELECT m.value->>'$.savedDrawing' FROM creative_history h, json_each(CASE WHEN json_valid(h.draft) THEN h.draft END,'$.stickDesigns.models') m
    WHERE h.project_id=? AND m.value->>'$.savedDrawing' IS NOT NULL)`,id,id);
}
/** Whether two texts of a version hold the same plan, however their drawings are stored. */
export const sameVersion=(a,b)=>{try{return a===b||packVersion(JSON.parse(a)).text===packVersion(JSON.parse(b)).text;}catch{return false;}};

/**
 * Takes the drawings out of versions saved before this was done, or imported from an older package. The database is copied once before the first change,
 * and a version is only changed when it reads back exactly the same. It is not needed for the app to work, so a full disk does not stop a start.
 */
export async function shrinkHistory(store,dir){
  const large=store.all('SELECT project_id,version FROM creative_history WHERE octet_length(draft)>1000000 ORDER BY project_id,version');
  // A version can stay large without its drawings, so look inside before copying the whole database.
  const packable=({project_id:id,version})=>{
    const original=store.get('SELECT draft FROM creative_history WHERE project_id=? AND version=?',id,version).draft;
    try{const draft=JSON.parse(original),packed=packVersion(draft);return packed.drawings.size&&JSON.stringify(draft)===original?{original,...packed}:null;}catch{return null;}
  };
  if(!large.some(packable))return 0;
  const folder=join(dir,'db-backups'),copy=join(folder,'before-smaller-history.sqlite');let changed=0;
  try{
    console.log('[WanderHub] Making the saved versions of your plans smaller. This is done once and can take a minute or two.');
    if(!existsSync(copy)){
      await mkdir(folder,{recursive:true,mode:0o700});
      try{await store.backup(copy+'.part');await rename(copy+'.part',copy);}finally{await rm(copy+'.part',{force:true});}
    }
    for(const row of large)store.tx(()=>{
      const packed=packable(row);if(!packed)return;
      keepDrawings(store,row.project_id,packed.drawings);
      if(JSON.stringify(readVersion(store,row.project_id,packed.text))!==packed.original)return;
      store.run('UPDATE creative_history SET draft=? WHERE project_id=? AND version=?',packed.text,row.project_id,row.version);changed++;
    });
    // The file keeps its size until it is written again without the empty space.
    if(store.get('PRAGMA freelist_count').freelist_count*store.get('PRAGMA page_size').page_size>50_000_000){store.exec('VACUUM');store.exec('PRAGMA wal_checkpoint(TRUNCATE)');}
  }catch(error){console.error('[WanderHub] The saved versions could not be made smaller:',error.message);}
  return changed;
}
