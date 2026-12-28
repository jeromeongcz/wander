// Hands and things: a hand is on the grip point of whatever it has, from the moment it takes it until it lets go, in every view, size and style.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage} from '../app/shared/stick/build.mjs';
import {bite,gripOf,phase} from '../app/shared/stick/grips.mjs';
import {flatten} from '../app/shared/stick/paint.mjs';
import {cutoutsFor} from '../app/shared/stick3d/world.mjs';

const STYLES=['Storybook Cartoon 3D','Cinematic Cartoon 3D'],thing=(id,name,w,h)=>({id,name,category:'object',size:'hand',shapes:[{type:'rect',points:[-w/2,0,w/2,h],color:'#d9534f'}]});
const models=[thing('plate','Plate of food',1.2,.5),thing('cup','Tasa',.5,.6),thing('bayong','Bayong bag',1,1.1),thing('note','Sulat',.5,.7),thing('bread','Pandesal',.6,.4)];
const a={id:'a',x:0,face:1,scale:1,color:'#d5a64e'},kid={id:'k',x:1.4,face:-1,scale:1,color:'#4477aa'};
const build=(style,t,actions,props,actors=[a],seconds=6,figures=true)=>buildStage({environment:'room',effect:'none',camera:'static',shot:'medium',actors,objects:[],comic:[],actions,props:props.map(p=>({x:.6,y:0,scale:1,front:true,...p}))},{characters:[],models,movements:[],effects:[],cast:actors.map(p=>p.id),hints:actors.map(p=>p.id==='k'?{child:true}:{})},style,t,seconds,[],390,693,figures);
const posed=(s,i=0)=>JSON.parse(s.figures[i].key)[0];
/** Where the first prop is, as it is drawn. */
const placed=s=>{const q=s.things[0],[g]=q.nodes();return {x:q.x+g.x,y:g.y,rot:g.rot??0,holder:q.holder};};

test('each kind of thing is held in its own way',()=>{
  assert.deepEqual(models.map(m=>gripOf(m).kind),['under','around','handle','pinch','pinch']);
  assert.equal(gripOf(thing('x','Lumang kahon',1.4,1.3)).kind,'sides');assert.deepEqual(gripOf(models[0],2).box,[-1.2,0,1.2,1]);
});
test('the states follow each other: reach, contact, carry or use, return, release',()=>{
  const run=(kind,held)=>Array.from({length:101},(_,i)=>phase(kind,i/100,held)),states=l=>l.map(p=>p.state).filter((s,i,all)=>s!==all[i-1]);
  assert.deepEqual(states(run('pickup')),['reach','contact','carry']);assert.deepEqual(states(run('putdown')),['return','release','done']);
  assert.deepEqual(states(run('drink')),['reach','contact','carry','use','return','release']);
  // It is taken and let go only while the hand is where it lies, and tilted only at the lips.
  for(const kind of ['pickup','putdown','drink'])run(kind).forEach((p,i,all)=>{if(i&&p.held!==all[i-1].held)assert.ok(p.near>.99&&p.up<.01,kind+' '+i);assert.ok(p.tilt<.05||p.up>.9,kind+' '+i);});
  const b=Array.from({length:101},(_,i)=>bite(i/100));assert.ok(b.every(q=>!q.chew||!q.loaded));assert.ok(b.some(q=>q.open>.9&&q.up>.9&&q.loaded));assert.equal(b[0].up+b[100].up,0);
});
test('what is carried stays level and in the hand, in front, from the side and while walking',()=>{
  for(const style of STYLES)for(const model of ['plate','cup','bayong','note'])for(const [who,actors] of [['a',[a]],['k',[{...kid,x:0}]]]){
    const actions=[{subject:who,kind:'walk',start:1,duration:2,targetX:1.5},{subject:who,kind:'turn',direction:'left',start:4,duration:.6}];
    for(const t of [.2,1.8,2.4,3.6,5]){
      const s=build(style,t,actions,[{model,holder:who}],actors),pose=posed(s),at=placed(s),{grasp}=pose;assert.equal(at.rot,0);
      const q=grasp[0];assert.ok(Math.abs(at.x-s.figures[0].x-q.at[0])<1e-3&&Math.abs(at.y-q.at[1])<1e-3,[style,model,who,t].join());
      assert.ok(at.y>0,'over the floor');
    }
  }
});
test('nothing jumps between the table and the hand, or from hand to hand',()=>{
  const cases=[['cup',[{subject:'a',kind:'pickup',object:'cup',start:.5,duration:1.6},{subject:'a',kind:'putdown',object:'cup',start:3.5,duration:1.6}],[a]],['cup',[{subject:'a',kind:'drink',object:'cup',start:.5,duration:4}],[a]],['plate',[{subject:'a',kind:'give',with:'k',object:'plate',start:1,duration:2}],[{...a,x:-1.4},kid]]];
  for(const style of STYLES)for(const [model,actions,actors] of cases){
    // Sampled finely: a quick movement gets small steps, a jump stays large.
    let last;for(let i=0;i<360;i++){const p=placed(build(style,i/60,actions,[{model}],actors));if(last)assert.ok(Math.hypot(p.x-last.x,p.y-last.y)<.25,`${style} ${model} ${(i/60).toFixed(2)}: ${JSON.stringify([last,p])}`);last=p;}
  }
});
test('eating leaves the plate where it is, opens the mouth for the bite and chews after it',()=>{
  for(const held of [true,false]){
    const seen=Array.from({length:75},(_,i)=>build(STYLES[1],.5+i/15,[{subject:'a',kind:'eat',object:'plate',start:.5,duration:5}],[{model:'plate',...(held?{holder:'a'}:{})}])),plates=seen.map(placed);
    assert.ok(Math.max(...plates.map(p=>p.y))-Math.min(...plates.map(p=>p.y))<.12,'the plate stays');
    const mouths=seen.map(s=>{const p=posed(s);return [p.eat?.up??0,p.gesture.mouth?.b==='A'?p.gesture.mouth.p:0,p.gesture.mouth?.b==='L'];});
    assert.ok(mouths.some(([up,open])=>up>.9&&open>.8));assert.ok(mouths.some(([up,,chew])=>chew&&up<.3));
  }
});
test('fingers are drawn in front of a cup, behind a plate, and once more in the 3D world',()=>{
  // Facing us, the second hand has its fingers over the rim of the plate; from the side both are under it.
  const parts=(model,actions=[])=>flatten(build(STYLES[1],1,actions,[{model,holder:'a'}]).figures[0].nodes()).filter(o=>o.n.part==='grip').length;
  assert.ok(parts('cup')&&parts('bayong')&&parts('plate')&&!parts('plate',[{subject:'a',kind:'walk',start:0,duration:3,targetX:3}]));
  const world=cutoutsFor({style:STYLES[1],designs:{characters:[],models,movements:[],effects:[]},stage:{environment:'room',effect:'none',camera:'static',actors:[a],actions:[],objects:[],comic:[],props:[{model:'cup',x:0,y:0,scale:1,holder:'a'}]}},4,1,720).cutouts,z=id=>world.find(c=>c.id===id).position[2];
  assert.ok(z('a')<z('prop0')&&z('prop0')<z('a:grip'));
});
