// Storytime Stickman: painted people and rooms, a table in front, drifting camera, close-ups with a hand, its own captions, and a flash into memories.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,drawsPeople,storytime,styles} from '../app/shared/stick/build.mjs';
import {flatten,needsPaint} from '../app/shared/stick/paint.mjs';
import {validateInserts,readability} from '../app/shared/stick/inserts.mjs';
import {live,page} from '../app/shared/stick/insert-scenes.mjs';
import {drawTransition} from '../app/shared/stick/transitions.mjs';
import {withoutTable,surfaceOf} from '../app/shared/stick/placement.mjs';
import {captionsOfStyle,resolveCaptionLook,drawCaption} from '../app/shared/caption-look.ts';
import {expressions,actionKinds} from '../app/shared/stick/stage.mjs';
import {storyLook} from '../app/shared/stick/hints.mjs';

const actors=[{id:'a',x:-1.4,face:1,scale:1,color:'#12998f'},{id:'b',x:1.4,face:-1,scale:1,color:'#f07b24'}];
const stage=(extra={})=>({environment:'room',effect:'none',camera:'static',shot:'medium',actors,actions:[],props:[],objects:[],comic:[],...extra});
const designs={characters:[],models:[],movements:[],effects:[],cast:['a','b']};
const build=(s,t=1,d=designs,cues=[])=>buildStage(s,d,storytime,t,8,cues,720,1280);
const finite=v=>v===undefined?true:typeof v==='number'?Number.isFinite(v):Array.isArray(v)?v.every(finite):v&&typeof v==='object'?Object.values(v).every(finite):!String(v).includes('NaN')&&!String(v).includes('undefined');
const cup={model:'cup',x:0,y:0,scale:1,front:true,motion:'none'};
const table=out=>flatten(out.nodes).find(({z,n})=>n.kind==='art'&&Math.abs(z-1.55)<1e-6);

