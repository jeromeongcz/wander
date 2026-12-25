/** Saved Audio Mixing placements. A placement points at a library MP3 or WAV; removing it never touches the file. */
import {randomUUID} from 'node:crypto';
import {placementProblems} from '../../shared/audio-placements.ts';

export function createPlacements({store,err}){
  const {all,get,run}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS audio_placements(
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id), scope TEXT NOT NULL CHECK(scope IN ('all','scene','shot')),
    scene_id TEXT, shot_id TEXT, asset_id TEXT NOT NULL REFERENCES assets(id), start REAL NOT NULL, source_start REAL NOT NULL, source_end REAL NOT NULL,
    gain REAL NOT NULL, fade_in REAL NOT NULL, fade_out REAL NOT NULL, revision INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL, updated INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS audio_placements_project ON audio_placements(project_id)`);
  const view=r=>({id:r.id,scope:r.scope,sceneId:r.scene_id,shotId:r.shot_id,assetId:r.asset_id,start:r.start,sourceStart:r.source_start,sourceEnd:r.source_end,gain:r.gain,fadeIn:r.fade_in,fadeOut:r.fade_out,revision:r.revision});
  // The audio library is created by its own module, so it is read when it is needed.
  const file=id=>get("SELECT a.id,a.name,a.mime,l.duration FROM assets a JOIN audio_library l ON l.id=a.id WHERE a.id=? AND a.mime IN ('audio/mpeg','audio/wav') AND l.status='ready'",id);
  const rows=projectId=>all('SELECT * FROM audio_placements WHERE project_id=? ORDER BY created,id',projectId).map(view);
  const assetOf=id=>{const f=file(id);return f?{id:f.id,mime:f.mime}:null;};
  return {
    rows,assetOf,
    /** For the editor: each placement with its file and what is wrong with it now. */
    list:(projectId,shots)=>rows(projectId).map(p=>{const f=file(p.assetId);return {...p,assetName:f?.name??null,assetSeconds:f?.duration??null,problems:placementProblems(p,shots,f?.duration??null)};}),
    save(projectId,shots,body){
      const {id,revision,scope}=body??{};
      if(!['all','scene','shot'].includes(scope))throw err(400,'Place the audio over all scenes, a scene or a shot.');
      const shot=scope==='shot'?shots.find(q=>q.id===body.shotId):null;
      const p={id:id??randomUUID(),scope,sceneId:scope==='scene'?body.sceneId??null:shot?.sceneId??null,shotId:scope==='shot'?body.shotId??null:null,assetId:body.assetId};
      for(const key of ['start','sourceStart','sourceEnd','gain','fadeIn','fadeOut']){if(typeof body[key]!=='number'||!Number.isFinite(body[key]))throw err(400,'Every time and level must be a number.');p[key]=Math.round(body[key]*1000)/1000;}
      const f=typeof body.assetId==='string'?file(body.assetId):null;
      if(!f)throw err(404,'Choose an MP3 or WAV from your assets.');
      const problems=placementProblems(p,shots,f.duration);if(problems.length)throw err(400,problems[0]);
      const now=Date.now(),values=[scope,p.sceneId,p.shotId,p.assetId,p.start,p.sourceStart,Math.min(p.sourceEnd,f.duration),p.gain,p.fadeIn,p.fadeOut];
      if(id===undefined||id===null)run('INSERT INTO audio_placements(id,project_id,scope,scene_id,shot_id,asset_id,start,source_start,source_end,gain,fade_in,fade_out,created,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',p.id,projectId,...values,now,now);
      else{
        const old=get('SELECT revision FROM audio_placements WHERE id=? AND project_id=?',id,projectId);
        if(!old)throw err(404,'That placement was removed. Add it again.');
        if(old.revision!==revision)throw err(409,'This placement changed somewhere else. Reload before saving.');
        run('UPDATE audio_placements SET scope=?,scene_id=?,shot_id=?,asset_id=?,start=?,source_start=?,source_end=?,gain=?,fade_in=?,fade_out=?,revision=revision+1,updated=? WHERE id=?',...values,now,id);
      }
      return {id:p.id,message:id?'Audio placement saved.':'Audio placement added.'};
    },
    remove(projectId,body){
      if(!get('SELECT 1 AS found FROM audio_placements WHERE id=? AND project_id=?',body?.id,projectId))throw err(404,'That placement was already removed.');
      run('DELETE FROM audio_placements WHERE id=? AND project_id=?',body.id,projectId);
      return {message:'Audio placement removed. Its file is still in Assets.'};
    },
  };
}
