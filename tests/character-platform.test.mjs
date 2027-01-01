import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStage, cinema3d } from '../app/shared/stick/build.mjs';
import { firstReady, readyLooks } from '../app/shared/stick/ready-looks.mjs';

test('the asset platform stays behind the character and is absent from normal shots',()=>{
  const stage={environment:'stage',shot:'medium',camera:'static',actors:[{id:'sample',x:0,face:1,scale:1}]};
  const designs={characters:[],models:[],movements:[],effects:[],looks:{sample:firstReady+readyLooks.findIndex(x=>x.name==='Cinematic woman')}};
  const nodes=previewPlatform=>buildStage({...stage,...(previewPlatform===undefined?{}:{previewPlatform})},designs,cinema3d,1.7,4,undefined,800,800).nodes;
  const platform=list=>list.filter(n=>n.kind==='oval'&&n.z>=-.4&&n.z<=-.36);
  assert.equal(platform(nodes()).length,0);
  const front=nodes(0),turned=nodes(45),rings=platform(front);
  assert.equal(rings.length,12);
  assert.ok(rings.every(n=>n.z<0),'the platform is behind the character at depth zero');
  assert.ok(front.some(n=>n.kind==='group'&&n.z>=0),'the character is drawn in front');
  assert.notDeepEqual(rings.slice(-8),platform(turned).slice(-8),'the platform marks turn');
});