test('it is a style of its own whose people come from the story',()=>{
  assert.ok(styles.includes(storytime));assert.ok(drawsPeople(storytime));assert.ok(drawsPeople('Storybook Cartoon'));assert.equal(drawsPeople('Bold Line Stickman'),false);
  assert.ok(needsPaint(build(stage()).nodes));
  assert.equal(needsPaint(buildStage(stage(),designs,'Bold Line Stickman',1,8,[],720,1280).nodes),false);
});
test('every action, feeling, hairstyle and view draws with real numbers',()=>{
  for(const kind of actionKinds.filter(k=>!['custom','drive','sail','path','fly','jump','lie'].includes(k)))for(const t of [0,.7,1.9]){
    const action={subject:'a',kind,start:0,duration:3,targetX:0,with:'b',at:'b',distance:1,object:'cup'};
    assert.ok(finite(build(stage({actions:[action],props:[cup]}),t).nodes),kind+' at '+t);
  }
  for(const cut of ['bald','curly','messy','cap','long','bob','ponytail','bun'])for(const more of [{},{child:true,fem:true},{old:true,glasses:true,beard:true,moustache:true,mole:true}])for(const view of [undefined,'back']){
    const people={a:{...storyLook({name:'A'}),cut,topColor:'#12998f',...more}};
    assert.ok(finite(build(stage({actors:[{...actors[0],view}]}),1,{...designs,people}).nodes),cut);
  }
  assert.ok(expressions.length);
});
test('an arm comes out at the edge of its sleeve, and a sleeve in front of the body is shown there',()=>{
  const people={a:{...storyLook({name:'A'}),topColor:'#d5a64e'}},one=(actions,t)=>flatten(build(stage({environment:'stage',actors:[{...actors[0],x:0}],actions}),t,{...designs,people}).nodes).filter(({n})=>n.kind==='art');
  const paths=(x,out=[])=>{if(Array.isArray(x))x.forEach(i=>paths(i,out));else if(x&&typeof x==='object'){if(x.d)out.push(x);if(x.g)paths(x.g,out);}return out;},nums=d=>d.match(/-?[\d.]+/g).map(Number);
  const read=nodes=>nodes.flatMap(({n,z})=>paths(n.items).map(p=>({...p,z}))),sleevesOf=all=>all.filter(p=>p.f&&/^M\S+ \S+ L\S+ \S+ Q\S+ \S+ \S+ \S+ L\S+ \S+ Q\S+ \S+ \S+ \S+ Z$/.test(p.d)&&nums(p.d).length===16-2);
  const armsOf=all=>all.filter(p=>p.w===.105);
  const rest=read(one([],1)),arms=armsOf(rest),sleeves=sleevesOf(rest);assert.equal(arms.length,2);assert.equal(sleeves.length,2);
  arms.forEach((arm,i)=>{const [x,y]=nums(arm.d),s=nums(sleeves[i].d),end=[(s[2]+s[6])/2,(s[3]+s[7])/2],from=[(s[0]+s[8])/2,(s[1]+s[9])/2],along=(px,py)=>((px-from[0])*(end[0]-from[0])+(py-from[1])*(end[1]-from[1]))/((end[0]-from[0])**2+(end[1]-from[1])**2);assert.ok(along(x,y)>=1,'the arm starts over the cloth');assert.ok(Math.hypot(x-end[0],y-end[1])<.1,'the arm left its sleeve');});
  // Walking to the right: one arm is in front with its sleeve, the far one is behind the body.
  const walk=read(one([{subject:'a',kind:'walk',start:0,duration:3,targetX:3}],1.1)),depth=armsOf(walk).map(p=>p.z).sort((a,b)=>a-b),cloth=sleevesOf(walk).map(p=>p.z).sort((a,b)=>a-b);
  assert.ok(depth[1]-depth[0]>.03);assert.ok(Math.abs(cloth[1]-depth[1])<1e-6);assert.ok(cloth[0]<depth[1]);
});
test('things to look at bring the table to the front, and only then',()=>{
  assert.equal(table(build(stage())),undefined);
  const nodes=flatten(build(stage({props:[cup]})).nodes),at=table({nodes:build(stage({props:[cup]})).nodes});
  assert.ok(at);assert.ok(nodes.filter(({z})=>z>at.z).length>0,'the cup lies on it');
  const heads=nodes.filter(({n,z})=>n.kind==='art'&&z<1.5&&z>.7);assert.ok(heads.length>=2,'people stand behind it');
  assert.equal(table(build(stage({environment:'forest',props:[cup]}))),undefined);
});
test('a designed place gives up its own table, and nothing else',()=>{
  const r=(...points)=>({type:'rect',color:'#885522',points}),top=r(-3,1.2,3,1.5),leg=r(-2.8,0,-2.6,1.2),leg2=r(2.6,0,2.8,1.2),face=r(-2.7,1.5,2.7,1.9),stove=r(4,0,5.5,2),frame=r(-1,3,1,4);
  const shapes=[top,leg,leg2,face,stove,frame];assert.deepEqual(withoutTable(shapes,surfaceOf(shapes)),[stove,frame]);
});
test('the picture always drifts, never jumps, and the other styles hold still as before',()=>{
  const zooms=[0,2,4,6,8].map(t=>build(stage(),t).view);
  for(let i=1;i<5;i++){assert.ok(zooms[i].zoom>zooms[i-1].zoom);assert.notEqual(zooms[i].x,zooms[i-1].x);assert.ok(Math.abs(zooms[i].x-zooms[i-1].x)<.2);}
  const still=[0,1].map(t=>buildStage(stage(),designs,'Bold Line Stickman',t,3,[],720,1280).view.x);assert.equal(still[0],still[1]);
});
test('notebook, calendar and call are checked like every other insert',()=>{
  const at=(o,seconds=8)=>validateInserts([{presentation:'fullFrame',purpose:'x',start:0,duration:6,...o}],{seconds})[0];
  const note=at({preset:'notebook',title:'Utang',rows:[{label:'Bigas',value:'₱540'},{label:'Ilaw',value:'₱1,200'}],mark:2});assert.equal(note.mark,2);
  assert.equal(at({preset:'notebook',title:'Utang',rows:[{label:'Bigas',value:'₱540'}],mark:5}).mark,undefined);
  const may=at({preset:'calendar',month:5,year:2026,title:'Mayo',circles:[8,15,8]});assert.deepEqual(may.circles,[8,15]);
  assert.throws(()=>at({preset:'calendar'}),/needs a month/);assert.throws(()=>at({preset:'calendar',month:2,year:2026,circles:[30]}),/day 30/);
  const call=at({preset:'phone',layout:'call',title:'Mama'});
  for(const o of [note,may,call])for(const [w,h] of [[390,693],[390,219]]){if(w<h)assert.deepEqual(readability(o,w,h).problems,[]);for(const t of [0,.4,1,3,6])assert.ok(finite(live(o,w>=h,t)));}
  // 1 May 2026 is a Friday: sixth column, first row.
  const days=page(may,false).items.filter(i=>/^\d+$/.test(i.text??''));assert.equal(days.length,31);assert.equal(days[0].x,days[7].x);assert.ok(Math.abs(days[0].x-(5+90/7*5.5))<.01);
});
test('flash to white burns the old picture out and the new one in',()=>{
  const drawn=(p,previous)=>{const calls=[],ctx={save(){},restore(){},drawImage:()=>calls.push('old'),fillRect:()=>calls.push(+ctx.globalAlpha.toFixed(2))};drawTransition(ctx,10,10,'Flash to white',p,previous);return calls;};
  assert.deepEqual(drawn(0,{}),['old',0]);assert.deepEqual(drawn(.35,{}),[1]);assert.deepEqual(drawn(0,null),[1]);assert.deepEqual(drawn(1,{}),[]);assert.ok(drawn(.9,{})[0]<.2);
});
test('captions come with the style, in capitals, and a saved style wins',()=>{
  assert.deepEqual(captionsOfStyle('Bold Line Stickman'),[]);
  const look=resolveCaptionLook([...captionsOfStyle(storytime)]);assert.deepEqual([look.preset,look.mode,look.position],['storytime','phrase',.39]);
  assert.equal(resolveCaptionLook([...captionsOfStyle(storytime),{preset:'classic',position:'bottom'}]).preset,'classic');
  const said=[],ctx={save(){},restore(){},measureText:()=>({width:10}),fillRect(){},strokeText(){},fillText:(s,x,y)=>said.push([s,Math.round(y)])};
  drawCaption(ctx,1080,1920,'nandoon pa',look);assert.deepEqual(said,[['NANDOON PA',1129]]);
});
