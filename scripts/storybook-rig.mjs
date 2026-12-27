// node scripts/storybook-rig.mjs [folder] : exports the Storybook Cartoon 3D family as rig parts, then puts them together again from the files to check them.
import {mkdirSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {openFrames} from '../tests/helpers/stick-frames.mjs';

const root=process.argv[2]??'rigs/storybook-cartoon-3d',SCALE=2,PEOPLE=['father','mother','child','teenboy','teengirl','lolo','lola','girl','tito','tita','cousinboy','cousingirl','tindera'],GOWNED=['mother','teengirl','lola','girl','tita','cousingirl','tindera'],VIEWS=['front','left','back','right'];
const page=await openFrames({extra:`
import {rigParts,FAMILY} from './app/shared/stick/bookrig/family.mjs';
import {assemble,trialPoses} from './app/shared/stick/bookrig/assemble.mjs';
import {drawItems} from './app/shared/stick/paint.mjs';
window.rig={trialPoses};
const S=${SCALE},N=1900,make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const work=make(N,N),wx=work.getContext('2d',{willReadFrequently:true});
window.cut=(who,view)=>{
  const p=FAMILY[who];
  return {landmarks:{crown:p.crown,chin:p.chin,neck:p.neck,shoulder:p.shoulder,waist:p.waist,hip:p.hip,knee:p.knee,ankle:p.ankle,sole:0},limbs:{upper_arm:p.arm[0],forearm:p.arm[1],thigh:p.hip-p.knee,lower_leg:p.knee-p.ankle},joints:p.r,parts:rigParts(who,view).map(({items,...o})=>{
    wx.setTransform(1,0,0,1,0,0);wx.clearRect(0,0,N,N);wx.setTransform(S,0,0,S,N/2,N/2);drawItems(wx,items);
    // The far limbs of a side view lie in the shade of the body.
    if(o.depth==='far'){wx.setTransform(1,0,0,1,0,0);wx.globalCompositeOperation='source-atop';wx.fillStyle='rgba(45,14,20,.17)';wx.fillRect(0,0,N,N);wx.globalCompositeOperation='source-over';}
    const {data}=wx.getImageData(0,0,N,N);let x1=N,y1=N,x2=0,y2=0;for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(data[(y*N+x)*4+3]){if(x<x1)x1=x;if(x>x2)x2=x;if(y<y1)y1=y;if(y>y2)y2=y;}
    if(x1<3||y1<3||x2>N-4||y2>N-4)throw Error(o.name+' does not fit the canvas');
    x1-=2;y1-=2;x2+=3;y2+=3;const c=make(x2-x1,y2-y1);c.getContext('2d').drawImage(work,-x1,-y1);
    return {...o,w:c.width,h:c.height,px:N/2-x1,py:N/2-y1,url:c.toDataURL()};
  })};
};
const files=new Map();
window.load=list=>Promise.all(list.map(([name,url])=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>{files.set(name,i);ok();};i.onerror=no;i.src=url;})));
const lay=(x,person,view,pose)=>{const list=assemble(person,view,pose);for(const {asset:a,m} of list){x.save();x.transform(...m);x.drawImage(files.get(a.name),-a.pivot.x,-a.pivot.y);x.restore();}return list;};
/** Tries a pose: every joint must be covered all round, everything must hang together, and no limb may change its length. */
window.check=(person,view,name,pose)=>{
  const W=2400,H=2700,c=make(W,H),x=c.getContext('2d',{willReadFrequently:true});x.translate(W/2,H-150);const list=lay(x,person,view,pose),{data}=x.getImageData(0,0,W,H),solid=(u,v)=>data[(Math.round(v)*W+Math.round(u))*4+3],bad=[],at={};
  for(const {asset:a,m} of list){
    at[a.slot]=[m[4],m[5]];if(Math.abs(Math.hypot(m[0],m[1])-1)>1e-9)bad.push(a.slot+' is resized');
    const kind=/^(upper_arm|forearm|hand|thigh|lower_leg|foot)/.exec(a.slot)?.[1];if(!kind)continue;
    const r=person.joint_radius[{upper_arm:'shoulder',forearm:'elbow',hand:'wrist',thigh:'hip',lower_leg:'knee',foot:'ankle'}[kind]]*S*.8;let holes=0;
    for(let i=0;i<72;i++)for(const k of [0,.35,.7,1])if(solid(W/2+m[4]+Math.cos(i*Math.PI/36)*r*k,H-150+m[5]+Math.sin(i*Math.PI/36)*r*k)<255)holes++;
    // Where a limb ends against nothing, there has to be a dark outline, not bare skin or cloth.
    const R=person.joint_radius[{upper_arm:'shoulder',forearm:'elbow',hand:'wrist',thigh:'hip',lower_leg:'knee',foot:'ankle'}[kind]]*S;let bare=0,rim=0;
    for(let i=0;i<120;i++){const q=i*Math.PI/60,p=k=>(Math.round(H-150+m[5]+Math.sin(q)*k)*W+Math.round(W/2+m[4]+Math.cos(q)*k))*4;let k=R*.8;while(k<R+24&&data[p(k)+3]>200)k++;if(k>=R+24)continue;rim++;let dark=false;for(let j=k-1;j>k-13;j--)if(data[p(j)]<75&&data[p(j)+1]<60)dark=true;if(!dark)bare++;}
    if(bare)bad.push(a.slot+' has '+bare+' of '+rim+' edge points without outline');
    if(holes)bad.push(a.slot+' has '+holes+' open points at its joint');
  }
  for(const {asset:a} of list){const want={forearm:'upper_arm',hand:'forearm',lower_leg:'thigh',foot:'lower_leg'}[/^(forearm|hand|lower_leg|foot)/.exec(a.slot)?.[1]];if(!want||list.find(q=>q.asset.slot===a.parent).asset.length)continue;const [p,q]=[at[a.slot],at[a.parent]],len=Math.hypot(p[0]-q[0],p[1]-q[1])/S;if(Math.abs(len-person.limb_length[want])>.05)bad.push(a.parent+' is '+len.toFixed(2)+' long');}
  // Pieces that do not touch the body.
  const seen=new Uint8Array(W*H),stack=[];let pieces=0;for(let i=0;i<W*H;i++){if(seen[i]||data[i*4+3]<128)continue;let size=0;stack.push(i);seen[i]=1;while(stack.length){const j=stack.pop();size++;const u=j%W;for(const k of [u&&j-1,u<W-1&&j+1,j-W,j+W])if(k>0&&k<W*H&&!seen[k]&&data[k*4+3]>=128){seen[k]=1;stack.push(k);}}if(size>20)pieces++;}
  // Small see-through specks closed in by the picture. A limb that moves may enclose a little background below the shoulders; standing, or in the head and neck, there must be none. An arm raised beside the head leaves real background between the two, so there only the joints are looked at. One to three points are the soft edge of a line.
  const open=new Uint8Array(W*H);for(let i=0;i<W*H;i++){if(open[i]||data[i*4+3]>=250)continue;let size=0,rim=false,u0=0,v0=0;stack.push(i);open[i]=1;while(stack.length){const j=stack.pop(),u=j%W;size++;u0+=u;v0+=(j-u)/W;if(!u||u===W-1||j<W||j>=W*(H-1))rim=true;for(const k of [u&&j-1,u<W-1&&j+1,j-W,j+W])if(k>0&&k<W*H&&!open[k]&&data[k*4+3]<250){open[k]=1;stack.push(k);}}if(!rim&&size>3&&size<400&&(name==='stand'||!/arm|elbow/.test(name)&&(H-150-v0/size)/S>person.landmarks.shoulder))bad.push('speck of '+size+' points at height '+Math.round((H-150-v0/size)/S)+', '+Math.round((u0/size-W/2)/S)+' beside the middle');}
  if(pieces!==1)bad.push(pieces+' separate pieces');
  let top=H,bottom=0;for(let y=0;y<H;y++)for(let u=0;u<W;u++)if(data[(y*W+u)*4+3]>=128){if(y<top)top=y;bottom=y;}
  return {view,pose:name,ok:!bad.length,problems:bad,crown:(H-150-top)/S,sole:(H-150-bottom-1)/S,heights:Object.fromEntries(Object.entries(at).map(([k,[,v]])=>[k,+(-v/S).toFixed(2)]))};
};
const word=(x,t,u,v,size=22,o='center')=>{x.fillStyle='#2a1a12';x.font='bold '+size+'px Arial';x.textAlign=o;x.fillText(t,u,v);};
const sheet=(w,h)=>{const c=make(w,h),x=c.getContext('2d');x.fillStyle='#ffffff';x.fillRect(0,0,w,h);return [c,x];};
const TITLE={front:'FRONT',left:'LEFT PROFILE',back:'BACK',right:'RIGHT PROFILE'};
window.turnaround=(person,guides)=>{
  const H=person.landmarks.crown,Z=.62,step=S*Z*430,h=(H+130)*S*Z,[c,x]=sheet(step*4+(guides?150:0),h),y0=h-85;
  if(guides)for(const [k,v] of Object.entries({...person.landmarks,elbow:person.levels.elbow,wrist:person.levels.wrist})){const y=y0-v*S*Z;x.strokeStyle='#2f8fe8';x.globalAlpha=.75;x.lineWidth=1.5;x.setLineDash([9,6]);x.beginPath();x.moveTo(140,y);x.lineTo(c.width,y);x.stroke();x.setLineDash([]);x.globalAlpha=1;word(x,k,130,y+7,20,'right');}
  ['front','left','back','right'].forEach((v,i)=>{x.save();x.translate((guides?150:0)+step*(i+.5),y0);x.scale(Z,Z);lay(x,person,v,{});x.restore();word(x,TITLE[v],(guides?150:0)+step*(i+.5),h-30,30);});
  return c.toDataURL();
};
window.master=person=>{
  // Every part of every view on its own, the longest first in each row.
  const Z=.42,W=2400;let y=90;const cells=[];for(const v of ['front','left','back','right']){cells.push({title:TITLE[v],y});y+=54;let u=30,tall=0;for(const a of person.assets.filter(q=>q.view===v)){const w=Math.max(150,a.size.width*Z+26),h=a.size.height*Z;if(u+w>W-20){u=30;y+=tall+56;tall=0;}cells.push({a,x:u+w/2,y,w:a.size.width*Z,h});u+=w;tall=Math.max(tall,h);}y+=tall+90;}
  const [c,x]=sheet(W,y);word(x,person.character.toUpperCase()+' – RIG PARTS',W/2,52,40);
  for(const q of cells){if(q.title){x.fillStyle='#efe6d8';x.fillRect(0,q.y-6,W,40);word(x,q.title,30,q.y+24,26,'left');continue;}const X=q.x-q.w/2;x.drawImage(files.get(q.a.name),X,q.y,q.w,q.h);const px=X+q.a.pivot.x*Z,py=q.y+q.a.pivot.y*Z;x.strokeStyle='#ffffff';x.lineWidth=5;x.beginPath();x.arc(px,py,6,0,7);x.stroke();x.strokeStyle='#e0218a';x.lineWidth=2.5;x.beginPath();x.arc(px,py,6,0,7);x.stroke();word(x,q.a.name.slice(person.character.length+q.a.view.length+2),q.x,q.y+Math.max(q.h,q.a.pivot.y*Z+6)+24,16);}
  return c.toDataURL();
};
window.poses=(person,view)=>{
  const list=Object.entries(trialPoses(view,person.gowned)),side=view==='left'||view==='right',f=view==='right'?1:-1,Z=side?.29:.25,cw=S*Z*(side?600:760),ch=(person.landmarks.crown+250)*S*Z,cols=6,[c,x]=sheet(cw*cols,ch*Math.ceil(list.length/cols)+70);word(x,person.character.toUpperCase()+' – '+TITLE[view]+' – put together from the exported parts',c.width/2,46,30);
  list.forEach(([name,pose],i)=>{const u=cw*(i%cols+.5)+(name==='arm side'?S*Z*170:0),v=70+ch*(Math.floor(i/cols)+1)-50;x.save();x.translate(u,v);x.scale(Z,Z);
    const stool=()=>{const r=person.joint_radius.hip,top=(side?person.landmarks.knee-r*.92:person.landmarks.knee+(view==='back'?-r*.35:r*.2))*S,w=(side?r*3.2:r*6)*S,l=side?f*r*S*.35-w/2:-w/2;x.fillStyle='#d9c3a0';x.strokeStyle='#8a6a48';x.lineWidth=7;for(const [a,b,c,d] of [[l+w*.08,-top,w*.1,top],[l+w*.82,-top,w*.1,top],[l,-top,w,26*S]]){x.beginPath();x.rect(a,b,c,d);x.fill();x.stroke();}};
    if(name==='sit'&&view!=='back')stool();lay(x,person,view,pose);if(name==='sit'&&view==='back')stool();x.restore();word(x,name.toUpperCase(),u,v+36,20);});
  return c.toDataURL();
};`});
const png=url=>Buffer.from(url.split(',')[1],'base64'),only=process.argv[3]?[process.argv[3]]:PEOPLE,report=[];
const JOINT={pelvis:'hips',torso:'waist',neck:'neck',head:'skull',upper_arm:'shoulder',forearm:'elbow',hand:'wrist',thigh:'hip',lower_leg:'knee',foot:'ankle',skirt:'hips'};
const jointOf=slot=>{const m=/^(upper_arm|forearm|hand|thigh|lower_leg|foot)_(\w+)$/.exec(slot);return m?`${JOINT[m[1]]}_${m[2]}`:JOINT[slot]??'skull';};
mkdirSync(root,{recursive:true});const people={};
for(const who of only){
  const dir=join(root,who),assets=[];let info;if(existsSync(join(dir,'parts')))rmSync(join(dir,'parts'),{recursive:true});
  for(const view of VIEWS){
    info=await page.evaluate(([a,b])=>window.cut(a,b),[who,view]);mkdirSync(join(dir,'parts',view),{recursive:true});
    for(const p of info.parts){
      const name=`${who}_${view}_${p.name}`,file=`parts/${view}/${name}.png`;writeFileSync(join(dir,file),png(p.url));
      assets.push({name,file,character:who,view,slot:p.slot,...(p.side?{side:p.side}:{}),...(p.depth?{depth:p.depth}:{}),...(p.layer?{layer:p.layer}:{}),...(p.variant?{variant:p.variant}:{}),joint:jointOf(p.slot),parent:p.parent,parent_joint:p.parent?jointOf(p.parent):null,pivot:{x:p.px,y:p.py},attach:p.at.map(v=>+(v*SCALE).toFixed(2)),rest_rotation:p.rest,size:{width:p.w,height:p.h},draw_order:p.order,...(p.forward?{draw_order_forward:p.forward}:{}),...(p.length?{length:p.length*SCALE}:{})});
    }
  }
  const person={character:who,scale:SCALE,landmarks:info.landmarks,limb_length:info.limbs,joint_radius:info.joints,assets};
  await page.evaluate(l=>window.load(l),assets.map(a=>[a.name,'data:image/png;base64,'+readFileSync(join(dir,a.file)).toString('base64')]));
  const results=await page.evaluate(async p=>{const {trialPoses}=window.rig;const out=[];for(const v of ['front','left','back','right'])for(const [name,pose] of Object.entries(trialPoses(v,p.gowned)))out.push(window.check(p,v,name,pose));return out;},{...person,gowned:GOWNED.includes(who)});
  const stand=results.filter(r=>r.pose==='stand'),first=stand[0].heights;person.levels={elbow:first.forearm_L,wrist:first.hand_L};
  writeFileSync(join(dir,'manifest.json'),JSON.stringify({about:'Lengths of pivot, attach, size and length are pixels of the exported files; landmarks, levels, limb_length and joint_radius are file pixels divided by scale. y runs down. attach is where the joint lies from the joint of the parent, before rotation; rest_rotation and all turns are clockwise degrees. Draw the lowest draw_order first; arms seen from behind take draw_order_forward while they reach in front of the body. Assets of one slot with a variant take each other\'s place; while a variant with a length is in use, the next joint lies that far below it.',...person},null,1));
  writeFileSync(join(dir,'turnaround.png'),png(await page.evaluate(p=>window.turnaround(p,false),person)));writeFileSync(join(dir,'alignment.png'),png(await page.evaluate(p=>window.turnaround(p,true),person)));writeFileSync(join(dir,'master-sheet.png'),png(await page.evaluate(p=>window.master(p),person)));
  for(const v of VIEWS)writeFileSync(join(dir,`rig-preview-${v}.png`),png(await page.evaluate(([p,w])=>window.poses(p,w),[{...person,gowned:GOWNED.includes(who)},v])));
  people[who]={manifest:`${who}/manifest.json`,assets:assets.length};report.push({character:who,poses:results.length,failed:results.filter(r=>!r.ok).map(({view,pose,problems})=>({view,pose,problems})),standing:stand.map(({view,crown,sole,heights})=>({view,crown,sole,heights}))});
}
await page.close();
if(only.length===PEOPLE.length)writeFileSync(join(root,'manifest.json'),JSON.stringify({style:'Storybook Cartoon 3D',scale:SCALE,views:VIEWS,characters:people},null,1));
writeFileSync(join(root,only.length===PEOPLE.length?'checks.json':`checks-${only[0]}.json`),JSON.stringify(report,null,1));
for(const r of report){console.log(r.character,r.poses,'poses,',r.failed.length,'failed');for(const f of r.failed.slice(0,14))console.log('  ',f.view,f.pose,f.problems.join('; '));for(const s of r.standing)console.log('  ',s.view,'crown',s.crown,'sole',s.sole);}
if(report.some(r=>r.failed.length))process.exitCode=1;
