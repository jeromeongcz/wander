// A place designed for the story is shown in a 3D world instead of a generic set.
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {placeOf} from '../app/shared/stick/build.mjs';
import * as THREE from 'three';
import {backdropFor,floorArt,placeSet,sortPlace} from '../app/shared/stick3d/place.mjs';
import {worldWarnings} from '../app/shared/stick3d/world.mjs';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';

const r=(color,...points)=>({type:'rect',color,points,width:0,glow:false});
const place={id:'place-k',name:'Kitchen',category:'object',shapes:[r('#30a060',-20,0,20,18),r('#a03060',-20,-12,20,0),r('#2040c0',-4,2,-1,5)],parts:[],seats:[]};
const designs={characters:[],models:[place],movements:[],effects:[]};
const stage=(over={})=>({environment:'room',place:'place-k',effect:'none',camera:'static',shot:'wide',time:'day',actors:[{id:'a',x:2,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[],objects:[],comic:[],...over});
const shot=(st,world,ds=designs)=>({id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},stick:{style:'Bold Line Stickman',designs:ds,speech:[],world3d:world,stage:st}});

test('the place gives its wall and floor colours, and no place means no backdrop',()=>{
  const p=placeOf(stage(),designs,'Bold Line Stickman');assert.equal(p.wall,'#30a060');assert.equal(p.floor,'#a03060');
  assert.equal(placeOf(stage({place:'place-gone'}),designs,'Bold Line Stickman'),null);
  assert.notEqual(p.key,placeOf(stage(),{...designs,models:[{...place,shapes:place.shapes.slice(0,2)}]},'Bold Line Stickman').key);
});
test('the wall stands behind everyone, however deep they go',()=>{
  const p=placeOf(stage(),designs,'Bold Line Stickman'),near=backdropFor(p,stage(),2.4),far=backdropFor(p,stage({actors:[{id:'a',x:0}],actions:[{subject:'a',kind:'walk',targetDepth:9}]}),2.4);
  assert.ok(near.z<2.4-3);assert.ok(far.z<2.4-9);assert.notEqual(near.key,far.key);
});
const l=(...points)=>({type:'line',color:'#222222',points,width:.05,glow:false}),e=(color,...points)=>({type:'ellipse',color,points,width:0,glow:false});
test('a drawing is sorted into things: a table with its legs, a chair drawn across it, a picture on the wall, a lamp; floor lines and patterns are not things',()=>{
  const room=[r('#eeddcc',-20,0,20,18),r('#bb9977',-20,-12,20,0),l(0,0,0,-3),l(-20,-2,20,-2),l(1,0,1,8)],table=[r('#885522',-3,1.6,3,2),r('#664411',-2.8,0,-2.5,1.6),r('#664411',2.5,0,2.8,1.6)],chair=[r('#aa7744',-1.9,.2,-1.6,2),r('#aa7744',-2,-.2,.8,.2),r('#553311',-.8,-1.8,-.6,0)];
  const {wall,floor,things,painted}=sortPlace([...room,...table,...chair,r('#774422',5,4,6,5),e('#aabbcc',5.5,4.5,.3,.3),l(8,9,8,5),{...e('#ffe29a',8,4.8,.4,.3),glow:true}]);
  assert.deepEqual([wall,floor],['#eeddcc','#bb9977']);assert.equal(painted.length,1,'the tall line is part of the wall');
  assert.deepEqual(things.map(t=>[t.kind,t.items.length]).sort(),[['hanging',2],['lamp',2],['standing',3],['standing',3]]);
});
test('the scenery is solid: furniture has depth and stands on the floor, wall things are thin, and lamps give light only after dark',()=>{
  const p={key:'k',shapes:[r('#eeddcc',-20,0,20,18),r('#bb9977',-20,-12,20,0),r('#885522',-3,1.6,3,2),r('#664411',-2.8,0,-2.5,1.6),r('#664411',2.5,0,2.8,1.6),r('#774422',5,4,6,5)]};
  const set=time=>placeSet(p,{z:-3},{environment:'room',time}),box=o=>new THREE.Box3().setFromObject(o),day=set('day'),placed=day.updateMatrixWorld(true),named=c=>{const out=[];day.traverse(o=>{if(o.isMesh&&o.material.color.getHexString()===c)out.push(o);});return out;};
  const top=box(named('885522')[0]),legs=named('664411');
  assert.ok(top.max.z-top.min.z>.6);assert.equal(legs.length,4,'two legs in front, two behind');for(const g of legs)assert.ok(Math.abs(box(g).min.y)<.02);
  const picture=box(named('774422')[0]);assert.ok(picture.max.z-picture.min.z<.15&&picture.min.z>-3.01);
  const lights=s=>{let n=0;s.traverse(o=>{if(o.isPointLight)n++;});return n;};assert.equal(lights(day),0);assert.ok(lights(set('night'))>=1&&lights(set('night'))<=3);
});
test('a place drawn from a picture keeps its path, puddles and grass on the ground; other places stay as they were',()=>{
  const poly=(color,points,extra)=>({type:'polygon',color,points,width:0,glow:false,...extra}),path=poly('#a47d63',[-2,-.1,2,-.1,3,-3,-3,-3]),puddle=e('#8ec8ee',1,-2,.8,.2),grass=poly('#6fa83a',[4,-2,4.1,-1.4,4.2,-2],{ambient:'sway'}),mat={...l(-3,-1,3,-1),color:'#c99a50',width:.3};
  const shapes=[r('#eeddcc',-20,0,20,18),r('#bb9977',-20,-12,20,0),path,puddle,grass,mat,r('#885522',6,-2,9,2),r('#664411',7,-1.5,8,-.5)];
  assert.deepEqual(floorArt(shapes),[path,puddle,grass,mat],'a drawer in a chest that stands nearer belongs to the chest');
  const found=(photo,c)=>{const g=placeSet({key:'k',shapes,photo},{z:-3},{environment:'field'}),out=[];g.updateMatrixWorld(true);g.traverse(o=>{if(o.isMesh&&o.material.color.getHexString()===c)out.push(new THREE.Box3().setFromObject(o));});return out[0];};
  const [way,water,blade,rug]=['a47d63','8ec8ee','6fa83a','c99a50'].map(c=>found(true,c));
  for(const b of [way,water,rug])assert.ok(b.max.y<.05&&b.max.y-b.min.y<.01,'flat on the ground');
  assert.ok(way.min.z<-2&&way.max.z>water.max.z&&water.min.z>-3,'nearer to us the lower it is drawn');assert.ok(blade.min.y>-.01&&blade.max.y>.1,'grass stands up');
  assert.equal(found(false,'c99a50'),undefined);
});
test('a look with stronger colours leaves a place drawn from a picture calmer, and every other place and look as it was',()=>{
  const shapes=[r('#eeddcc',-20,0,20,18),r('#bb9977',-20,-12,20,0),r('#7cc04a',-1,0,1,3),r('#a06a35',4,0,6,3)],has=(photo,look,environment='field',color='7cc04a')=>{let n=0;placeSet({key:'k',shapes,photo},{z:-3},{environment,look}).traverse(o=>{if(o.isMesh&&o.material.color.getHexString()===color)n++;});return n>0;},strong={grade:{sat:1.1}};
  assert.equal(has(true,strong),false);assert.equal(has(false,strong),true);assert.equal(has(true,{}),true);
  assert.equal(has(true,strong,'room'),false);assert.equal(has(true,strong,'room','a06a35'),true,'wood in a room stays warm');assert.equal(has(true,strong,'field','a06a35'),false);
});
test('only a look with its own set still leaves the place out, and says so',()=>{
  assert.ok(!worldWarnings({stage:stage(),world3d:'Sculpted Line 3D'},4).some(w=>/location/.test(w)));
  assert.ok(worldWarnings({stage:stage(),world3d:'Neon Silhouette 3D'},4).some(w=>/designed location is not shown/.test(w)));
});
test('the designed place is really drawn, changes when redesigned, and Monochrome stays grey',{skip:chromePath?false:'Chrome is not installed'},async t=>{
  const f=await openFrames();t.after(()=>f.close());
  const count=async(s,want)=>{const {data}=await sharp((await f.render([{shot:s,w:480,h:270,time:1}]))[0]).removeAlpha().raw().toBuffer({resolveWithObject:true});let n=0;for(let i=0;i<data.length;i+=3)if(want(data[i],data[i+1],data[i+2]))n++;return n/(data.length/3);};
  const green=(a,b,c)=>b>a+30&&b>c+20,pink=(a,b,c)=>a>b+40&&a>c+20,blue=(a,b,c)=>c>a+50&&c>b+40;
  for(const look of ['Sculpted Line 3D','Soft Studio 3D']){const s=shot(stage(),look);assert.ok(await count(s,green)>.2,look+' wall');assert.ok(await count(s,pink)>.1,look+' floor');assert.ok(await count(s,blue)>.01,look+' drawn thing');}
  assert.ok(await count(shot(stage(),'Sculpted Line 3D',{...designs,models:[{...place,shapes:place.shapes.slice(0,2)}]}),blue)<.002);
  assert.ok(await count(shot(stage({actors:[]}),'Minimal Monochrome 3D'),(a,b,c)=>Math.max(a,b,c)-Math.min(a,b,c)>12)<.002);
  const sign={...place,shapes:[...place.shapes,r('#ffffff',1,5,7,7)]},lettered={...sign,shapes:[...sign.shapes,{type:'text',color:'#d01010',points:[1.2,5.2,6.8,6.8],width:0,glow:false,text:'BAKERY'}]},red=(x,y,z)=>x>150&&y<60&&z<60;
  for(const [m,want] of [[sign,false],[lettered,true]]){const n=await count(shot(stage({actors:[]}),'Sculpted Line 3D',{...designs,models:[m]}),red);assert.equal(n>.002,want,'letters on a sign '+n);}
  assert.deepEqual((await f.render([{shot:shot(stage(),'Sculpted Line 3D'),w:480,h:270,time:1}]))[0],(await f.render([{shot:shot(stage(),'Sculpted Line 3D'),w:480,h:270,time:1}]))[0]);
});
test('a cut-out casts the shadow of its outline, not of its whole picture frame',{skip:chromePath?false:'Chrome is not installed'},async t=>{
  const f=await openFrames();t.after(()=>f.close());
  // A thin post: its whole frame is eight units wide, so a frame-shaped shadow darkens far more floor than the post does.
  const post={id:'post',name:'Post',category:'object',shapes:[r('#ffffff',-.1,0,.1,2.5)],parts:[],seats:[]},ds={...designs,models:[place,post]};
  const with_=async props=>(await sharp((await f.render([{shot:shot(stage({actors:[],props}),'Sculpted Line 3D',ds),w:480,h:270,time:1}]))[0]).removeAlpha().raw().toBuffer({resolveWithObject:true})).data;
  const a=await with_([]),b=await with_([{model:'post',x:0,y:0,scale:1,front:false,motion:'none'}]);
  let dark=0;for(let i=0;i<a.length;i+=3)if(a[i]+a[i+1]+a[i+2]-b[i]-b[i+1]-b[i+2]>40)dark++;
  assert.ok(dark/(a.length/3)<.02,`${(dark/(a.length/3)*100).toFixed(1)}% of the picture is darkened`);assert.ok(dark>20,'it still casts a shadow');
});
test('a place of hundreds of joined shapes stays behind the people, the last shape still in front of the first',()=>{
  // A front wall and boards that reach a little past it, so every one is a piece of its own.
  const many=n=>({key:'k',shapes:[r('#9a7cc0',-20,0,20,18),r('#bb9977',-20,-12,20,0),r('#885522',-4,0,4,4),...Array.from({length:n},(_,i)=>r('#aa7744',-4,.3+i%9*.4,4.2,.6+i%9*.4))]});
  const fronts=n=>{const set=placeSet(many(n),{z:-3},{environment:'village'}),out=[];set.updateMatrixWorld(true);set.traverse(o=>{if(o.isMesh&&o.material.color.getHexString()==='aa7744')out.push(new THREE.Box3().setFromObject(o).max.z);});return out;};
  const lots=fronts(800);
  assert.ok(Math.max(...lots)<-3+2.4,'the nearest person stands 2.4 in front of the wall');
  assert.equal(lots.length,800);assert.ok(lots.at(-1)>lots[0]);
});
