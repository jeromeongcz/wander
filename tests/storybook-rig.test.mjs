import test from 'node:test';
import assert from 'node:assert/strict';
import {FAMILY,VIEWS,rigParts} from '../app/shared/stick/bookrig/family.mjs';
import {assemble,trialPoses} from '../app/shared/stick/bookrig/assemble.mjs';

const person=who=>({character:who,scale:1,landmarks:{ankle:FAMILY[who].ankle},assets:VIEWS.flatMap(view=>rigParts(who,view).map(p=>({...p,view,attach:p.at,rest_rotation:p.rest,draw_order:p.order})))});
const heights=(p,view,pose)=>Object.fromEntries(assemble(p,view,pose).map(({asset:a,m})=>[a.slot.replace(/_(near|L)$/,''),m[5]]));

test('every joint of a standing person lies at the same height in all four views',()=>{
  for(const who of Object.keys(FAMILY)){const p=person(who),front=heights(p,'front',{});for(const view of VIEWS)for(const joint of ['neck','head','upper_arm','forearm','hand','thigh','lower_leg','foot'])assert.ok(Math.abs(heights(p,view,{})[joint]-front[joint])<2.6,`${who} ${view} ${joint}`);}
});
test('the bun of the mother stays behind her left ear',()=>{
  const bun=view=>rigParts('mother',view).find(p=>p.name==='hair_bun'),x=view=>{const [{m,g}]=bun(view).items,v=g[0].d.match(/-?\d*\.?\d+/g).filter((_,i)=>i%2===0).map(Number);return (Math.min(...v)+Math.max(...v))/2*m[0];};
  assert.ok(x('front')>20&&x('back')<-20&&x('left')>20&&x('right')<-20);
  const layers=Object.fromEntries(VIEWS.map(v=>[v,bun(v).layer]));assert.deepEqual(layers,{front:'back',left:'front',back:'front',right:'back'});
});
test('every part has a parent in its view, in every pose',()=>{
  for(const who of Object.keys(FAMILY)){const p=person(who);for(const view of VIEWS)for(const [name,pose] of Object.entries(trialPoses(view,who==='mother')))for(const {asset:a,m} of assemble(p,view,pose)){assert.ok(m.every(Number.isFinite),`${who} ${view} ${name} ${a.slot}`);assert.ok(a.slot==='pelvis'||a.parent);}}
});
