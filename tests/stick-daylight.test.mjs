import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildStage,styles} from '../app/shared/stick/build.mjs';
import {dayTimes} from '../app/shared/stick/kinds.mjs';

const none={characters:[],models:[],movements:[],effects:[]};
const build=(extra,style='plain')=>buildStage({environment:'village',effect:'none',camera:'static',actors:[],actions:[],props:[],...extra},none,style,1,4,[],640,360);
const light=hex=>[1,3,5].reduce((sum,i,n)=>sum+parseInt(hex.slice(i,i+2),16)*[.2126,.7152,.0722][n],0)/255;
const colours=nodes=>nodes.flatMap(n=>n.children?colours(n.children):[n.color]);

test('the six times differ in every style, and day is the default',()=>{
  for(const style of styles){
    const out=dayTimes.map(time=>JSON.stringify(build({time},style)));
    assert.equal(new Set(out).size,6,style);assert.equal(out[1],JSON.stringify(build({},style)));
  }
});
test('night darkens the scene, shows moon and stars outdoors, and keeps windows lit',()=>{
  for(const style of styles){
    const night=build({time:'night'},style);
    assert.ok(light(night.view.background)<light(build({},style).view.background),style);
    assert.ok(light('#fff4de')-light(night.view.background)>.4,style);
  }
  assert.ok(colours(build({time:'night'}).nodes).includes('#f6d39b'));
  assert.ok(build({time:'night'}).nodes.length>build({time:'sunset'}).nodes.length);
  assert.equal(build({time:'night',environment:'room'}).nodes.length,build({environment:'room'}).nodes.length);
});
test('characters keep their own colours at night',()=>{
  const actors=[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}];
  assert.ok(colours(build({time:'night',actors}).nodes).includes('#d5a64e'));
});
