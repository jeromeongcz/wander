// Inserts: a drawn paper, phone, sign or card over a shot. Data in, validated, drawn by the app, the same in preview and export.
import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {validateInserts,expand,phase,presets,checkLayout,readability,readingSeconds,placement} from '../app/shared/stick/inserts.mjs';
import {validateStage,stageSchema} from '../app/shared/stick/stage.mjs';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';

const ctx={characterIds:['a'],seconds:8,title:'Slip'};
const slip={preset:'document',presentation:'overlay',purpose:'reveals the remittance amount',start:1,duration:4,title:'REMITTANCE',rows:[{label:'Amount',value:'12,000'},{label:'Ref',value:'0042'}],stamp:'PAID'};
const base=(extra={})=>({environment:'village',effect:'none',camera:'static',actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[],objects:[],comic:[],...extra});
const refuse=(insert,pattern,more={})=>assert.throws(()=>validateStage(base({inserts:[{...slip,...insert}]}),{...ctx,...more}),pattern);

test('a stage without inserts is unchanged, and null means none',()=>{
  assert.equal('inserts' in validateStage(base(),ctx),false);
  assert.equal('inserts' in validateStage(base({inserts:null}),ctx),false);
});
test('an insert is kept with its purpose, beat and an explicit presentation',()=>{
  const out=validateStage(base({inserts:[{...slip,beat:'the reveal',presentation:'fullFrame'}]}),ctx).inserts[0];
  assert.equal(out.presentation,'fullFrame');assert.equal(out.purpose,'reveals the remittance amount');assert.equal(out.beat,'the reveal');
});
test('placing an insert inside the 3D scene is not a presentation yet',()=>{refuse({presentation:'inScene'},/unknown presentation "inScene".*not supported yet/);});
test('every insert must say why it is there',()=>{refuse({purpose:''},/needs a purpose/);refuse({purpose:undefined},/needs a purpose/);});
test('impossible inserts are refused naming the shot',()=>{
  refuse({start:6,duration:4},/Shot Slip: insert 1 must start and end inside the 8s shot/);
  refuse({preset:'poster'},/unknown preset/);
  assert.throws(()=>validateStage(base({inserts:Array(7).fill(slip)}),ctx),/too many/);
  refuse({preset:'card',model:'shoe',rows:undefined,stamp:undefined,title:'Shoe'},/unknown design "shoe"/,{modelIds:['cup']});
  refuse({rows:Array(7).fill({label:'a',value:'b'})},/too many rows/);
});
test('text that cannot fit its space is refused with the words that overflow',()=>{
  refuse({title:'T',text:'word '.repeat(80),rows:[{label:'a',value:'b'},{label:'a',value:'b'},{label:'a',value:'b'},{label:'a',value:'b'},{label:'a',value:'b'},{label:'a',value:'b'}]},/too long|more text than the card can hold/);
});
test('a display time too short to read is refused with the time it needs',()=>{
  refuse({duration:.8},/needs at least \d+\.\d+s on screen to be read \(it has 0.8s\)/);
  assert.ok(readingSeconds({...slip})>1.5&&readingSeconds({...slip,rows:undefined,stamp:undefined,title:'Hi'})<readingSeconds(slip));
});
test('low-contrast text is refused',()=>{
  const bad={preset:'sign',presentation:'overlay',purpose:'p',start:0,duration:4,lines:['SALE'],style:'plain',paper:'#ffffff'};
  assert.equal(checkLayout({...bad,paper:'#2a2630'},true).problems.some(p=>/contrast/.test(p)),true);
  assert.equal(checkLayout(bad,true).problems.length,0);
});
test('phone layouts are distinct and carry editable text',()=>{
  const phone={preset:'phone',presentation:'overlay',purpose:'p',start:0,duration:6,title:'Ana',messages:[{from:'them',text:'You passed!'}],author:'Ana',text:'We passed the exam today',stats:'120 likes',comments:[{author:'Ben',text:'Congrats!'}]};
  const kinds=l=>expand({...phone,layout:l},true).items.map(i=>i.kind+(i.text??'')).join('|');
  assert.notEqual(kinds('message'),kinds('post'));assert.notEqual(kinds('post'),kinds('comments'));assert.notEqual(kinds('message'),kinds('comments'));
  assert.match(kinds('comments'),/Congrats!/);assert.match(kinds('post'),/120 likes/);assert.match(kinds('message'),/You passed!/);
  assert.equal(validateInserts([{...phone,layout:'comments'}],{seconds:8,title:'T'}).length,1);
  assert.throws(()=>validateInserts([{...phone,layout:'stories'}],{seconds:8,title:'T'}),/unknown phone layout/);
});
test('signs have one to four lines and a celebration style, so wording can change through the story',()=>{
  const sign=l=>validateInserts([{preset:'sign',presentation:'overlay',purpose:'p',start:0,duration:5,lines:l,style:'celebration'}],{seconds:8,title:'T'})[0];
  assert.deepEqual(sign(['HAPPY','BIRTHDAY']).lines,['HAPPY','BIRTHDAY']);
  assert.equal(sign(['a','b','c','d','e']).lines.length,4);
  assert.ok(expand(sign(['HAPPY']),true).items.filter(i=>i.kind==='ellipse').length>0);
});
test('readability is judged at phone width: a phone overlay in a wide frame is too small, full frame reads larger',()=>{
  const phone={preset:'phone',presentation:'overlay',purpose:'p',start:0,duration:6,title:'Ana',messages:[{from:'them',text:'You passed!'}]};
  assert.ok(readability(slip,390,219).minTextPx>7&&readability(slip,390,219).problems.length===0);
  assert.ok(readability(phone,390,219).problems.some(p=>/too small to read/.test(p)));
  assert.equal(readability({...phone,presentation:'fullFrame'},390,219).problems.length,0);
  assert.equal(readability(phone,390,693).problems.length,0,'portrait is large enough');
  assert.ok(readability({...slip,presentation:'fullFrame'},390,219).warnings.some(w=>/covers the captions/.test(w)));
});
test('the stage refuses a phone overlay that cannot be read on a wide phone screen, by shot name',()=>{
  refuse({preset:'phone',title:'Ana',messages:[{from:'them',text:'You passed!'}],rows:undefined,stamp:undefined},/Shot Slip: insert \(reveals the remittance amount\) on a 390x219 phone screen: .*too small to read/);
});
test('an overlay leaves the caption area clear, in landscape and in portrait',()=>{
  for(const [w,h] of [[390,219],[390,693]]){const p=placement(slip,w,h);const {size:[,ch]}=expand(slip,w>=h);assert.ok(p.y+ch*p.s<=h*.78,`${w}x${h}`);}
});
test('the planner schema carries inserts as nullable and required, without the custom preset',()=>{
  const p=stageSchema.properties.inserts;assert.ok(p.anyOf.some(s=>s.type==='null'));assert.ok(stageSchema.required.includes('inserts'));
  assert.equal(p.anyOf[0].items.properties.preset.enum.includes('custom'),false);
});
test('every preset draws something, and a custom card is limited to known kinds',()=>{
  for(const preset of presets.filter(p=>p!=='custom')){const {size,items}=expand({preset,title:'T',text:'hello',rows:[{label:'a',value:'b'}],messages:[{from:'me',text:'hi'}],lines:['A']},true);assert.ok(items.length>=2&&size[0]>0,preset);}
  const custom={preset:'custom',presentation:'overlay',purpose:'p',start:0,duration:3,items:[{kind:'rect',x:0,y:0,w:50,h:20,fill:'#ffff00'},{kind:'text',x:5,y:10,text:'Hi',size:6}]};
  assert.equal(validateInserts([custom],{seconds:4}).length,1);
  assert.throws(()=>validateInserts([{...custom,items:[{kind:'script',x:0}]}],{seconds:4,title:'T'}),/unknown kind "script"/);
  assert.throws(()=>validateInserts([{...custom,items:Array(61).fill(custom.items[0])}],{seconds:4,title:'T'}),/too many items/);
});
test('an insert eases in and out and is absent outside its time',()=>{
  const o={start:1,duration:3};
  assert.equal(phase(o,.9),0);assert.equal(phase(o,4.1),0);assert.equal(phase(o,2.5),1);assert.ok(phase(o,1.1)>0&&phase(o,1.1)<1);
});

