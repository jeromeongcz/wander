import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {world,at,town,stage} from './world-movement-still-fixture.mjs';
import {worldRoutes,routedActors} from '../app/shared/worlds/navigation.mjs';
import {townStand} from '../app/shared/worlds/stage-frame.mjs';
import {localPoint} from '../app/shared/worlds/room-layout.mjs';
import {worldDebugMap} from '../app/shared/worlds/debug-map.mjs';
import {layout3d} from '../app/shared/stick3d/layout.mjs';
import {stageCamera} from '../app/shared/stick3d/stage-camera.mjs';
import {townCamera} from '../app/shared/stick3d/town.mjs';
import {sceneCollisionWarnings} from '../app/shared/worlds/scene-collisions.mjs';

const layout=layout3d(stage);
const plan=worldRoutes(world,town,stage,layout,townStand);
const stick={stage,designs:{characters:[],models:[],cast:['A','B']},style:'Cinematic Cartoon 3D'};
const frames=[];
for(let t=0;t<=21;t+=.25){
  const actors=routedActors(layout.actors.map(a=>({...a,x:a.x*layout.scale})),stage,plan,t).map(a=>{
    const [x,,z]=townStand(town,[a.x,0,a.z],layout.streetZ,a.id);
    return {...a,x:a.worldPosition?.[0]??x,z:a.worldPosition?.[1]??z};
  });
  const cam=townCamera(town,stageCamera(stick,actors,21,t,16/9),layout.streetZ,{stage,actors,seconds:21,time:t});
  frames.push(worldDebugMap(world,at,layout.streetZ,plan,stage,cam,t));
}
const collisions=sceneCollisionWarnings(world,town,stage,layout,townStand,plan,{},[],21);
const starts=Object.fromEntries(layout.actors.map(a=>{
  const [x,,z]=townStand(town,[a.x*layout.scale,0,a.z],layout.streetZ,a.id);
  return [a.id,{worldStart:a.worldStart,normalStage:localPoint(at,x,z-layout.streetZ)}];
}));
const dir=resolve(process.argv[2]??'world-debug-output');await mkdir(dir,{recursive:true});
await writeFile(join(dir,'report.json'),JSON.stringify({starts,warnings:plan.warnings,collisions,routes:plan.routes,
  limits:['Give uses the existing pose action; physical handoff is not verified.',
    'The final walk targets the front doorstep. A straight camera line and actual visual contact remain unverified.']},null,2));
const data=JSON.stringify(frames.map(f=>({...f,solids:f.solids.map(s=>({x:s.x,z:s.z,w:s.w,d:s.d,turn:s.turn,label:s.label}))})));
await writeFile(join(dir,'map.html'),`<!doctype html><meta charset="utf-8"><title>World movement diagnostic</title>
<style>body{background:#101725;color:#e6edf8;font:16px system-ui;margin:24px}canvas{background:#182435;border:1px solid #41536c;width:min(100%,900px)}input{width:min(80%,700px)}pre{white-space:pre-wrap}</style>
<h1>House movement diagnostic</h1><p>Blue A · Orange B · White camera · Gray solid geometry. Circles mark starts, lines mark planned paths, arrows show travel facing.</p>
<canvas width="900" height="620"></canvas><p><input type="range" min="0" max="84" value="0" step="1"> <span></span></p>
<pre id="report"></pre><script>
const frames=${data},canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),slider=document.querySelector('input');
document.querySelector('#report').textContent=JSON.stringify(${JSON.stringify({warnings:plan.warnings,collisions})},null,2);
const scale=55,X=x=>620+x*scale,Y=z=>240+z*scale;
function line(points,color,width=2){if(!points?.length)return;ctx.beginPath();points.forEach(([x,z],i)=>i?ctx.lineTo(X(x),Y(z)):ctx.moveTo(X(x),Y(z)));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
function draw(){const f=frames[+slider.value];ctx.clearRect(0,0,900,620);
for(let x=-12;x<=5;x++)line([[x,-4],[x,6]],'#26384b',1);
for(let z=-4;z<=6;z++)line([[-12,z],[5,z]],'#26384b',1);
for(const s of f.solids){ctx.save();ctx.translate(X(s.x),Y(s.z));ctx.rotate(-s.turn);ctx.fillStyle='#56677c';ctx.fillRect(-s.w*scale/2,-s.d*scale/2,s.w*scale,s.d*scale);ctx.restore()}
for(const [i,a] of f.actors.entries()){const color=i?'#ffb454':'#52b9ff';
for(const p of a.paths)line(p.points,color,3);
if(a.start){ctx.strokeStyle=color;ctx.beginPath();ctx.arc(X(a.start[0]),Y(a.start[1]),7,0,7);ctx.stroke()}
if(a.at){const [x,z]=a.at;ctx.fillStyle=color;ctx.beginPath();ctx.arc(X(x),Y(z),9,0,7);ctx.fill();ctx.fillText(a.id,X(x)+12,Y(z)-8);
if(a.facing)line([[x,z],[x+a.facing[0]*.45,z+a.facing[1]*.45]],color,4)}
if(a.paths.length){const end=a.paths.at(-1).points.at(-1);ctx.fillStyle=color;ctx.fillText(a.id+' end',X(end[0])+8,Y(end[1])+18)}}
if(f.camera){const p=f.camera.position,q=f.camera.target;line([p,q],'#fff',2);ctx.fillStyle='#fff';ctx.fillText('Camera',X(p[0])+8,Y(p[1]));ctx.fillRect(X(p[0])-5,Y(p[1])-5,10,10)}
document.querySelector('span').textContent=(slider.value*.25).toFixed(2)+' s'}
slider.oninput=draw;draw();
</script>`);
console.log(JSON.stringify({dir,warnings:plan.warnings,collisions,routes:Object.keys(plan.routes)}));
