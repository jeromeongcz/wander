// A contact sheet of every insert preset in a phone-shaped portrait frame and a wide frame, to look at by eye. Run by hand: ACCEPT_OUT=folder node tests/stick-inserts-samples.mjs
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';
import {openFrames} from './helpers/stick-frames.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';

const OUT=process.env.ACCEPT_OUT??'.';
const stage=inserts=>validateStage({environment:'village',effect:'none',camera:'static',time:'day',actors:[{id:'a',x:-1.5,face:1,scale:1,color:'#d5a64e'},{id:'b',x:1.5,face:-1,scale:1,color:'#c56a66'}],actions:[{subject:'a',kind:'talk',start:0,duration:8}],props:[],objects:[],comic:[],inserts},{characterIds:['a','b'],seconds:8,title:'Sample'});
const at=(o)=>({presentation:'overlay',start:.5,duration:7,...o});
const samples=[
  ['Document, over the scene',at({preset:'document',purpose:'reveals the amount',title:'REMITTANCE SLIP',rows:[{label:'Sender',value:'Ana Cruz'},{label:'Amount',value:'₱12,000'},{label:'Date',value:'Mar 4, 2026'},{label:'Ref no.',value:'0042-77'}],stamp:'PAID'})],
  ['Document, full frame',at({preset:'document',presentation:'fullFrame',purpose:'reveals the amount',title:'REMITTANCE SLIP',rows:[{label:'Sender',value:'Ana Cruz'},{label:'Amount',value:'₱12,000'},{label:'Date',value:'Mar 4, 2026'}],stamp:'REJECTED'})],
  ['Phone: message',at({preset:'phone',presentation:'fullFrame',purpose:'the result arrives',title:'Ana',messages:[{from:'them',text:'Did you see the results?'},{from:'me',text:'Not yet. Tell me!'},{from:'them',text:'We both passed!'}]})],
  ['Phone: social post',at({preset:'phone',presentation:'fullFrame',layout:'post',purpose:'the family sees the news',author:'Ana Cruz',text:'We passed the exam today. Thank you everyone!',stats:'120 likes'})],
  ['Phone: comments',at({preset:'phone',presentation:'fullFrame',layout:'comments',purpose:'friends react',title:'Comments',comments:[{author:'Ben',text:'Congratulations!'},{author:'Mia',text:'So proud of you both'},{author:'Lola',text:'God bless'}]})],
  ['Sign: celebration',at({preset:'sign',style:'celebration',purpose:'the party sign changes',lines:['HAPPY','BIRTHDAY!']})],
  ['Sign: banner',at({preset:'sign',style:'banner',purpose:'the shop closes',lines:['CLOSED','Back tomorrow']})],
  ['Card',at({preset:'card',purpose:'shows the order',title:'ORDER READY',rows:[{label:'Item',value:'Red shoes'},{label:'Size',value:'8'},{label:'Total',value:'₱1,850'}]})]
];
const f=await openFrames();
try{
  for(const [orientation,w,h] of [['portrait',390,693],['wide',640,360]])for(const world of [null]){
    const cells=[];
    for(const [name,insert] of samples){
      const shot={id:'s',seconds:8,start:0,end:8,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:8},
        stick:{style:'Bold Line Stickman',designs:{characters:[],models:[],movements:[],effects:[]},speech:[],...(world?{world3d:world}:{}),stage:stage([insert])}};
      let png;try{png=(await f.render([{shot,w,h,time:3}]))[0];}catch(e){console.log(orientation,name,'FAILED',e.message.slice(0,160));continue;}
      cells.push({name,png});
    }
    const cols=orientation==='portrait'?4:2,rows=Math.ceil(cells.length/cols);
    const sheet=sharp({create:{width:cols*w,height:rows*(h+22),channels:3,background:'#222'}});
    const layers=[];
    for(const [i,c] of cells.entries()){
      const x=(i%cols)*w,y=Math.floor(i/cols)*(h+22);
      layers.push({input:c.png,left:x,top:y+22},{input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="22"><text x="6" y="16" font-family="monospace" font-size="14" fill="#fff">${c.name.replace(/&/g,'&amp;')}</text></svg>`),left:x,top:y});
    }
    await writeFile(join(OUT,`inserts-${orientation}.png`),await sheet.composite(layers).png().toBuffer());
    console.log('wrote',orientation,cells.length);
  }
}finally{await f.close();}