const skip={skip:chromePath?false:'Chrome is not installed'};
const shot=(stage,world3d)=>({id:'s',seconds:6,start:0,end:6,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:6},
  stick:{style:'Bold Line Stickman',designs:{characters:[],models:[],movements:[],effects:[]},speech:[],...(world3d?{world3d}:{}),stage}});
const decode=async png=>(await sharp(png).raw().toBuffer({resolveWithObject:true})).data;
const diff=async(a,b)=>{const [x,y]=await Promise.all([decode(a),decode(b)]);let n=0;for(let i=0;i<x.length;i+=3)if(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2])>60)n++;return n/(x.length/3);};
for(const world of [null,'Sculpted Line 3D'])test(`an insert shows over the picture only while it is on (${world??'2D'})`,skip,async t=>{
  const f=await openFrames();t.after(()=>f.close());
  const stage=base(),withSlip=base({inserts:[slip]}),at=async(st,time)=>(await f.render([{shot:shot(st,world),w:480,h:270,time}]))[0];
  assert.deepEqual(await at(withSlip,.5),await at(stage,.5),'before it starts');
  assert.deepEqual(await at(withSlip,5),await at(stage,5),'after it ends');
  assert.ok(await diff(await at(withSlip,2.5),await at(stage,2.5))>.25,'while it shows it covers much of the frame');
  const fill=await at(base({inserts:[{...slip,presentation:'fullFrame'}]}),2.5);
  const paperShare=async png=>{const d=await decode(png);let n=0;for(let i=0;i<d.length;i+=3)if(Math.abs(d[i]-251)+Math.abs(d[i+1]-247)+Math.abs(d[i+2]-234)<30)n++;return n/(d.length/3);};
  const over=await paperShare(await at(withSlip,2.5)),full=await paperShare(fill);
  assert.ok(over>.08&&full>over*1.5,'fill shows a larger paper');
});
