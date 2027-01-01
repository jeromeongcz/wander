import test from 'node:test';
import assert from 'node:assert/strict';
import {outdoorFeatures,outdoorAt,providedMatches} from '../app/shared/worlds/outdoor.mjs';
import {anchorsAt,placeWorldStages} from '../app/shared/worlds/anchors.mjs';
import {solidVolumes,walkMap} from '../app/shared/worlds/walk.mjs';
import {navigationTargets} from '../app/shared/worlds/navigation.mjs';
import {placesIn} from '../app/shared/worlds/spots.mjs';
test('outdoor targets share world coordinates and benches remain solid',()=>{
 const world={name:'Town',time:'day',items:[{type:'civic',kind:'market',x:0,z:0,turn:Math.PI/2},{type:'civic',kind:'terminal',x:30,z:0}]};
 const market=placesIn(world).find(p=>p.key==='market'),fruit=outdoorFeatures(world).find(f=>f.id==='outdoor-0/fruit/2/11');
 assert.ok(fruit&&providedMatches('fruit','orange'));assert.ok(outdoorAt(world,market).some(f=>f.id===fruit.id));
 assert.ok(anchorsAt(world,market).some(f=>f.id===fruit.id&&f.provided==='fruit'));
 const bench=navigationTargets(world).find(t=>t.id==='outdoor-1/bench/0');
 assert.ok(bench);assert.ok(solidVolumes(world).some(v=>v.id===bench.id));
 assert.ok(walkMap(world).blockedAt(bench.x,bench.z));
 const stage={props:[{model:'orange',instance:'o',anchor:fruit.id}],actions:[]};
 assert.equal(placeWorldStages([{id:'s',world,spot:market,stage}],[{id:'orange',name:'Orange'}]).get('s').bindings.o.providedId,fruit.id);
});
