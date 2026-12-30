import assert from 'node:assert/strict';
import test from 'node:test';
import {filterProjects,noFilter,projectStage,synopsisOf} from '../app/client/project-filter.ts';

const at=(d,h=12)=>new Date(2026,11,d,h).getTime();
const gate=visuals=>({plan:true,visuals,compose:visuals,max:visuals?3:1});
const out=(project_id,state,more={})=>({project_id,state,options:{sceneId:null},...more});
const projects=[['draft','Si Kuya Santa',20],['ready','Ang Bangko ni Lolo',22],['exporting','Lolo at Lola',23],['done','Ang Isang Pirasong Manok',24],
  ['changed','Maliit na bilog',25],['scene','Mamaya Na, Nay',25],['ai','Ang Hiling ni Nico',25],['stopped','Ang Tatay sa Gate',26],['paused','Bago ang Lunes',26],['cancelled','Ang Upuan',26],['redone','Kalan ni Lola',26],['heldexport','Hagdan',26]].map(([id,title,d])=>({id,title,updated:at(d)}));
const work={gates:{draft:gate(false),ready:gate(true),exporting:gate(true),done:gate(true),changed:gate(true),scene:gate(true),ai:gate(true),stopped:gate(true),redone:gate(true),heldexport:gate(true)},
  exports:[out('exporting','running'),out('done','failed'),out('done','completed'),out('changed','completed',{sequenceStale:true}),out('scene','completed',{options:{sceneId:'s1'}}),out('redone','completed'),out('heldexport','paused')],
  autopilot:[{projectId:'ai',state:'running'},{projectId:'ready',state:'completed'},{projectId:'stopped',state:'stopped'},{projectId:'paused',state:'paused'},{projectId:'cancelled',state:'cancelled'},{projectId:'redone',state:'stopped'}]};
const ids=(tab,filter={})=>filterProjects(projects,tab,{...noFilter,...filter},work).map(p=>p.id);

test('each project is in the right tab',()=>{
  assert.deepEqual(ids('running'),['exporting','ai']);
  assert.deepEqual(ids('continue'),['stopped','paused','cancelled','heldexport'],'also when every shot is approved');
  assert.deepEqual(ids('draft'),['draft']);
  assert.deepEqual(ids('finished'),['done','redone'],'an exported video stays finished after a stopped run');
  assert.deepEqual(ids('review'),['ready','changed','scene']);
  assert.deepEqual(ids('all'),projects.map(p=>p.id));
  assert.deepEqual(['running','continue','review','draft','finished'].flatMap(t=>ids(t)).sort(),ids('all').sort(),'each project is in one tab');
  assert.equal(projectStage('ready',{...work,exports:[out('ready','completed',{options:{sceneId:null,resolution:'360p'}})]}),'review','a small test video does not finish a project');
  assert.equal(projectStage('new',{gates:{},exports:[]}),'draft','a project without saved work yet');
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

test('a card tells the synopsis of the notes first, then that of the plan',()=>{
  const plan={logline:'One day.',storyArc:'They go home.'};
  assert.deepEqual(synopsisOf('(Our Neighbour)\r\n\r\nSynopsis: Gabi lang\r\nlumalabas siya.\r\n\r\nCharacters: Migo',plan),['Gabi lang\nlumalabas siya.']);
  assert.deepEqual(synopsisOf('synopsis:\nAt the end',null),['At the end']);
  assert.deepEqual(synopsisOf('Synopsis:\n\nCharacters: Migo',plan),['One day.','They go home.']);
  assert.deepEqual(synopsisOf('My synopsis: is not one',plan),['One day.','They go home.']);
  assert.deepEqual(synopsisOf('',{logline:'Same',storyArc:'Same'}),['Same']);
  assert.deepEqual(synopsisOf('',null),[]);
});
