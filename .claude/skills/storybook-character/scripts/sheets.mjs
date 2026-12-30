// Pictures of Storybook Cartoon 3D people, for looking at them and for the owner's approval. Run from the root of the repository:
//   node .claude/skills/storybook-character/scripts/sheets.mjs turn|hair|arms|parts|scene|faces out.png who,who [zoom]
// turn: four full views each. hair: four views and close-ups. arms: four poses in four views. parts: both arms in pieces and the drawing order. scene: up to five people acting in the app's own drawing. faces: every expression of up to two people, close up.
import {writeFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';
const {openFrames}=await import(pathToFileURL(process.cwd()+'/tests/helpers/stick-frames.mjs').href);
const [mode,out,list,Z='1']=process.argv.slice(2);
if(!['turn','hair','arms','parts','scene','faces'].includes(mode)||!out||!list){console.error('usage: sheets.mjs turn|hair|arms|parts|scene|faces out.png who,who [zoom]');process.exit(2);}
const page=await openFrames({extra:`
import {rigParts,FAMILY,VIEWS} from './app/shared/stick/bookrig/family.mjs';
import {assemble} from './app/shared/stick/bookrig/assemble.mjs';
import {drawItems} from './app/shared/stick/paint.mjs';
import {drawStage} from './app/shared/stick/draw.ts';
import {storyLook} from './app/shared/stick/hints.mjs';import {expressions} from './app/shared/stick/stage.mjs';
import {kindOf} from './app/shared/stick/bookrig/people.mjs';import {readyLooks} from './app/shared/stick/ready-looks.mjs';
const T={front:'FRONT',left:'LEFT SIDE',back:'BACK',right:'RIGHT SIDE'};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');return [c,x];};
const txt=(x,t,u,v,s,o='center')=>{x.fillStyle='#2a1a12';x.font='bold '+s+'px Arial';x.textAlign=o;x.fillText(t,u,v);};
const all=(who,view)=>({character:who,scale:1,landmarks:{ankle:FAMILY[who].ankle},assets:rigParts(who,view).map(q=>({...q,view,attach:q.at,rest_rotation:q.rest,draw_order:q.order,draw_order_forward:q.forward}))});
const lay=(x,who,view,pose,keep)=>{const r=assemble(all(who,view),view,pose);for(const {asset,m} of r){if(keep&&!keep(asset))continue;if(asset.depth==='far'){const [c,y]=mk(x.canvas.width,x.canvas.height);y.setTransform(x.getTransform());y.transform(...m);drawItems(y,asset.items);y.setTransform(1,0,0,1,0,0);y.globalCompositeOperation='source-atop';y.fillStyle='rgba(45,14,20,.17)';y.fillRect(0,0,c.width,c.height);x.save();x.setTransform(1,0,0,1,0,0);x.drawImage(c,0,0);x.restore();}else{x.save();x.transform(...m);drawItems(x,asset.items);x.restore();}}return r;};
const cell=(who,view,pose,w,h,Z,lo,keep,dx=0)=>{const [c,x]=mk(w,h);x.translate(w/2+dx,h-8+lo*Z);x.scale(Z,Z);const r=lay(x,who,view,pose,keep);return [c,r];};
const SCENES={STAND:()=>[{}],BACK:()=>[{view:'back'}],WALK:x=>[{x:x-2.4},{kind:'walk',targetX:x}],WAVE:()=>[{},{kind:'wave'}],POINT:()=>[{},{kind:'point'}],SIT:()=>[{},{kind:'sit',duration:.5}]};
const look=who=>({...storyLook({name:who}),...readyLooks.find(l=>/^(Storybook|Cinematic) characters$/.test(l.sheet)&&kindOf(l.look)===who).look});
const sized=who=>who==='cinebaby'?.45:who==='cinetoddler'?.6:FAMILY[who].crown<=900&&!/lol[ao]$/.test(who)?.75:1,styleOf=list=>list.some(who=>who.startsWith('cine'))?'Cinematic Cartoon 3D':'Storybook Cartoon 3D';
const scene=list=>{
  const w=960,h=540,[c,x]=mk(w*2,(h+34)*3);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  Object.entries(SCENES).forEach(([name,make],i)=>{const actors=[],actions=[];list.forEach((id,j)=>{const at=(j-(list.length-1)/2)*2,[actor,...todo]=make(at);actors.push({id,x:at,face:1,scale:sized(id),color:'#d5a64e',...actor});for(const q of todo)actions.push({subject:id,start:0,duration:4,...q});});
    const [k,g]=mk(w,h);drawStage(g,w,h,{id:'s',seconds:4,stick:{stage:{environment:'room',camera:'static',shot:'medium',actors,actions,props:[],objects:[],cues:[]},designs:{cast:list,people:Object.fromEntries(list.map(q=>[q,look(q)])),looks:{}},style:styleOf(list)}},1.3);
    x.drawImage(k,w*(i%2),(h+34)*Math.floor(i/2));txt(x,name,w*(i%2+.5),(h+34)*(Math.floor(i/2)+1)-10,20);});
  return c.toDataURL();
};
const faces=list=>{
  const kinds=['calm','talk',...expressions,'blink'],W=1300,H=1026,s=400,[c,x]=mk(s*5,(s+40)*3*list.length);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  list.forEach((who,j)=>kinds.forEach((kind,i)=>{const [k,g]=mk(W,H),u=s*(i%5),v=(s+40)*(Math.floor(i/5)+3*j);
    drawStage(g,W,H,{id:'s',seconds:4,stick:{stage:{environment:'room',camera:'static',shot:sized(who)<.75?'close':'close-up',focus:who,actors:[{id:who,x:0,face:1,scale:sized(who),color:'#d5a64e'}],actions:kind==='calm'?[]:[{subject:who,kind,start:0,duration:4}],props:[],objects:[],cues:[]},designs:{cast:[who],people:{[who]:look(who)},looks:{}},style:styleOf(list)}},1.3);
    x.drawImage(k,W*(sized(who)<.75?.29:.32),H*(sized(who)<.75?.12:.08),W*(sized(who)<.75?.42:.34),W*(sized(who)<.75?.42:.34),u,v,s,s);txt(x,who.toUpperCase()+' – '+kind.toUpperCase(),u+s/2,v+s+27,20);}));
  return c.toDataURL();
};
window.go=(mode,list,Z)=>{
  for(const who of list)if(!FAMILY[who])throw Error('nobody is called '+who+'; there are '+Object.keys(FAMILY).join(', '));
  if(mode==='scene')return scene(list);
  if(mode==='faces')return faces(list.slice(0,2));
  if(mode==='turn'){const w=390*Z,h=1080*Z+70*Z,[c,x]=mk(w*4,h*list.length);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);list.forEach((who,j)=>VIEWS.forEach((v,i)=>{x.drawImage(cell(who,v,{},w,h-50*Z,Z,-6)[0],w*i,h*j);txt(x,(i?'':who.toUpperCase()+' – ')+T[v],w*(i+.5),h*(j+1)-16*Z,20*Z);}));return c.toDataURL();}
  if(mode==='hair'){const who=list[0],w=390*Z,h=1080*Z,k=Z*2.3,W=w*4,H=520*k,[c,x]=mk(W,h+H+90*Z);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
    VIEWS.forEach((v,i)=>{x.drawImage(cell(who,v,{},w,h-40*Z,Z,-6)[0],w*i,0);txt(x,T[v],w*(i+.5),h-10*Z,20*Z);});
    const top=FAMILY[who].crown+20;['left','back'].forEach((v,i)=>{x.drawImage(cell(who,v,{},W/2,H,k,top-520)[0],W/2*i,h+30*Z);txt(x,v==='back'?'BACK, CLOSE-UP':'LEFT SIDE, CLOSE-UP',W/2*(i+.5),h+H+70*Z,22*Z);});return c.toDataURL();}
  const o=(l,r,a,b=a)=>({['upper_arm_'+l]:a[0],['upper_arm_'+r]:-b[0],['forearm_'+l]:a[1],['forearm_'+r]:-b[1]}),F={DOWN:{},RAISED:{turn:o('R','L',[140,8])},BENT:{turn:o('R','L',[16,-104])},'REACHING OUT':{turn:o('R','L',[78,4])}},B={DOWN:{},RAISED:{turn:o('L','R',[140,8])},BENT:{turn:o('L','R',[16,-104]),forward:true},'REACHING OUT':{turn:o('L','R',[78,4])}},
    side=f=>{const n=(a,b,c,d)=>({turn:{upper_arm_near:f*a,forearm_near:f*b,upper_arm_far:f*c,forearm_far:f*d}});return {DOWN:{},RAISED:n(172,6,140,8),BENT:n(20,100,24,84),'REACHING FORWARD':n(96,0,68,6)};},P={front:F,left:side(1),back:B,right:side(-1)};
  if(mode==='arms'){const who=list[0],w=(FAMILY[who].arm[0]+FAMILY[who].arm[1]+FAMILY[who].x.shoulder+110)*2*Z,h=1160*Z,[c,x]=mk(w*4,h*4+20);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);VIEWS.forEach((v,j)=>Object.entries(P[v]).forEach(([n,p],i)=>{x.drawImage(cell(who,v,p,w,h-44*Z,Z,-6)[0],w*i,h*j);txt(x,T[v]+' – '+n,w*(i+.5),h*(j+1)-14*Z,22*Z);}));return c.toDataURL();}
  // the parts of both arms in a side view, and the order they are drawn in
  const who=list[0],[c,x]=mk(1500*Z,1130*Z);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  ['far','near'].forEach((d,i)=>{const parts=rigParts(who,'left').filter(q=>q.depth===d&&/arm|hand/.test(q.slot));let y=120*Z;txt(x,d.toUpperCase()+' ARM',(150+i*230)*Z,46*Z,24*Z);for(const q of parts){const [m,g]=mk(260*Z,420*Z);g.translate(130*Z,60*Z);g.scale(Z*1.3,Z*1.3);drawItems(g,q.items);if(d==='far'){g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-atop';g.fillStyle='rgba(45,14,20,.17)';g.fillRect(0,0,m.width,m.height);}
    x.drawImage(m,(20+i*230)*Z,y);x.strokeStyle='#fff';x.lineWidth=6*Z;for(const s of ['#fff','#e0218a']){x.strokeStyle=s;x.lineWidth=(s==='#fff'?7:3)*Z;x.beginPath();x.arc((150+i*230)*Z,y+60*Z,7*Z,0,7);x.stroke();}
    txt(x,q.name.replace(/_(near|far)/,'').replace('_',' '),(150+i*230)*Z,y-2*Z,17*Z);y+=(/upper/.test(q.name)?340:/fore/.test(q.name)?290:0)*Z;}});
  const [a,r]=cell(who,'left',{turn:{upper_arm_near:14,upper_arm_far:34,forearm_far:20,forearm_near:0}},600*Z,1080*Z,Z,-6);x.drawImage(a,430*Z,10*Z);
  txt(x,'DRAWN IN THIS ORDER, BACK TO FRONT',1210*Z,46*Z,20*Z);r.forEach(({asset:q},i)=>{const arm=/arm|hand/.test(q.slot);x.fillStyle=arm?(q.depth==='far'?'#e6d5c3':'#ffd9a8'):'#f6f3ee';x.fillRect(1010*Z,(70+i*48)*Z,400*Z,40*Z);txt(x,(i+1)+'.  '+q.name.replaceAll('_',' '),1026*Z,(97+i*48)*Z,20*Z,'left');});return c.toDataURL();
};`});
let failed=0;
try{const u=await page.evaluate(a=>window.go(...a),[mode,list.split(','),+Z]);writeFileSync(out,Buffer.from(u.split(',')[1],'base64'));console.log(out);}catch(e){console.error(String(e).slice(0,600));failed=1;}
await page.close();process.exit(failed);
