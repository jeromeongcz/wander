// One unreadable saved plan must not keep the app, and every other project in it, from starting.
import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {start} from '../app/server/index.mjs';
import {stickProject} from './helpers/stick-project.mjs';

test('the app starts with a damaged plan, says so on that project and still opens the others',async t=>{
  const f=await stickProject(t),other=(await f.ok('/projects',{title:'Other',kind:'Folklore',format:'16:9'},201)).id;
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  const draft=JSON.parse(db.prepare('SELECT draft FROM creative_plans WHERE project_id=?').get(f.id).draft);
  delete draft.title;
  db.prepare('UPDATE creative_plans SET draft=? WHERE project_id=?').run(JSON.stringify(draft),f.id);
  db.prepare("INSERT INTO creative_jobs(id,project_id,process,route,state,stage,created,updated) VALUES ('left',?,'plan','{}','running','Planning',1,1)").run(other);
  db.close();
  const again=await start({port:0,dir:f.dir});
  try{
    const state=await fetch(`http://127.0.0.1:${again.port}/api/state?project=${f.id}`).then(r=>r.json());
    assert.equal(state.creative[f.id].unreadable,true);
    assert.ok(state.projects.some(p=>p.id===other));assert.ok(!state.creative[other]?.unreadable);
    assert.equal(state.jobs.find(j=>j.id==='left').state,'interrupted','work left running is still closed');
  }finally{await again.close();}
});
