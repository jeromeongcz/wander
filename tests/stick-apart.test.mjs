// Nobody ends up behind somebody else: not after a walk, not in a hug of three, and not on a bicycle.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage} from '../app/shared/stick/build.mjs';
import {flatten} from '../app/shared/stick/paint.mjs';

const child=(id,x)=>({id,x,face:1,scale:.75,color:'#d5a64e'}),adult=(id,x)=>({id,x,face:1,scale:1,color:'#d5a64e'});
const act=(subject,kind,start,duration,more)=>({subject,kind,start,duration,...more});
const bike={id:'bike',name:'Bike',category:'object',shapes:[{type:'rect',color:'#d02020',points:[-1,0,1,1],width:.05}],seats:[[0,1]]};
const none={characters:[],models:[bike],movements:[],effects:[]};
const stage=(actors,actions,more)=>({environment:'room',effect:'none',camera:'static',shot:'wide',actors,actions,props:[],...more});
const faces=(s,t,seconds)=>buildStage(s,none,'Storytime Stickman',t,seconds,[],1080,1920,false,'faces');
const xOf=(s,t,seconds)=>Object.fromEntries(faces(s,t,seconds).faces.map(f=>[f.id,f.x]));

test('people planned too close are moved apart in a shot where somebody walks or hugs as well',()=>{
  for(const action of [act('mila','walk',2,1.5,{targetX:-5}),act('mila','hug',2,2,{with:'nico'})]){
    const x=xOf(stage([adult('mila',-.8),child('nico',0)],[action]),.1,4);assert.ok(x.nico-x.mila>2.3,action.kind);
  }
});
test('whoever walks up to somebody stops beside them, on the side they came from',()=>{
  const x=xOf(stage([adult('mila',-4),child('nico',0)],[act('mila','walk',0,2,{targetX:.2})]),3.9,4);
  assert.ok(x.nico-x.mila>2.3);
});
test('people walking together keep their order and their distance',()=>{
  const x=xOf(stage([child('nico',-1.7),adult('mila',-2.7),adult('romy',-.7)],[act('mila','walk',.5,2,{targetX:-.8}),act('romy','walk',.5,2,{targetX:1.2}),act('nico','walk',.5,2,{targetX:.2})]),3.9,4);
  assert.ok(x.nico-x.mila>2.3&&x.romy-x.nico>2.3,JSON.stringify(x));
});
test('somebody can still walk past another person',()=>{
  const x=xOf(stage([adult('mila',-3),child('nico',0)],[act('mila','walk',0,3.5,{targetX:3})]),3.9,4);assert.ok(Math.abs(x.mila-3)<.1);
});
test('in a hug of three nobody stands where another one stands',()=>{
  const s=stage([adult('romy',.6),child('nico',-.7),adult('mila',-1.8)],[act('romy','hug',0,5,{with:'nico'}),act('mila','walk',0,1.3,{targetX:-.5}),act('mila','hug',1.3,3.7,{with:'romy'})]);
  for(let t=0;t<5;t+=.1){const x=xOf(s,t,5);assert.ok(x.nico-x.mila>.8&&x.romy-x.nico>.8,`${t.toFixed(1)} ${JSON.stringify(x)}`);}
});
test('two adults in a hug both show their faces',()=>{
  const x=xOf(stage([adult('romy',1.5),adult('mila',-1.5)],[act('romy','hug',0,4,{with:'mila'})]),2,4);assert.ok(x.romy-x.mila>1.3);
});
test('positions set by hand are kept, with walks and hugs too',()=>{
  const x=xOf(stage([{...adult('mila',-.8),fixed:true},child('nico',0)],[act('mila','walk',2,1.5,{targetX:-.4})]),3.9,4);assert.ok(Math.abs(x.mila+.4)<.05);
});
test('a shorter person is drawn in front of a taller one, and a rider in front of everybody',()=>{
  const z=(s,id)=>{const built=buildStage(s,none,'Storytime Stickman',1,4,[],1080,1920,false,true),face=built.faces.find(f=>f.id===id);return Math.max(...flatten(face.nodes()).map(n=>n.z));};
  const pair=stage([child('nico',-1.5),adult('romy',1.5)],[]);assert.ok(z(pair,'nico')>z(pair,'romy'));
  const ride=stage([{...adult('nico',-1.5)},child('romy',1.5)],[],{environment:'village',objects:[{id:'b',model:'bike',x:-1.5,y:0,scale:1,face:1,riders:[{actor:'nico',seat:0}]}]});
  assert.ok(z(ride,'nico')>z(ride,'romy'));
});
test('the camera follows whoever is riding',()=>{
  for(const shot of ['medium','close']){
    const s=stage([child('nico',2.8),adult('mila',-3.5)],[act('b','path',0,2.4,{points:[[2.8,0],[-1.2,0]]})],{environment:'village',shot,focus:'nico',objects:[{id:'b',model:'bike',x:2.8,y:0,scale:1,face:-1,riders:[{actor:'nico',seat:0}]}]});
    for(const t of [.2,1.2,2.8]){const {view,faces:list}=faces(s,t,3),nico=list.find(f=>f.id==='nico');assert.ok(Math.abs(nico.x-view.x)+.62*nico.size<540/view.zoom,`${shot} ${t}: the face is at ${nico.x}, the camera at ${view.x}`);}
  }
});
test('people who hug sitting down sit close, with everybody in the hug, and others keep their distance',()=>{
  const sit=id=>act(id,'sit',.2,.9),hugs=[act('mila','hug',1.7,5,{with:'romy'}),act('nico','hug',1.7,5,{with:'romy'})];
  const bench=stage([adult('romy',0),adult('mila',-1.4),child('nico',-.7),adult('lolo',2)],[...['romy','mila','nico'].map(sit),...hugs]);
  for(const t of [.1,3,6.5]){const x=xOf(bench,t,8);
    assert.ok(x.romy-x.mila<2.9,`${t} ${JSON.stringify(x)}`);assert.ok(x.nico-x.mila>.8&&x.romy-x.nico>.8,`${t} ${JSON.stringify(x)}`);assert.ok(x.lolo-x.romy>2.3,'not in the hug');}
  // Walking over and sitting down first ends close as well.
  const come=xOf(stage([adult('romy',0),adult('mila',-5)],[sit('romy'),act('mila','walk',0,2.5,{targetX:-1}),act('mila','sit',2.6,.6),act('mila','hug',3.5,3,{with:'romy'})]),5,8);
  assert.ok(come.romy-come.mila<1.7,JSON.stringify(come));
  // Without a hug, or with one of them standing, nothing changes.
  const apart=xOf(stage([adult('romy',0),adult('mila',-1.4)],['romy','mila'].map(sit)),3,8);assert.ok(apart.romy-apart.mila>2.3);
  const start=xOf(stage([adult('romy',0),adult('mila',-1.4)],[sit('romy'),act('mila','hug',3,3,{with:'romy'})]),.1,8);assert.ok(start.romy-start.mila>2.3);
});
