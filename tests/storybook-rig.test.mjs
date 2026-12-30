import test from 'node:test';
import assert from 'node:assert/strict';
import {FAMILY,VIEWS,armParts,rigParts,torso} from '../app/shared/stick/bookrig/family.mjs';
import {wigs} from '../app/shared/stick/bookrig/wigs.mjs';
import {assemble,trialPoses} from '../app/shared/stick/bookrig/assemble.mjs';

// A baby in a blanket has no arms and no legs to compare.
const limbed=Object.keys(FAMILY).filter(who=>!FAMILY[who].bundle);
const person=who=>({character:who,scale:1,landmarks:{ankle:FAMILY[who].ankle},assets:VIEWS.flatMap(view=>rigParts(who,view).map(p=>({...p,view,attach:p.at,rest_rotation:p.rest,draw_order:p.order})))});
const heights=(p,view,pose)=>Object.fromEntries(assemble(p,view,pose).map(({asset:a,m})=>[a.slot.replace(/_(near|L)$/,''),m[5]]));

test('every joint of a standing person lies at the same height in all four views',()=>{
  for(const who of limbed){const p=person(who),front=heights(p,'front',{});for(const view of VIEWS)for(const joint of ['neck','head','upper_arm','forearm','hand','thigh','lower_leg','foot'])assert.ok(Math.abs(heights(p,view,{})[joint]-front[joint])<2.6,`${who} ${view} ${joint}`);}
});
test('the bun of the mother stays behind her left ear',()=>{
  const bun=view=>rigParts('mother',view).find(p=>p.name==='hair_bun'),x=view=>{const [{m,g}]=bun(view).items,v=g[0].d.match(/-?\d*\.?\d+/g).filter((_,i)=>i%2===0).map(Number);return (Math.min(...v)+Math.max(...v))/2*m[0];};
  assert.ok(x('front')>20&&x('back')<-20&&x('left')>20&&x('right')<-20);
  const layers=Object.fromEntries(VIEWS.map(v=>[v,bun(v).layer]));assert.deepEqual(layers,{front:'back',left:'front',back:'front',right:'back'});
});
test('every part has a parent in its view, in every pose',()=>{
  for(const who of Object.keys(FAMILY)){const p=person(who);for(const view of VIEWS)for(const [name,pose] of Object.entries(trialPoses(view,['skirt','dress'].includes(FAMILY[who].lower))))for(const {asset:a,m} of assemble(p,view,pose)){assert.ok(m.every(Number.isFinite),`${who} ${view} ${name} ${a.slot}`);assert.ok(a.slot==='pelvis'||a.parent);}}
});
test('both arms are there in every view, as long and as wide, with the far one behind the body',()=>{
  const wide=q=>{const xs=[];(function walk(i){if(Array.isArray(i))i.forEach(walk);else if(i?.d&&!i.m)xs.push(...i.d.match(/-?\d*\.?\d+/g).filter((_,k)=>k%2===0).map(Number));})(q.items.flat(9).filter(i=>i?.f));return Math.max(...xs)-Math.min(...xs);};
  for(const who of limbed){
    const arm=(view,part,end)=>rigParts(who,view).find(q=>q.name===`${part}_${end}`);
    for(const part of ['upper_arm','forearm','hand']){const sizes=VIEWS.flatMap(v=>(['left','right'].includes(v)?['near','far']:['L','R']).map(e=>wide(arm(v,part,e))));assert.ok(Math.max(...sizes)-Math.min(...sizes)<1,`${who} ${part} ${sizes}`);}
    for(const view of ['left','right']){const torso=rigParts(who,view).find(q=>q.name==='torso').order;assert.ok(arm(view,'upper_arm','far').order<torso&&arm(view,'upper_arm','near').order>torso);}
  }
});
test('a ponytail hangs from the middle of the nape, before the blouse and the arms from behind',()=>{
  const parts=rigParts('teengirl','back'),tail=parts.find(q=>q.name==='hair_tail');assert.ok(parts.every(q=>q===tail||q.order<tail.order));
  for(const name of ['sidepony','lowpony','sidebraid'])assert.equal(wigs[name].tail.x,0,name);
});
test('a resting sleeve of the father hangs beside his chest pockets and never over them',()=>{
  const p=FAMILY.father,points=d=>d.match(/-?\d*\.?\d+/g).map(Number).reduce((o,v,i)=>(i%2?o.at(-1).push(v):o.push([v]),o),[]),shapes=(q,o=[])=>{if(Array.isArray(q))q.forEach(x=>shapes(x,o));else if(typeof q?.f==='string'&&q.d)o.push(points(q.d));return o;};
  const wide=q=>Math.max(...q.map(a=>a[0]))-Math.min(...q.map(a=>a[0])),pockets=shapes(torso(p,'front')).filter(q=>q.length<8&&wide(q)>60&&wide(q)<80);assert.equal(pockets.length,4,'two pockets with their flaps');
  for(const s of [-1,1])for(const a of [.05,.14,.25]){
    const sleeve=shapes(armParts(p,'front',s).upper)[0].map(([x,y])=>[s*p.x.shoulder+x*Math.cos(a)+s*y*Math.sin(a),p.waist-p.shoulder+y*Math.cos(a)-s*x*Math.sin(a)]);
    for(const [x,y] of pockets.flat())if(x*s>0)for(const [u,v] of sleeve)if(Math.abs(v-y)<6)assert.ok(s*(u-x)>0,`arm ${s} at ${a}: ${(s*(u-x)).toFixed(1)}`);
  }
  // Held out for a wave, the sleeve ends at the armhole: nothing of it lies on a pocket or further in on the chest.
  for(const s of [-1,1])for(const [x,y] of shapes(armParts(p,'front',s,p.arm,1).upper).flat())assert.ok(p.x.shoulder+Math.sin(1.72)*y+Math.cos(1.72)*s*x>108,`sleeve ${s} reaches onto the chest`);
});
