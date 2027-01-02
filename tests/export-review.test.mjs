import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {exportReviewMap} from '../app/shared/export-review.mjs';
const id='shot-a',other='shot-b';
test('review timing includes teaser, intro, shot windows and outro in frame time',()=>{
  const manifest={options:{fps:30,intro:{text:'Start',seconds:1},outro:{text:'End',seconds:2}},scenes:[
    {id:'tease',shotId:id,sceneId:'scene-a',teaser:true,seconds:.5},
    {id,sceneId:'scene-a',seconds:1.06},
    {id,sceneId:'scene-a',seconds:.5,animationOffset:1.06},
    {id:other,sceneId:'scene-b',seconds:1},
  ]};
  const map=exportReviewMap(manifest,{seconds:6.066666666666666});
  assert.deepEqual(map?.moments.map(m=>[m.kind,m.start,m.end,m.shotId]),[
    ['teaser',0,.5,id],['intro',.5,1.5,undefined],['shot',1.5,2.566666666666667,id],
    ['shot',2.566666666666667,3.066666666666667,id],['shot',3.066666666666667,4.066666666666666,other],
    ['outro',4.066666666666666,6.066666666666666,undefined],
  ]);
});
test('rejects a manifest whose planned duration differs from the finished MP4',()=>{
  assert.equal(exportReviewMap({options:{fps:30},scenes:[{id,seconds:2}]},{seconds:3}),null);
});

