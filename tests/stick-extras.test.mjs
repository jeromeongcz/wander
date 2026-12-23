import assert from 'node:assert/strict';
import {test} from 'node:test';
import {drawTransition,transitionKinds} from '../app/shared/stick/transitions.mjs';
import {buildStage,styles} from '../app/shared/stick/build.mjs';

const fake=()=>{const calls=[];const ctx={calls,globalAlpha:1,fillStyle:'',save(){},restore(){ctx.globalAlpha=1},
  fillRect(...a){calls.push(['fill',ctx.globalAlpha,...a])},drawImage(image,...a){calls.push(['image',ctx.globalAlpha,...a])}};return ctx};
const drawn=(kind,progress,previous={})=>{const ctx=fake();drawTransition(ctx,100,50,kind,progress,previous);return ctx.calls};

test('each transition starts on the old picture and ends on the new one',()=>{
  assert.deepEqual(transitionKinds,['Cut','Fade','Dip to black','Wipe left','Wipe right','Flash to white']);
  for(const kind of transitionKinds)assert.deepEqual(drawn(kind,1),[],kind);
  assert.deepEqual(drawn('Cut',0),[]);
  assert.deepEqual(drawn('Fade',0),[['image',1,0,0,100,50]]);
  assert.deepEqual(drawn('Fade',.5),[['image',.5,0,0,100,50]]);
  assert.deepEqual(drawn('Wipe left',.5),[['image',1,0,0,50,50,0,0,50,50]]);
  assert.deepEqual(drawn('Wipe right',.5),[['image',1,50,0,50,50,50,0,50,50]]);
  assert.equal(drawn('Dip to black',0).at(-1)[1],1);
  assert.deepEqual(drawn('Fade',.25,null),[['fill',.75,0,0,100,50]]);
});

const none={characters:[],models:[],movements:[],effects:[]};
const actors=[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}];
const build=(extra,t=1,style=styles[0])=>buildStage({environment:'village',effect:'none',camera:'static',actors,actions:[],props:[],...extra},none,style,t,4,[],640,360);
const flat=nodes=>nodes.flatMap(n=>[n,...flat(n.children??[])]);
const mark=(kind,extra)=>({comic:[{kind,subject:'a',start:0,duration:2,...extra}]});
const added=(extra,t,style)=>build(extra,t,style).nodes.filter(n=>n.z===2.5);

test('comic marks follow the head, only while their time runs, inside the frame',()=>{
  for(const kind of ['speedlines','impact','sweat','exclaim','question']){
    assert.ok(added(mark(kind),1).length>0,kind);assert.equal(added(mark(kind),2.5).length,0,kind);
    const {view,nodes}=build({...mark(kind),shot:'close',focus:'a'});
    for(const n of nodes.filter(n=>n.z===2.5))assert.ok(Math.abs(n.x-view.x)<320/view.zoom&&Math.abs(n.y-view.y)<180/view.zoom,kind);
  }
  assert.throws(()=>build(mark('sweat',{subject:'zz'})),/zz/);
});
test('monochrome comic marks have no colour but grey and amber',()=>{
  for(const kind of ['speedlines','impact','sweat','exclaim','question'])for(const n of flat(added(mark(kind),1,'Monochrome Stickman')))
    if(n.color)assert.ok(n.color==='#e8a84a'||/^#(..)\1\1$/.test(n.color),kind+n.color);
});
test('a crowd stands behind the cast, differs, moves out of step and is limited to 30',()=>{
  const people=(extra,t=1)=>build(extra,t).nodes.filter(n=>n.z===-.12);
  const crowd={crowd:{count:200,activity:'cheer'}};
  assert.equal(people(crowd).length,30);
  assert.ok(people(crowd).every(n=>n.scale<.8));
  assert.ok(new Set(people(crowd).map(n=>JSON.stringify(n.children))).size>20);
  assert.equal(JSON.stringify(people(crowd,1)),JSON.stringify(people(crowd,1)));
  assert.notEqual(JSON.stringify(people(crowd,1)),JSON.stringify(people(crowd,1.3)));
  assert.equal(people({}).length,0);
});
