// Task 0 of the 3D stickman plan: the six flat styles must keep drawing exactly as they do today.
// Frames are drawn through the real drawSequence (the code preview and export call) and compared with stored images.
// Refresh them only on purpose: UPDATE_BASELINES=1 node --test tests/stick-2d-baseline.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';
import {styles} from '../app/shared/stick/build.mjs';

const dir=new URL('./baselines/stick-2d/',import.meta.url);
const update=process.env.UPDATE_BASELINES==='1';
// A pixel counts as different when a channel moves by more than this; software WebGL and PNG are exact on one machine, so a little room covers other machines.
const CHANNEL=24,ALLOWED=.005;

const shape={type:'ellipse',color:'#7a4a2a',points:[0,0,1,.5],width:.1};
const savedDesign={id:'a',type:'human',skin:'#e8b991',footColor:'#3a3038',browColor:'#2a2028',eyes:{x:.36,y:0,size:.14},mouth:{y:-.42,width:.2},
  limbs:Object.fromEntries(['upperArm','forearm','thigh','shin'].map(k=>[k,{color:'#e8b991',width:.13}])),hairBack:[shape],head:[shape],hairFront:[shape],torso:[shape]};
const actor=(id,x,color='#d5a64e',face=1)=>({id,x,face,scale:1,color});
const stage=(over={})=>({environment:'village',effect:'none',camera:'static',props:[],actors:[actor('a',-3)],
  actions:[{subject:'a',kind:'walk',start:0,duration:3,targetX:2}],...over});
const shot=(style,st,designs={characters:[],models:[],movements:[],effects:[]})=>({id:'s',seconds:3,start:0,end:3,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:3},stick:{style,designs,speech:[],stage:st}});

const talking=stage({actors:[actor('a',-1.5),actor('b',1.5,'#c56a66',-1)],actions:[{subject:'a',kind:'talk',start:0,duration:3},{subject:'b',kind:'nod',start:0.5,duration:2}]});
const cases=[
  ...styles.map(style=>({name:'style-'+style.toLowerCase().replace(/[^a-z]+/g,'-'),shot:shot(style,stage()),time:1.5})),
  ...['room','forest','school','stage'].map(environment=>({name:'environment-'+environment,shot:shot(styles[0],stage({environment})),time:1.5})),
  {name:'two-people-talking',shot:shot(styles[0],talking),time:1.2},
  {name:'crowd',shot:shot(styles[0],stage({crowd:{count:6,activity:'walk'}})),time:1.5},
  {name:'saved-design-character',shot:shot(styles[0],stage(),{characters:[savedDesign],models:[],movements:[],effects:[]}),time:1.5},
  {name:'portrait',shot:shot(styles[0],talking),time:1.2,w:270,h:480},
];

const decode=async png=>{const {data,info}=await sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {data,width:info.width,height:info.height};};

test('the six flat stickman styles and their scenes draw exactly as stored',{skip:chromePath?false:'Chrome is not installed'},async t=>{
  const frames=await openFrames();t.after(()=>frames.close());
  const rendered=await frames.render(cases.map(c=>({shot:c.shot,w:c.w??480,h:c.h??270,time:c.time})));
  await mkdir(dir,{recursive:true});
  const worst=[];
  for(const [i,c] of cases.entries()){
    const file=new URL(c.name+'.png',dir);
    if(update||!existsSync(file)){await writeFile(file,rendered[i]);continue;}
    const [now,was]=await Promise.all([decode(rendered[i]),decode(await readFile(file))]);
    assert.deepEqual([now.width,now.height],[was.width,was.height],c.name+' size');
    let different=0;
    for(let p=0;p<now.data.length;p+=4)if(Math.abs(now.data[p]-was.data[p])>CHANNEL||Math.abs(now.data[p+1]-was.data[p+1])>CHANNEL||Math.abs(now.data[p+2]-was.data[p+2])>CHANNEL)different++;
    const share=different/(now.width*now.height);worst.push([c.name,share]);
    assert.ok(share<=ALLOWED,`${c.name} changed: ${(share*100).toFixed(2)}% of its pixels differ (allowed ${ALLOWED*100}%). If this is on purpose, refresh with UPDATE_BASELINES=1.`);
  }
});

test('the baseline frames are different pictures, so the comparison can fail',{skip:chromePath?false:'Chrome is not installed'},async t=>{
  const frames=await openFrames();t.after(()=>frames.close());
  const [a,b]=await frames.render([cases[0],cases[1]].map(c=>({shot:c.shot,w:480,h:270,time:c.time})));
  assert.notDeepEqual(a,b);
});
