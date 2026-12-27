// The hairstyles of Storybook Cartoon 3D as pictures of their own, drawn by the app's own code at full size, and review sheets made from them. Run from the root of the repository:
//   node .claude/skills/storybook-character/scripts/hairs.mjs outdir [men|women|boys|name,name] [pixels]
// Writes outdir/<group>/<style>/<front|left|back|right>.png (transparent, 1024 unless given) and outdir/sheet-<group>-<n>.png.
// Everybody in a group stands in the same place before the same camera, at the moment of the popup (1.7 s, when a standing person hardly sways): only the hair differs.
import {mkdirSync,writeFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';
const {openFrames}=await import(pathToFileURL(process.cwd()+'/tests/helpers/stick-frames.mjs').href);
const [out,which='all',px='1024']=process.argv.slice(2);
if(!out){console.error('usage: hairs.mjs outdir [men|women|boys|name,name] [pixels]');process.exit(2);}
const page=await openFrames({extra:`
import {buildStage,storybook} from './app/shared/stick/build.mjs';import {paintNodes} from './app/shared/stick/paint.mjs';import {storyLook} from './app/shared/stick/hints.mjs';import {readyLooks} from './app/shared/stick/ready-looks.mjs';
// The same choices as the buttons of the popup in Assets.
const VIEWS={front:{face:1},left:{face:-1,view:'side'},back:{face:1,view:'back'},right:{face:1,view:'side'}},TITLES={front:'FRONT',left:'LEFT SIDE',back:'BACK',right:'RIGHT SIDE'};
const styles=readyLooks.filter(l=>/^Storybook (men|women|boys)$/.test(l.sheet)).map(l=>({...l,group:l.sheet.slice(10)})),MODEL={men:'Father',women:'Mother',boys:'Little boy'},SPAN={men:1.5,women:1.85,boys:1.35},DOWN={men:.06,women:.24,boys:.02};
window.list=q=>styles.filter(l=>q==='all'||l.group===q||q.split(',').includes(l.name)).map(l=>[l.name,l.group]);
const pictures={};
window.hair=(name,px)=>{const l=styles.find(l=>l.name===name),model=readyLooks.find(m=>m.name===(l.on??MODEL[l.group])).look,{hair,cut,book}=l.look;
  return Object.fromEntries(Object.entries(VIEWS).map(([v,at])=>{const c=document.createElement('canvas');c.width=c.height=px;
    const {faces:[f]}=buildStage({environment:'stage',camera:'static',shot:'medium',actors:[{id:'sample',x:0,scale:1,color:'#d5a64e',...at}],actions:[],objects:[],props:[],cues:[]},{characters:[],models:[],movements:[],effects:[],looks:{},people:{sample:{...storyLook({name:'sample'}),...model,cut,book,...(hair?{hair}:{})}}},storybook,1.7,4,[],1280,720,false,true);
    paintNodes(c.getContext('2d'),px,px,{x:0,y:f.y-DOWN[l.group]*f.size,zoom:px/(SPAN[l.group]*f.size)},f.nodes());(pictures[name]??={})[v]=c;return [v,c.toDataURL().split(',')[1]];}));};
// A sheet shows the pictures above, only smaller.
window.sheet=(title,names)=>{const Q=300,L=200,H=100,c=document.createElement('canvas');c.width=L+4*Q;c.height=H+names.length*Q;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#111';x.textAlign='center';x.imageSmoothingQuality='high';
  x.font='bold 32px Arial';x.fillText(title,c.width/2,40);x.font='bold 23px Arial';Object.values(TITLES).forEach((t,i)=>x.fillText(t,L+Q*(i+.5),86));
  names.forEach((name,r)=>{const lines=[];x.font='bold 22px Arial';for(const w of name.toUpperCase().split(' '))if(lines.length&&(lines.at(-1)+' '+w).length<=12)lines[lines.length-1]+=' '+w;else lines.push(w);lines.forEach((t,k)=>x.fillText(t,L/2,H+Q*(r+.5)+8+(k-(lines.length-1)/2)*28));
    Object.keys(VIEWS).forEach((v,i)=>{x.fillStyle='#9fb1ba';x.fillRect(L+Q*i,H+Q*r,Q-4,Q-4);x.drawImage(pictures[name][v],L+Q*i,H+Q*r,Q-4,Q-4);x.fillStyle='#111';});});
  return c.toDataURL().split(',')[1];};`});
const save=(path,data)=>writeFileSync(path,Buffer.from(data,'base64')),file=name=>name.toLowerCase().replaceAll(' ','-');
let failed=0;
try{
  const list=await page.evaluate(q=>window.list(q),which);if(!list.length)throw Error('no hairstyle is called '+which);
  for(const [name,group] of list){const dir=`${out}/${group}/${file(name)}`;mkdirSync(dir,{recursive:true});for(const [view,data] of Object.entries(await page.evaluate(a=>window.hair(...a),[name,+px])))save(`${dir}/${view}.png`,data);}
  for(const group of new Set(list.map(l=>l[1]))){const names=list.filter(l=>l[1]===group).map(l=>l[0]),pages=Math.ceil(names.length/9);
    for(let p=0;p<pages;p++)save(`${out}/sheet-${group}-${p+1}.png`,await page.evaluate(a=>window.sheet(...a),[`${group==='boys'?"BOYS'":group.toUpperCase()+"'S"} HAIRSTYLES${pages>1?` ${p+1} / ${pages}`:''}`,names.slice(p*9,p*9+9)]));}
  console.log(list.length+' hairstyles in '+out);
}catch(e){console.error(String(e).slice(0,600));failed=1;}
await page.close();process.exit(failed);
