import {cleanDesigns} from '../app/shared/stick/designs.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildStage,styles} from '../app/shared/stick/build.mjs';
import {cleanCharacters} from '../app/shared/stick/models.mjs';

const none={characters:[],models:[],movements:[],effects:[]};
const person=(id,x)=>({id,x,face:1,scale:1,color:'#d5a64e'});
const build=(extra,style=styles[0],t=1)=>buildStage({environment:'village',effect:'none',camera:'static',actors:[person('a',0)],actions:[],props:[],...extra},none,style,t,4,[],1280,720);
const flat=nodes=>nodes.flatMap(n=>n.kind==='group'?flat(n.children):[n]);
const light=hex=>[1,3,5].reduce((sum,i)=>sum+parseInt(hex.slice(i,i+2),16),0)/3;

test('minimal line is mostly paper, and hand-drawn boxes are not ruled straight',()=>{
  const room=style=>build({environment:'room'},style);
  assert.ok(light(room('Minimal Line Stickman').view.background)>225);
  assert.ok(light(room(styles[0]).view.background)<225);
  const skewed=style=>flat(room(style).nodes).filter(n=>n.kind==='poly'&&n.points.length>4).length;
  assert.ok(skewed('Hand-Drawn Stickman')>skewed(styles[0])+5);
});
test('built-in characters differ by id and keep their look between shots',()=>{
  const hair=actors=>{const out=build({environment:'stage',actors});return JSON.stringify(out.nodes).replaceAll(/"x":-?[\d.]+/g,'')};
  const ids=['lito','nena','tatay','ben','mara','jun'];
  assert.ok(new Set(ids.map(id=>hair([person(id,0)]))).size>=3);
  assert.equal(hair([person('mara',0)]),hair([person('mara',0)]));
});
test('a medium shot shows the whole character, and everyone when nobody is the focus',()=>{
  const inside=(view,x,y)=>Math.abs(x-view.x)<640/view.zoom&&Math.abs(y-view.y)<360/view.zoom;
  const one=build({shot:'medium'}).view;
  assert.ok(inside(one,0,0)&&inside(one,0,4.4));
  const two=build({shot:'medium',actors:[person('a',-1.5),person('b',1.5)]}).view;
  assert.ok(inside(two,-2.6,2)&&inside(two,2.6,2));
});
test('a sitting character has a seat and feet out in front',()=>{
  const sit={environment:'stage',actions:[{subject:'a',kind:'sit',start:0,duration:.5}]};
  const count=extra=>flat(build(extra).nodes).length;
  assert.ok(count(sit)>count({environment:'stage'}));
  const groups=out=>out.nodes.filter(n=>n.kind==='group');
  assert.notDeepEqual(groups(build(sit)),groups(build({environment:'stage'})));
});

test('an oversized designed head is brought back to a person-sized one',()=>{
  const box=points=>[{type:'rect',color:'#a08060',points,width:.1}];
  const [c]=cleanCharacters([{id:'a',head:box([-2.6,-3,2.6,3]),torso:box([-.5,0,.5,1.2])}]);
  assert.ok(Math.max(...c.head[0].points.map(Math.abs))<=1.7);
  assert.deepEqual(c.torso[0].points,[-.5,0,.5,1.2]);
});

test('everyone in one cast gets their own look, kept in shots that show fewer of them',()=>{
  const cast=['c3','c126','c193','c199','c249','c274'];
  // The background and weather are the same each time, so what differs is the person.
  const look=id=>{const out=buildStage({environment:'stage',effect:'none',camera:'static',actors:[person(id,0)],actions:[],props:[]},{...none,cast},styles[0],1,4,[],1280,720);return JSON.stringify(out.nodes).replaceAll(/"x":-?[\d.]+/g,'')};
  assert.equal(new Set(cast.map(look)).size,6);
});

test('a designed person still has thin black stick limbs, whatever limbs the design asks for',()=>{
  const part={color:'#123456',width:.3},box=color=>({type:'rect',color,points:[-.5,0,.5,1],width:0,glow:false});
  const design={id:'lina',type:'human',skin:'#d9a982',head:[box('#d9a982')],torso:[box('#654321')],limbs:{upperArm:part,forearm:part,thigh:part,shin:part}};
  for(const style of styles){
    const drawn=JSON.stringify(buildStage({environment:'stage',effect:'none',camera:'static',actors:[person('lina',0)],actions:[],props:[]},{...none,characters:cleanDesigns({characters:[design]}).characters},style,1,4,[],1280,720).nodes).toLowerCase();
    assert.ok(!drawn.includes('#123456'),style);
  }
});

test('a chosen ready-made look is kept with the plan and decides how the built-in figure is drawn',()=>{
  assert.deepEqual(cleanDesigns({looks:{lina:2,'../x':1,mara:99,jun:'2'}}).looks,{lina:2});
  const drawn=looks=>JSON.stringify(buildStage({environment:'stage',effect:'none',camera:'static',actors:[person('lina',0)],actions:[],props:[]},{...none,cast:['lina'],looks},styles[0],1,4,[],1280,720).nodes);
  assert.notEqual(drawn({lina:2}),drawn({}));
  assert.equal(drawn({lina:0}),drawn({}),'first in the cast already has the first look');
});
