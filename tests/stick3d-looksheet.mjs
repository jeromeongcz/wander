// Task 12 helper (run by hand): the same shot in every look, as one contact sheet, plus one phone-size frame each.
import sharp from 'sharp';
import {openFrames} from './helpers/stick-frames.mjs';
import {looks} from '../app/shared/stick3d/looks.mjs';
const OUT=process.env.ACCEPT_OUT;
const designs={characters:[],models:[],movements:[],effects:[]};
const stage={environment:process.env.ACCEPT_ENV??'village',effect:'none',camera:'static',props:[],time:'day',
  actors:[{id:'a',x:-2,face:1,scale:1,color:'#d5a64e',depth:3},{id:'b',x:2,face:-1,scale:1,color:'#c56a66',depth:0}],
  actions:[{subject:'a',kind:'walk',start:0,duration:4,targetX:-.5,targetDepth:1},{subject:'b',kind:'talk',start:0,duration:4}]};
const shot=name=>({id:'s',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},stick:{style:process.env.ACCEPT_STYLE??'Bold Line Stickman',designs,speech:[],world3d:name,stage}});
const f=await openFrames();
const tiles=[];
for(const look of looks){
  const hd=(await f.render([{shot:shot(look.name),w:640,h:360,time:2.5}]))[0];
  tiles.push(await sharp(hd).composite([{input:Buffer.from(`<svg width="640" height="30"><rect width="640" height="30" fill="#000" opacity=".6"/><text x="8" y="21" font-size="18" fill="#fff" font-family="sans-serif">${look.name}</text></svg>`),top:0,left:0}]).png().toBuffer());
}
await sharp({create:{width:1280,height:1440,channels:3,background:'#111'}}).composite(tiles.map((b,i)=>({input:b,left:(i%2)*640,top:Math.floor(i/2)*360}))).png().toFile(OUT+'/looks-'+(process.env.ACCEPT_ENV??'village')+'.png');
await f.close();
console.log('done');
