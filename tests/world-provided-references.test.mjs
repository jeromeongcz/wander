import test from 'node:test';
import assert from 'node:assert/strict';
import {builtInWorlds} from '../app/shared/worlds/world.mjs';
import {worldReferences,suppliedInRoom} from '../app/shared/worlds/provided.mjs';
import {portraitLinks} from '../app/shared/stick/portraits.mjs';
import {buildStage} from '../app/shared/stick/build.mjs';
import {peopleOf} from '../app/shared/stick/hints.mjs';

test('world references use room furnishings and preserve objects needed for actions',()=>{
  const world=builtInWorlds[0].world;
  const stage={props:[{model:'plates',instance:'one'},{model:'held',instance:'two',holder:'r'}],actions:[]};
  const draft={environments:[{name:'Kitchen',identity:{id:'k'}}],props:[{id:'plates',name:'Apat na plato'},{id:'held',name:'Plate'},{id:'phone',name:'Cellphone'}],
    scenes:[{environment:'Kitchen',production:{id:'scene',shots:[{stage:{...stage,props:[...stage.props,{model:'phone'}]}}]}}]};
  const provided=worldReferences(draft,{},world);
  assert.ok(provided.environments['place-k']);
  assert.ok(provided.objects.plates);
  assert.equal(provided.objects.held,undefined);
  assert.equal(provided.objects.phone,undefined);
  assert.equal(suppliedInRoom('Apat na plato','kitchen'),true);
  assert.equal(suppliedInRoom('Apat na plato','bedroom'),false);
});

test('pictures use named or explicitly selected cast and render their actual designs',()=>{
  const characters=[{name:'Tatay Ruben',identity:{id:'r',fields:{Age:'55',Hair:'gray hair',Clothing:'blue shirt'}}},
    {name:'Lia',identity:{id:'l',fields:{Age:'20',Hair:'long black hair',Clothing:'yellow blouse'}}}];
  const draft={characters,props:[{id:'photo',name:'Larawan ni Ruben'},{id:'family',name:'Family photo'}]};
  assert.deepEqual(portraitLinks(draft),{photo:['r'],family:[]});
  draft.portraitLinks={family:['r','l']};
  const links=portraitLinks(draft);
  assert.deepEqual(links.family,['r','l']);
  const designs={characters:[],models:[{id:'family',name:'Family photo',shapes:[{type:'rect',color:'#735432',points:[-1,0,1,2],width:.02,glow:false}]}],
    movements:[],effects:[],cast:['r','l'],people:peopleOf('Cinematic Cartoon',characters),portraits:links};
  const stage={environment:'stage',camera:'static',effect:'none',actors:[],actions:[],props:[],objects:[{id:'p',model:'family',x:0,y:0,scale:1,face:1}]};
  const nodes=buildStage(stage,designs,'Cinematic Cartoon',1,4,[],640,360).nodes;
  const windows=rows=>rows.flatMap(n=>n.kind==='window'?[n]:n.children?windows(n.children):[]);
  const pictures=windows(nodes);
  assert.equal(pictures.length,2);
  assert.notDeepEqual(pictures[0].nodes,pictures[1].nodes);
});
