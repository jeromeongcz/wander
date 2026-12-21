// Added movements: joint angles over time, as data. Never code.
export const characterTypes=['human','quadruped','bird','fish','legless'];
export const channels={leftUpper:[-3.3,3.3],leftLower:[-3.3,3.3],rightUpper:[-3.3,3.3],rightLower:[-3.3,3.3],lean:[-.35,.35],head:[-.35,.35],crouch:[0,.7],lift:[0,4],shift:[-1.5,1.5]};
// Standing still with arms down.
export const rest={leftUpper:-.14,leftLower:-.14,rightUpper:.14,rightLower:.14,lean:0,head:0,crouch:0,lift:0,shift:0};
// Every arm at the limit in every frame is a planner that did not know what the angles mean, not a raised arm.
const atWork={leftUpper:.3,leftLower:1.4,rightUpper:-.3,rightLower:-1.4};
const unread=frames=>frames.every(f=>Object.keys(atWork).every(k=>Math.abs(f[k])>=3.29));
const clamp=(v,[lo,hi],fallback)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):fallback;
export function cleanMovements(input){
 const seen=new Set();
 return (Array.isArray(input)?input.slice(0,24):[]).flatMap(m=>{
  const id=typeof m?.id==='string'?m.id:'',frames=(Array.isArray(m?.frames)?m.frames.slice(0,24):[]).map(f=>({at:clamp(f?.at,[0,1],0),...Object.fromEntries(Object.entries(channels).map(([k,range])=>[k,clamp(f?.[k],range,rest[k])]))})).sort((a,b)=>a.at-b.at);
  if(!/^[\w-]+$/.test(id)||seen.has(id)||frames.length<2)return [];
  if(unread(frames))frames.forEach(f=>Object.assign(f,atWork));
  seen.add(id);return [{id,name:String(m.name||id).slice(0,60),type:characterTypes.includes(m.type)?m.type:'human',seconds:clamp(m.seconds,[.2,20],2),frames}];
 });
}
// Pose at a time into the action; movements shorter than the action repeat.
export function sampleMovement(movement,local){
 const {frames,seconds}=movement,phase=local>0&&local%seconds===0?1:local%seconds/seconds;
 let next=frames.findIndex(f=>f.at>=phase);if(next<0)next=frames.length-1;
 const b=frames[next],a=frames[Math.max(0,next-1)],span=b.at-a.at,q=span>0?Math.min(1,Math.max(0,(phase-a.at)/span)):1,s=q*q*(3-2*q);
 return Object.fromEntries(Object.keys(channels).map(k=>[k,a[k]+(b[k]-a[k])*s]));
}
