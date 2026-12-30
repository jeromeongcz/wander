// What Check video remembers about a project: what somebody wants as it is, and the video that passed. The export asks here, so no way around the page skips the check.
import {CreativeError} from './creative/providers.mjs';
import {textHash} from '../shared/shot-check.ts';
import {blocking,findingKey,shotSigns,videoFindings} from '../shared/video-check.ts';

const error=(status,message,code)=>new CreativeError(status,message,code);
export function createVideoCheck({store,sequences,shotLook}){
  const {get,run}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS video_check_kept(project_id TEXT PRIMARY KEY REFERENCES projects(id), kept TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS video_check_passed(project_id TEXT PRIMARY KEY REFERENCES projects(id), signature TEXT NOT NULL, passed INTEGER NOT NULL)`);
  /** The picture and the length of each shot. What was kept counts only for the shot it was said about. */
  const marks=sheet=>new Map(sheet.shots.map(q=>[q.id,textHash(JSON.stringify([q.stage,q.seconds]))])),shotOf=key=>key.slice(0,key.indexOf(' '));
  const write=(id,keys,sheet)=>{const now=marks(sheet);run('INSERT OR REPLACE INTO video_check_kept VALUES (?,?)',id,JSON.stringify([...new Set(keys)].map(key=>[key,now.get(shotOf(key))??''])));};
  function keptIn(id,sheet){
    let rows=JSON.parse(get('SELECT kept FROM video_check_kept WHERE project_id=?',id)?.kept??'[]');if(!rows.length)return [];
    sheet??=sequences.inspect(id);
    // Kept before the shot was remembered with it: it counts for the shot as it is now.
    if(rows.some(r=>typeof r==='string')){write(id,rows.map(r=>typeof r==='string'?r:r[0]),sheet);return keptIn(id,sheet);}
    const now=marks(sheet);return rows.filter(([key,mark])=>now.get(shotOf(key))===mark).map(([key])=>key);
  }
  function keep(id,list){
    if(!get('SELECT 1 FROM projects WHERE id=?',id))throw error(404,'This project was not found.');
    if(!Array.isArray(list)||list.length>1000||list.some(k=>typeof k!=='string'||!k||k.length>1000))throw error(400,'Choose what to keep as it is.');
    const sheet=list.length?sequences.inspect(id):{shots:[]};write(id,list,sheet);return keptIn(id,sheet);
  }
  const signatureOf=sheet=>[...shotSigns(sheet).values()].join();
  /** What this server can tell by itself. What only shows in the drawn shots was seen by the page that says the video passed. */
  const open=(id,sheet)=>blocking(videoFindings(sheet,{look:shotLook.list(id),kept:keptIn(id,sheet)})).length;
  /** The video as it is now passed. `seen` is the signature of the video that was checked. */
  function pass(id,seen){
    const sheet=sequences.inspect(id),signature=signatureOf(sheet);
    if(seen!==signature)throw error(409,'The video changed while it was checked. Check it again.');
    if(open(id,sheet))throw error(409,'Check video still has something to fix or keep.');
    run('INSERT OR REPLACE INTO video_check_passed VALUES (?,?,?)',id,signature,Date.now());
  }
  function passed(id){
    const row=get('SELECT signature FROM video_check_passed WHERE project_id=?',id);if(!row)return false;
    const sheet=sequences.inspect(id);return row.signature===signatureOf(sheet)&&!open(id,sheet);
  }
  /** Refuses a whole video that did not pass Check video as it is now. */
  function require(id){
    if(!passed(id))throw error(409,'This video has not passed Check video as it is now. In Video Production, press Continue to Publish & Export and it is checked.','video_check');
  }
  return {kept:id=>keptIn(id),keep,pass,passed,require,signatureOf};
}
