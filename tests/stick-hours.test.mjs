import assert from 'node:assert/strict';
import {test} from 'node:test';
import {atHour,openingsOf} from '../app/shared/stick/hours.mjs';
import {dayTimes} from '../app/shared/stick/kinds.mjs';
import {rowsOf} from '../app/shared/stick/paint.mjs';

const light=c=>[1,3,5].reduce((sum,i,n)=>sum+parseInt(c.slice(i,i+2),16)*[.3,.59,.11][n],0)/255,blue=c=>parseInt(c.slice(5,7),16)-parseInt(c.slice(1,3),16);
const rect=(color,...points)=>({type:'rect',color,points,width:.1,glow:false});
// A window: the sky in six bands down to the horizon, a sun, a hill, and the frame beside it.
const sky=['#a8c4e0','#b4cbdc','#c0d2d8','#ccd9d4','#d8e0d0','#e4e7cc'].map((c,i)=>rect(c,0,2,3,5-i*.3));
const sun={type:'ellipse',color:'#fff0b0',points:[1,3.2,.2,.2],width:.1,glow:false},hill=rect('#5f8f4a',0,2,3,2.6),frame=rect('#8a5a34',-.4,1.6,-.1,5.2),lamp={...rect('#ffd98a',4,4,4.3,4.4),glow:true},near=rect('#8a5a34',4,3.4,4.3,3.8);
const home=walls=>({eye:3,middle:2,walls,ceiling:{color:'#b08a5a',beam:'#8a5a34'},ground:{color:'#9a6a44'},items:[{id:'window',on:'back',kind:'window',shapes:[...sky,sun,hill,frame]},{id:'lamp',on:'ceiling',kind:'object',shapes:[near,lamp]},{id:'sunlight',on:'floor',kind:'object',shapes:[rect('#ffe2a0',1,0,2,.4)]}]});
const room=home([{color:'#c49a6a',trim:'#8a5a34'}]),shapes=v=>v.items.find(i=>i.id==='window').shapes;

test('the sky in a window is found, with the hill behind it and without the frame',()=>{
  const [found,...more]=openingsOf(room.items[0]);
  assert.deepEqual([found.from,found.bands,found.to,more.length],[0,6,8,0]);
  assert.deepEqual(openingsOf(room.items[1]),[]);
});
test('without an hour or weather a home stays as it was drawn, and every hour has its own light',()=>{
  const before=JSON.stringify(room);assert.equal(atHour(room),room);
  assert.equal(new Set(dayTimes.map(t=>JSON.stringify(atHour(room,t)))).size,dayTimes.length);
  assert.equal(JSON.stringify(room),before);assert.equal(atHour(room,'night'),atHour(room,'night'));
});
test('at night the sky is dark with stars, the sunlight is gone and the lamp lights what is near it',()=>{
  const night=atHour(room,'night'),out=shapes(night),[wood,shine]=night.items.find(i=>i.id==='lamp').shapes;
  assert.ok(out.slice(0,6).every(s=>light(s.color)<.4&&blue(s.color)>0));assert.ok(out.length>shapes(room).length);
  assert.ok(!night.items.some(i=>i.id==='sunlight'));assert.equal(shine.color,'#ffd98a');
  assert.ok(light(wood.color)>light(out.at(-1).color));assert.ok(light(night.walls[0].color)<light(room.walls[0].color));
  // In front of the house everything outside gets dark, also the hill.
  assert.ok(light(shapes(atHour(home([]),'night')).at(-1).color)<light(hill.color)*.8);
});
test('rain covers the sky and hides the sun, and says where the look outside is',()=>{
  const rain=atHour(room,'day','rain'),item=rain.items[0],[look]=item.outlooks;
  assert.ok(light(item.shapes[5].color)<light(shapes(atHour(room,'day'))[5].color));assert.ok(!item.shapes.some(s=>s.type==='ellipse'));
  assert.deepEqual([look.sky,look.to],[6,7]);assert.deepEqual(look.box,[0,2,3,5]);
});
test('a picture that plays keeps what stands still and paints only what moves',()=>{
  const at=[1,0,0,1,0,0],row=n=>Array.from({length:n},()=>({n:{},m:at})),back=row(60),front=row(50),few=row(3),kept={};
  const frame=(drops=row(2),m)=>rowsOf([...back,...drops,...few,...(m?front.map(o=>({...o,m})):front)],kept,'640x360'),sizes=rows=>rows.map(r=>[r.items.length,!!r.still]);
  assert.deepEqual(sizes(frame()),[[115,false]]);
  // The three shapes stand still too, beside the 50 behind them in the list.
  assert.deepEqual(sizes(frame()),[[60,true],[2,false],[53,true]]);
  const third=frame(row(4));assert.deepEqual(sizes(third),[[60,true],[4,false],[53,true]]);assert.equal(third[0].still,frame()[0].still);
  // What moves away from its place is painted again.
  assert.deepEqual(sizes(frame(row(2),[1,0,0,1,5,0])).filter(([n,still])=>still),[[60,true]]);
});
