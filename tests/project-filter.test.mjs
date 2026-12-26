import assert from 'node:assert/strict';
import test from 'node:test';
import {filterProjects,noFilter,projectStage} from '../app/client/project-filter.ts';

const at=(d,h=12)=>new Date(2026,11,d,h).getTime();
const gate=visuals=>({plan:true,visuals,compose:visuals,max:visuals?3:1});
const out=(project_id,state,more={})=>({project_id,state,options:{sceneId:null},...more});
const projects=[['draft','Si Kuya Santa',20],['ready','Ang Bangko ni Lolo',22],['exporting','Lolo at Lola',23],['done','Ang Isang Pirasong Manok',24],
  ['changed','Maliit na bilog',25],['scene','Mamaya Na, Nay',25],['ai','Ang Hiling ni Nico',25]].map(([id,title,d])=>({id,title,updated:at(d)}));
const work={gates:{draft:gate(false),ready:gate(true),exporting:gate(true),done:gate(true),changed:gate(true),scene:gate(true),ai:gate(true)},
  exports:[out('exporting','running'),out('done','failed'),out('done','completed'),out('changed','completed',{sequenceStale:true}),out('scene','completed',{options:{sceneId:'s1'}})],
  autopilot:[{projectId:'ai',state:'running'},{projectId:'ready',state:'completed'}]};
const ids=(tab,filter={})=>filterProjects(projects,tab,{...noFilter,...filter},work).map(p=>p.id);

test('each project is in the right tab, and finished ones only under All',()=>{
  assert.deepEqual(ids('progress'),['draft','exporting','ai']);
  assert.deepEqual(ids('review'),['ready','changed','scene']);
  assert.deepEqual(ids('all'),projects.map(p=>p.id));
  assert.equal(projectStage('done',work),'finished');
  assert.equal(projectStage('ready',{...work,exports:[out('ready','completed',{options:{sceneId:null,resolution:'360p'}})]}),'review','a small test video does not finish a project');
  assert.equal(projectStage('new',{gates:{},exports:[]}),'progress','a project without saved work yet');
});

test('name and date filters narrow the chosen tab',()=>{
  assert.deepEqual(ids('all',{name:'  LOLO '}),['ready','exporting']);
  assert.deepEqual(ids('review',{name:'lolo'}),['ready']);
  assert.deepEqual(ids('all',{from:'2026-12-23',to:'2026-12-24'}),['exporting','done']);
  assert.deepEqual(ids('review',{from:'2026-12-25'}),['changed','scene']);
  assert.deepEqual(ids('review',{name:'ang',from:'2026-12-25'}),[]);
  const edges=[at(24,0),at(24,24)-1,at(24,24)].map((updated,i)=>({id:i,title:'',updated}));
  assert.deepEqual(filterProjects(edges,'all',{...noFilter,from:'2026-12-24',to:'2026-12-24'},work).map(p=>p.id),[0,1],'the whole last day counts, in local time');
});
