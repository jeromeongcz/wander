import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createStore} from '../app/server/store.mjs';
import {stickProject} from './helpers/stick-project.mjs';

test('a project planned with pictures still opens, asks to be regenerated and keeps its files',async t=>{
  const f=await stickProject(t),base=`/projects/${f.id}/sequences`;
  const picture=Buffer.from('an old picture'),file=join(f.dir,'media','old-picture');
  await writeFile(file,picture);
  const store=createStore(join(f.dir,'wanderer.sqlite'));
  store.run("INSERT INTO assets(id,scene_id,project_id,name,mime,bytes,created) VALUES ('old-picture',NULL,?,'old.png','image/png',?,1)",f.id,picture.length);
  const row=store.get('SELECT draft FROM creative_plans WHERE project_id=?',f.id),draft=JSON.parse(row.draft);
  for(const scene of draft.scenes)for(const shot of scene.production.shots){
    delete shot.stage;
    shot.sequences=[{id:shot.id+'-bg',name:'Background',kind:'background',subjectId:'',track:'background',start:0,end:shot.seconds,speed:1,loop:false,hold:true,method:'static',
      perspective:'',description:'A forest',action:'',positive:'forest',negative:'',alpha:false,poses:[],frameHint:1,continuity:'',reuseKey:''}];
  }
  delete draft.stickDesigns;
  store.run('UPDATE creative_plans SET draft=? WHERE project_id=?',JSON.stringify(draft),f.id);
  const rows=()=>JSON.stringify(store.all('SELECT * FROM assets ORDER BY id'));
  const before=rows();

  const sheet=await f.ok(base);
  assert.equal(sheet.shots.length,1);
  assert.equal(sheet.needsRegeneration,true);
  for(const [path,body] of [['/preview',{shotId:sheet.shots[0].id,fps:30}],['/preview',{all:true,fps:30}],['/approve-shots',{shotId:sheet.shots[0].id,fps:30}]]){
    const r=await f.call(base+path,body);
    assert.equal(r.status,409,path);
    assert.equal(r.body.error,'Regenerate this scene to draw it as stickman.',path);
  }
  assert.equal(rows(),before);
  store.close();
  assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),createHash('sha256').update(picture).digest('hex'));
});
