// Task 5 of the 3D plan: the 3D camera follows the stage's own camera mode and shot size, inside fixed limits.
import assert from 'node:assert/strict';
import test from 'node:test';
import {cameraAt,ANGLE_LIMIT,SET_HALF_WIDTH} from '../app/shared/stick3d/camera.mjs';
import {particlesFor,fogFor} from '../app/shared/stick3d/effects.mjs';
import {facesOnScreen} from '../app/shared/stick/faces.mjs';

const at=(stage,t,actors=[{id:'a',x:0,z:2.4}],extra={})=>cameraAt({stage:{camera:'static',shot:'wide',...stage},actors,t,seconds:4,aspect:16/9,...extra});

test('track follows a walking actor smoothly, without jitter',()=>{
  const xs=[];
  for(let i=0;i<=40;i++){const t=i/10,x=-2+i*.1;xs.push(at({camera:'track',shot:'medium',focus:'a'},t,[{id:'a',x,z:2.4}]).target[0]);}
  const steps=xs.slice(1).map((v,i)=>v-xs[i]);
  assert.ok(steps.every(s=>Math.abs(s-.1)<1e-9),'the target moves with the actor, one steady step at a time');
});

test('a close shot is nearer than a wide one and frames the focus actor',()=>{
  const wide=at({shot:'wide',focus:'b'},0,[{id:'a',x:-2,z:2.4},{id:'b',x:2,z:2.4}]),close=at({shot:'close',focus:'b'},0,[{id:'a',x:-2,z:2.4},{id:'b',x:2,z:2.4}]);
  assert.ok(close.position[2]<wide.position[2]);
  assert.equal(close.target[0],2);
});

test('a shoulder shot is a close shot angled slightly past the other actor',()=>{
  const close=at({shot:'close',focus:'b'},0,[{id:'a',x:-2,z:2.4},{id:'b',x:2,z:2.4}]),sh=at({shot:'shoulder',focus:'b'},0,[{id:'a',x:-2,z:2.4},{id:'b',x:2,z:2.4}]);
  assert.notEqual(sh.position[0],close.position[0]);
  assert.equal(sh.target[0],2);
});

test('the camera never ends inside a character, below the ground or outside the set',()=>{
  for(const shot of ['wide','medium','close','shoulder'])for(const camera of ['static','track','pan','zoom'])for(const t of [0,1,2,3,4]){
    const actors=[{id:'a',x:-20,z:2.4},{id:'b',x:3,z:6.5}],c=at({camera,shot,focus:'b'},t,actors);
    assert.ok(c.position[2]>=6.5+1.5-1e-9,`${shot}/${camera}/${t}: z ${c.position[2]}`);
    assert.ok(c.position[1]>=.8);
    assert.ok(Math.abs(c.position[0])<=SET_HALF_WIDTH&&Math.abs(c.target[0])<=SET_HALF_WIDTH);
  }
});

test('view3d beyond the angle limit is clamped and warned',()=>{
  const c=at({view3d:{angle:70}},0);
  assert.ok(c.warnings.some(w=>/angle/.test(w)));
  const limit=at({view3d:{angle:ANGLE_LIMIT}},0);
  assert.ok(Math.abs(c.position[0]-limit.position[0])<1e-9);
});

test('portrait and landscape both frame the focus, portrait standing further back',()=>{
  const land=at({focus:'a'},0,undefined,{aspect:16/9}),port=at({focus:'a'},0,undefined,{aspect:9/16});
  assert.ok(port.position[2]>land.position[2]);
  assert.equal(port.target[0],land.target[0]);
});

test('zoom comes closer over the shot and pan moves the target, the same every time',()=>{
  assert.ok(at({camera:'zoom'},4).position[2]<at({camera:'zoom'},0).position[2]);
  assert.ok(at({camera:'pan'},4).target[0]>at({camera:'pan'},0).target[0]);
  assert.deepEqual(at({camera:'pan'},2),at({camera:'pan'},2));
});

test('weather is deterministic points and fog changes the haze',()=>{
  const p=particlesFor('rain'),a=new Float32Array(p.count*3),b=new Float32Array(p.count*3);
  p.positions(1.25,a);p.positions(1.25,b);assert.deepEqual(a,b);
  const c=new Float32Array(p.count*3);p.positions(1.5,c);assert.notDeepEqual(a,c);
  assert.equal(particlesFor('none'),null);
  assert.ok(fogFor('fog').far<fogFor('clouds').far);
});

test('nobody is cut off by the edge of a narrow frame: a pair in a wide or medium shot, and someone alone at the side',()=>{
  const inside=(c,a)=>{const d=c.position[2]-a.z,half=Math.tan(c.fov*Math.PI/360)*9/16*d,k=(c.position[2]-a.z)/c.position[2],centre=c.position[0]+(c.target[0]-c.position[0])*k;return Math.abs(a.x-centre)+.6<=half+1e-6;};
  const pair=[{id:'a',x:-1.6,z:2.4},{id:'b',x:1.8,z:2.4}];
  for(const s of [{shot:'wide',focus:'a'},{shot:'medium'}]){const c=at(s,0,pair,{aspect:9/16});for(const a of pair)assert.ok(inside(c,a),JSON.stringify(s)+a.id);}
  const alone=[{id:'a',x:-2.6,z:2.4}];assert.ok(inside(at({shot:'wide'},0,alone,{aspect:9/16}),alone[0]));
  assert.equal(at({shot:'medium',focus:'b'},0,pair,{aspect:9/16}).target[0],1.8,'one person singled out is still framed alone');
});

test('the face stays in the picture: a child, someone sitting, kneeling or lying down, while the camera zooms, pans or turns',()=>{
  for(const style of ['Cinematic Cartoon','Minimal Line Stickman'])for(const [w,h] of [[1080,1920],[1920,1080],[1080,1080]])for(const shot of ['close','medium','wide'])for(const camera of ['static','zoom','pan'])for(const scale of [.75,1])for(const kind of ['nod','sit','kneel','lie']){
    const stage={environment:'room',effect:'none',camera,shot,focus:'a',view3d:{angle:shot==='wide'?0:20},actors:[{id:'a',x:-1.5,scale,face:1,color:'#345678'}],props:[],actions:[{subject:'a',kind,start:0,duration:1}]};
    const stick={stage,style,world3d:'Graphic Novel 3D',designs:{characters:[],models:[],movements:[],effects:[]}};
    for(const t of [0,1.5,3,4,6]){
      const [f]=facesOnScreen(stick,6,t,w,h),at=[style,w+'x'+h,shot,camera,scale,kind,t].join(' ');
      assert.ok(f&&f.cx-f.rx>=0&&f.cx+f.rx<=w&&f.cy-f.ry>=0&&f.cy+f.ry<=h,at+' '+JSON.stringify(f));
      if(shot==='close')assert.ok(Math.abs(f.cy/h-.5)<.2,at+' is off the middle: '+(f.cy/h).toFixed(2));
    }
  }
});
