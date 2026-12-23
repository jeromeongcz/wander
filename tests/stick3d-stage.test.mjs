// Task 2 of the 3D plan: optional depth and view fields on today's stage, how they are validated, and the default layout.
import assert from 'node:assert/strict';
import test from 'node:test';
import {stageSchema,validateStage} from '../app/shared/stick/stage.mjs';
import {buildStage} from '../app/shared/stick/build.mjs';
import {layout3d,coverage3d,depthAt} from '../app/shared/stick3d/layout.mjs';

const ctx={characterIds:['a','b'],seconds:4,title:'3'};
const actor=(id,x,extra={})=>({id,x,face:1,scale:1,color:'#d5a64e',...extra});
const base=(over={})=>({environment:'village',effect:'none',camera:'static',actors:[actor('a',-2)],actions:[],props:[],objects:[],comic:[],...over});
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const refuses=(stage,pattern)=>assert.throws(()=>validateStage(stage,ctx),pattern);

test('an old stage validates exactly as before and gains no 3D fields',()=>{
  const out=validateStage(base(),ctx);
  assert.deepEqual(Object.keys(out.actors[0]).sort(),['color','face','id','scale','x']);
  assert.equal('view3d' in out,false);
});

test('optional depth and view fields are kept, and null means absent',()=>{
  const out=validateStage(base({actors:[actor('a',-2,{depth:null}),actor('b',1,{depth:2})],view3d:{angle:10,height:null,distance:null,fov:null},
    actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:1,targetDepth:3}],props:[{model:'x',x:0,y:0,scale:1,front:false,depth:1}]}),ctx);
  assert.equal('depth' in out.actors[0],false);
  assert.equal(out.actors[1].depth,2);
  assert.deepEqual(out.view3d,{angle:10});
  assert.equal(out.actions[0].targetDepth,3);
  assert.equal(out.props[0].depth,1);
});

test('the same stage with depth fields draws exactly the same flat picture',()=>{
  const plain=base({actors:[actor('a',-2),actor('b',1)],actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:1}]});
  const deep=base({actors:[actor('a',-2,{depth:3}),actor('b',1,{depth:-2})],actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:1,targetDepth:4}],view3d:{angle:8}});
  const designs={characters:[],models:[],movements:[],effects:[]};
  assert.deepEqual(buildStage(deep,designs,'Bold Line Stickman',1.2,3,[],480,270),buildStage(plain,designs,'Bold Line Stickman',1.2,3,[],480,270));
});

test('impossible 3D values are refused naming the shot',()=>{
  refuses(base({actors:[actor('a',0,{depth:Number.NaN})]}),/Shot 3: .*depth/);
  refuses(base({actors:[actor('a',0,{depth:40})]}),/Shot 3: .*depth/);
  refuses(base({actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:1,targetDepth:'far'}]}),/Shot 3: .*targetDepth/);
  refuses(base({view3d:{angle:80}}),/Shot 3: .*angle/);
  refuses(base({view3d:{fov:0}}),/Shot 3: .*fov/);
  // A walk that ends beyond the camera is a definite failure, not a warning.
  refuses(base({view3d:{distance:6.5},actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:1,targetDepth:-4}]}),/Shot 3: .*camera/);
  refuses(base({view3d:{distance:6.5},actors:[actor('a',0,{depth:-4})]}),/Shot 3: .*camera/);
});

test('the planner schema carries the new fields as nullable and a 2D plan leaves them null',()=>{
  const {properties}=stageSchema;
  const nullable=schema=>schema.anyOf?.some(s=>s.type==='null');
  assert.ok(nullable(properties.view3d),'view3d');
  assert.ok(nullable(properties.actors.items.properties.depth),'actor depth');
  assert.ok(nullable(properties.actions.items.properties.targetDepth),'targetDepth');
  assert.ok(nullable(properties.props.items.properties.depth),'prop depth');
  assert.ok(nullable(properties.objects.items.properties.depth),'object depth');
  for(const key of ['view3d'])assert.ok(stageSchema.required.includes(key),'strict schema: every key is required, null when unused');
});

test('layout3d is pure: same input, same layout, and it writes nothing',()=>{
  const stage=freeze(base({actors:[actor('a',-2),actor('b',-1.5)],actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:1}]}));
  const one=layout3d(stage,{seconds:4}),two=layout3d(stage,{seconds:4});
  assert.deepEqual(one,two);
  assert.equal(one.actors.length,2);
  assert.notEqual(one.actors[0].depth,one.actors[1].depth,'two characters standing together get different depths');
  assert.deepEqual(stage,freeze(base({actors:[actor('a',-2),actor('b',-1.5)],actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:1}]})),'the stage is untouched');
});

test('depth follows a walk in depth over its own time',()=>{
  const l=layout3d(base({actors:[actor('a',-2,{depth:0})],actions:[{subject:'a',kind:'walk',start:1,duration:2,targetX:1,targetDepth:-3}]}),{seconds:4});
  assert.equal(depthAt(l,'a',0),0);
  assert.equal(depthAt(l,'a',1),0);
  assert.equal(depthAt(l,'a',2),-1.5);
  assert.equal(depthAt(l,'a',3),-3);
  assert.equal(depthAt(l,'a',4),-3);
});

test('warnings name what the 3D world cannot draw or what looks wrong, and never throw',()=>{
  const text=l=>l.warnings.join('\n');
  assert.match(text(layout3d(base({effect:'rain'}),{seconds:4})),/effect rain/);
  assert.equal(text(layout3d(base({place:'cafe'}),{seconds:4})),'','a designed place is shown in 3D, so it needs no warning');
  assert.match(text(layout3d(base({actors:[actor('a',0,{depth:-4}),actor('b',.2,{depth:-4})]}),{seconds:4})),/overlap/);
  assert.match(text(layout3d(base({actors:[actor('a',0,{depth:-4})]}),{seconds:4})),/close to the camera/);
  assert.match(text(layout3d(base({actors:[actor('a',20)]}),{seconds:4})),/offscreen/);
  assert.deepEqual(layout3d(base(),{seconds:4}).warnings,[]);
});

test('every field a stage has today has a row in the 3D coverage table',()=>{
  const keys=[...Object.keys(stageSchema.properties),'place'];
  for(const key of keys)assert.ok(typeof coverage3d[key]==='string'&&coverage3d[key].length>3,`no coverage row for "${key}"`);
});
