// People sit on the furniture a place has, never on a chair that was added, and their hands use what lies on its table.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {cleanDesigns,designKey} from '../app/shared/stick/designs.mjs';
import {added,changed,findUse,frontOf,useFor,useOf} from '../app/shared/stick/furnish.mjs';
import {bookBody} from '../app/shared/stick/art/storybook.mjs';
import {firstReady,readyLooks} from '../app/shared/stick/ready-looks.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {armsOn,assign,handsAt,poseOf,sayProblems,sitOf} from '../app/shared/stick/seating.mjs';
import {sizeAt,standsOf,viewOf} from '../app/shared/stick/views.mjs';
import {buildStage,styles} from '../app/shared/stick/build.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {room,stool} from './helpers/dining-room.mjs';

const flat={id:'place-dining',name:'Dining',category:'object',shapes:[{type:'rect',color:'#86b4cc',points:[-20,0,20,18]}],parts:[],seats:[]};
const designs=(view=room)=>cleanDesigns({models:[{...flat,views:[view]}]}),view=designs().models[0].views[0],approve=(v,ids)=>({...v,use:useFor(v,{...v.use,seats:v.use.seats.map(s=>ids.includes(s.id)||ids.includes(s.item)?{...s,state:'approved'}:s)})});
const actor=(id,x,scale=1)=>({id,x,face:1,scale,color:'#d5a64e'}),sit=(subject)=>({subject,kind:'sit',start:0,duration:.5});
const stage=(o={})=>({environment:'room',place:'place-dining',effect:'none',camera:'static',props:[],actors:[actor('kid',-3,.75),actor('dad',0),actor('mom',3)],actions:['kid','dad','mom'].map(sit),matchView:{view:'view-1'},...o});
const adult={hip:2,shoulder:3.2,head:3.9,arm:[.7,.57],leg:[.88,.9]},seatedIn=(v,s=stage())=>{const stands=standsOf(s,v,8);return new Map([...stands].filter(([,p])=>p.place).map(([id,p])=>[id,sitOf(v,p.place,{body:adult,scale:id==='kid'?.75:1})]));};
const mugId=view.use.things.find(t=>t.kind==='mug'&&t.box[0]>0).id,plateId=view.use.things.find(t=>t.kind==='plate').id;

test('seats, tables and things are found with how sure it is and why; shelves and a stool with a plant on it are no seats',()=>{
  const {seats,tables,things}=view.use;
  assert.deepEqual(seats.map(s=>[s.item,s.kind,s.capacity]).sort(),[['behind','stool',1],['left','stool',1],['right','stool',1]]);
  assert.deepEqual(['left','right','behind'].map(id=>seats.find(s=>s.item===id).face),['right','left','front']);
  assert.equal(seats.find(s=>s.item==='behind').state,'check','a seat partly behind the table has to be looked at');assert.equal(seats.find(s=>s.item==='left').state,'sure');
  assert.deepEqual(tables.map(t=>t.item),['table']);assert.deepEqual(things.map(t=>t.kind).sort(),['mug','mug','plate']);
  for(const r of [...seats,...tables,...things])assert.ok(r.how.length&&r.sure>0&&r.sure<=1,r.id);
  assert.deepEqual(findUse(view),findUse(view),'the same drawing gives the same answer');
});
test('a slanting sofa holds several people, and people are as large as the seats ask for',async()=>{
  const sala=JSON.parse(await readFile(new URL('./fixtures/sala-view.json',import.meta.url),'utf8')),use=designs(sala).models[0].views[0].use,sofa=use.seats.find(s=>/sofa/i.test(s.name));
  assert.ok(sofa&&sofa.kind==='bench'&&sofa.capacity>=2);assert.equal(sofa.face,'right');
  // The near arm of the sofa covers whoever sits beside it; the stripes of the blanket under them do not.
  const item=sala.items.find(i=>i.id===sofa.item),shapes=[{type:'polygon',color:'#c9a27e',points:[0,1,1,1.4,2,1.2,1,.8]},{type:'line',color:'#94523c',width:.02,points:[.2,1.1,.6,1.2]},{type:'line',color:'#7b5331',width:.1,points:[0,.8,4,1.2]},{type:'line',color:'#7b5331',width:.2,points:[.3,1.4,.3,.6]}];
  assert.deepEqual(frontOf({shapes},{front:[[0,.5],[.8,.5],[.8,1.5],[0,1.5]]}),[shapes[3]]);assert.ok(!sofa.front||frontOf(item,sofa).length);
});
test('what a person settled is kept and saved, until that thing is drawn differently; the picture stays approved',()=>{
  const seat=view.use.seats.find(s=>s.item==='left'),moved={...view,use:{...view.use,seats:view.use.seats.map(s=>s===seat?changed(view,'seats',s,{dx:.3}):s.item==='behind'?{...s,state:'rejected'}:s)}};
  const again=designs(moved).models[0].views[0];assert.deepEqual(designs(again).models[0].views[0].use,again.use,'saving twice changes nothing');
  assert.ok(Math.abs(again.use.seats.find(s=>s.id===seat.id).from[0]-seat.from[0]-.3)<.01);assert.equal(again.use.seats.find(s=>s.item==='behind').state,'rejected');
  assert.equal(designKey(designs(moved).models[0]),designKey(designs().models[0]));
  const redrawn={...again,items:again.items.map(i=>i.id==='left'?stool('left',-2.5,2.1,1.5,1.5):i)},now=designs(redrawn).models[0].views[0].use.seats.find(s=>s.item==='left');
  assert.equal(now.state,'check');assert.ok(now.how.some(h=>/drawn again/.test(h)));
  const own=added(view,'seats'),withOwn=designs({...view,use:{...view.use,seats:[...view.use.seats,own]}}).models[0].views[0].use;assert.ok(withOwn.seats.some(s=>s.id===own.id&&s.hand));
  // Nonsense from outside is dropped.
  assert.deepEqual(designs({...view,use:{seats:[{id:'x',from:'a'},null],tables:[{}],things:[{item:'gone'}]}}).models[0].views[0].use,view.use);
});
test('the child gets a stool at the side, the grown-ups the others, and nobody sits on a seat that waits for approval',()=>{
  const open=approve(view,['behind']),at=id=>standsOf(stage(),open,8).get(id).place.own.item;
  assert.deepEqual(['kid','dad','mom'].map(at),['left','behind','right']);
  const {problems}=standsOf(stage(),view,8);assert.equal(problems.length,1);assert.match(sayProblems(problems)[0],/no free seat here and stays standing\. 1 seat still needs your approval/);
  const by=standsOf(stage({matchView:{view:'view-1',sit:{kid:{seat:view.use.seats.find(s=>s.item==='right').id}}}}),open,8);assert.equal(by.get('kid').place.own.item,'right');assert.notEqual(by.get('mom').place.own.item,'right');
  assert.equal(assign(stage({matchView:{sit:{mom:{seat:'seat-gone'}}}}),open,[{id:'mom',from:1}]).problems[0].kind,'gone');
});
test('hips are on the seat and feet on or above its floor, in every style and with no chair added',()=>{
  const open=approve(view,['behind']),d={...designs(open),cast:['kid','dad','mom']};
  for(const s of seatedIn(open).values()){const [x,y]=s.picture([0,s.hip]);assert.ok(Math.abs(x-s.place.x)<.01&&y>=s.place.y&&y<s.place.y+.35,'hip '+y+' seat '+s.place.y);for(const f of s.feet)assert.ok(f[1]>-.4&&f[1]<s.hip);}
  for(const style of styles){
    const both=buildStage(stage(),d,style,2,8,[],900,1600);assert.equal(both.stands.filter(s=>s.seat).length,3,style);
    // Two seats are gone: two stay standing, and no more is drawn than the two people, not a chair for them.
    assert.equal(buildStage(stage(),{...designs({...view,use:{...view.use,seats:view.use.seats.map(s=>({...s,state:s.item==='left'?s.state:'rejected'}))}}),cast:d.cast},style,2,8,[],900,1600,false,'problems').length,2,style);
  }
});
test('a mug is lifted, drunk from and put back: one owner, one hand, the same size and place',()=>{
  const s=stage({actors:[actor('mom',3),actor('kid',-3,.75)],actions:[sit('mom'),sit('kid'),{subject:'mom',kind:'pickup',object:mugId,start:1,duration:1},{subject:'mom',kind:'drink',object:mugId,start:2.2,duration:1.5},{subject:'mom',kind:'putdown',object:mugId,start:4,duration:1}]}),sitters=seatedIn(view,s),at=t=>handsAt(s,view,sitters,t),mugAt=t=>at(t).things.get(mugId);
  assert.equal(mugAt(1.1).by,null);const sides=new Set();
  for(const t of [1.6,2,2.5,3,3.6,4.2]){assert.equal(mugAt(t).by,'mom',String(t));sides.add(mugAt(t).side);}
  assert.equal(sides.size,1);assert.equal(mugAt(6).by,null);assert.deepEqual(mugAt(6).at,useOf(view).things.find(t=>t.id===mugId).base);assert.deepEqual(at(8).problems,[]);
  // The hand never jumps from one moment to the next.
  let last=null;for(let t=1;t<5.2;t+=1/30){const q=at(t),side=[...sides][0],p=q.hands.get('mom')[side]??sitters.get('mom').rest(side==='left'?-1:1);if(last)assert.ok(Math.hypot(p[0]-last[0],p[1]-last[1])<.25,`jump at ${t.toFixed(2)}`);last=p;}
});
test('food is put on a plate, and nothing else is',()=>{
  const open=approve(view,['behind']),food={...open,use:{...open.use,things:open.use.things.map(t=>t.id===mugId?{...t,kind:'food',name:'Rice',state:'approved'}:t)}},plate=food.use.things.find(t=>t.id===plateId),s=stage({actors:[actor('mom',3)],matchView:{view:'view-1',sit:{mom:{seat:open.use.seats.find(s=>s.item==='behind').id}}},actions:[sit('mom'),{subject:'mom',kind:'pickup',object:mugId,start:1,duration:1},{subject:'mom',kind:'putdown',object:mugId,onto:plateId,start:3,duration:1.2}]}),served=handsAt(s,food,seatedIn(food,s),6);
  assert.deepEqual(served.problems,[]);assert.deepEqual(served.things.get(mugId).at,plate.base);
  assert.match(sayProblems(handsAt(s,open,seatedIn(open,s),6).problems)[0],/no free place/);
});
test('whoever walks in goes upright to the seat, sits down there, and leaves a mug on the table when they get up with it',()=>{
  const s=stage({actors:[actor('mom',5)],actions:[{subject:'mom',kind:'walk',start:0,duration:2,targetX:3},{subject:'mom',kind:'sit',start:2,duration:.8},{subject:'mom',kind:'pickup',object:mugId,start:3,duration:1},{subject:'mom',kind:'stand',start:6,duration:.8}]}),d={...designs(),cast:['mom']},x=t=>buildStage(s,d,styles[0],t,8,[],900,1600).stands[0].x,seat=standsOf(s,view,8).get('mom').x;
  assert.ok(x(.2)>x(1.5)&&x(1.5)>seat-.01);assert.ok(Math.abs(x(4)-seat)<.05);
  const sitters=seatedIn(view,s);assert.equal(handsAt(s,view,sitters,5).things.get(mugId).by,'mom');const after=handsAt(s,view,sitters,7);assert.equal(after.things.get(mugId).by,null);assert.match(sayProblems(after.problems)[0],/stands up with “Mug 2”, so it stays on the table/);
  assert.match(sayProblems(handsAt({...s,actions:s.actions.map(a=>a.kind==='pickup'?{...a,start:.5}:a)},view,sitters,5).problems)[0],/has to sit at the table/);
});
test('two on one sofa: every arm hangs from its own shoulder, keeps its length and lies as the moment asks',async()=>{
  const sala=JSON.parse(await readFile(new URL('./fixtures/sala-view.json',import.meta.url),'utf8')),v=designs(sala).models[0].views[0],sofa=v.use.seats.find(s=>s.kind==='bench').id,sit2={kid:{seat:sofa,n:0},dad:{seat:sofa,n:1}};
  const s=(more=[])=>stage({actors:[actor('kid',-3,.75),actor('dad',-1)],actions:[sit('kid'),sit('dad'),...more],matchView:{view:v.id,sit:sit2}}),body={...adult,narrow:.05,neck:.34,quarter:true},len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const people=q=>new Map([...standsOf(q,v,8)].map(([id,p])=>[id,sitOf(v,p.place,{body,scale:id==='kid'?.75:1})])),line=(speakerId,start=1)=>[{speakerId,start,duration:4}];
  const arms=(q,cues,t=3,id='dad',x=0)=>{const two=people(q),h=handsAt(q,v,two,t).hands.get(id);return rigPose({actor:{...actor(id,-1),shrug:0},t,x,face:1,feet:[{x:-.2,y:.17},{x:.2,y:.17}],stride:0,gait:0,gesture:{wave:0,point:0,shrug:0,talk:0,nod:0},blink:0,sitting:1,body,seat:poseOf(two.get(id),h,armsOn(q,two,id,t,cues))});};
  const calm=arms(s(),[]),talk=arms(s(),line('dad')),listen=arms(s(),line('kid')),laugh=arms(s([{subject:'dad',kind:'laugh',start:1,duration:4}]),[]),all=[calm,talk,listen,laugh];
  for(const q of [...all,...[1,1.1,1.2,1.3,1.4,5.1,5.3].map(t=>arms(s(),line('dad'),t)),arms(s(),line('kid'),3,'kid')])for(const a of [q.left,q.right]){assert.ok(Math.abs(len(a.shoulder,a.elbow)-.7)<1e-6&&Math.abs(len(a.elbow,a.hand)-.57)<1e-6);assert.ok(a.hand[1]<a.shoulder[1]&&Number.isFinite(a.palm));}
  const bent=q=>Math.acos(((q.shoulder[0]-q.elbow[0])*(q.hand[0]-q.elbow[0])+(q.shoulder[1]-q.elbow[1])*(q.hand[1]-q.elbow[1]))/len(q.shoulder,q.elbow)/len(q.elbow,q.hand))*180/Math.PI;
  assert.ok(talk.right.hand[1]>calm.right.hand[1]+.3&&talk.right.hand[1]<talk.right.shoulder[1]);
  const laughs=arms(s([{subject:'dad',kind:'laugh',start:1,duration:4}]),line('dad'));assert.ok(len(laughs.right.hand,calm.right.hand)<.05,'laughing puts both hands on the thighs');
  // From the thigh to the chest and back, and out for the second line: no jump from one frame to the next, and the elbow never flips.
  const twice=[...line('dad'),{speakerId:'dad',start:6,duration:1.5}];let last=null;
  for(let t=.8;t<8;t+=1/30){const q=arms(s(),twice,t).right;if(last){assert.ok(len(q.hand,last.hand)<.12&&len(q.elbow,last.elbow)<.05,`a jump at ${t.toFixed(2)}`);}assert.ok((q.elbow[0]-q.shoulder[0])*(q.hand[1]-q.shoulder[1])-(q.elbow[1]-q.shoulder[1])*(q.hand[0]-q.shoulder[0])<0,'the elbow points outwards');last=q;}
  // The real people of the style, whoever sits beside whom: elbows bent, hands on the own thighs and apart, and no arm or leg in the place of the other one.
  const real=n=>bookBody(readyLooks.find(l=>l.name===n&&l.sheet==='Storybook characters').look),wrong=[];
  for(const one of ['Father','Mother','Tito','Tita','Storybook grandfather','Little boy'])for(const other of ['Father','Mother','Tito','Storybook grandmother','Little girl'])for(const face of [undefined,'left','right'])for(const cues of [[],line('a'),line('b')]){
    const q=stage({actors:[actor('a',-3),actor('b',-1)],actions:[sit('a'),sit('b')],matchView:{view:v.id,sit:{a:{seat:sofa,n:0,...(face?{face}:{})},b:{seat:sofa,n:1,...(face?{face}:{})}}}}),who={a:one,b:other},say=(id,what)=>wrong.push(`${one} and ${other}, ${face}, ${cues[0]?.speakerId??'nobody'} talks: ${id} ${what}`);
    const two=new Map([...standsOf(q,v,8)].map(([id,p])=>[id,sitOf(v,p.place,{body:real(who[id]),scale:/Little/.test(who[id])?.75:1})])),limbs=new Map([...two].map(([id,o])=>{const r=rigPose({actor:{...actor(id,0),shrug:0},t:3,x:0,face:o.d,feet:[{x:-.2,y:.17},{x:.2,y:.17}],stride:0,gait:0,gesture:{wave:0,point:0,shrug:0,talk:0,nod:0},blink:0,sitting:1,body:o.B,seat:poseOf(o,handsAt(q,v,two,3).hands.get(id),armsOn(q,two,id,3,cues))});return [id,r];}));
    for(const [id,r] of limbs){const o=two.get(id);for(const [i,a] of [[-1,r.left],[1,r.right]]){if(cues[0]?.speakerId===id&&a.hand[1]>o.hip+.5)continue;const g=bent(a),[h,k]=o.thigh(i),at=h[1]+(k[1]-h[1])*Math.max(0,Math.min(1,(a.hand[0]-h[0])/(k[0]-h[0])));if(g<100||g>158)say(id,`elbow ${g.toFixed(0)}`);if(a.hand[1]-at<.05||a.hand[1]-at>.4)say(id,`hand ${(a.hand[1]-at).toFixed(2)} over the thigh`);}if(len(r.left.hand,r.right.hand)<.2)say(id,'hands meet');}
    const [a,b]=[two.get('a'),two.get('b')],most=Math.max(...[limbs.get('a').left,limbs.get('a').right].flatMap(q=>[q.elbow,q.hand]).concat(a.feet).map(q=>a.picture(q)[0])),least=Math.min(...[limbs.get('b').left,limbs.get('b').right].flatMap(q=>[q.elbow,q.hand]).concat(b.feet).map(q=>b.picture(q)[0]));
    if(most>b.place.x-.1*b.U||least<a.place.x+.1*a.U)say('one','reaches into the place of the other');
  }
  assert.deepEqual(wrong,[]);
  // A Hug set for two side by side is an arm behind the other one; it is there only when asked for, and not for somebody on another seat.
  const hug=s([{subject:'dad',kind:'hug',with:'kid',start:1,duration:4}]),two=people(hug);
  assert.deepEqual([.5,3,6].map(t=>armsOn(hug,two,'dad',t,[]).around),[undefined,'left',undefined]);assert.equal(armsOn(s(),two,'dad',3,[]).around,undefined);assert.equal(armsOn(hug,two,'dad',3,[]).over,true);
  assert.deepEqual(buildStage(hug,designs(sala),styles[2],3,8,[],900,1600,false,'problems'),[]);
});
test('what cannot be done is said, not drawn wrong',()=>{
  const said=(...actions)=>{const s=stage({actors:[actor('mom',3),actor('kid',-3,.75)],actions:[sit('mom'),sit('kid'),...actions]}),d=designs();return sayProblems(buildStage(s,{...d,cast:['mom','kid']},styles[0],1,8,[],900,1600,false,'problems'),id=>({mom:'Nena',kid:'Totoy'})[id]).join(' ');};
  assert.equal(said({subject:'mom',kind:'drink',object:mugId,start:1,duration:2}),'');
  assert.match(said({subject:'mom',kind:'hug',with:'kid',start:1,duration:2}),/Nena cannot hug somebody while one of them sits/);
  assert.match(said({subject:'mom',kind:'pickup',object:'thing-gone-mug-1',start:1,duration:1}),/not in this place any more/);
  assert.match(said({subject:'mom',kind:'pickup',object:mugId,start:1,duration:1},{subject:'kid',kind:'pickup',object:mugId,start:3,duration:1}),/Totoy cannot pick up “Mug 2” while somebody else holds it/);
  assert.match(said({subject:'mom',kind:'putdown',object:mugId,start:1,duration:1}),/does not hold/);
  assert.match(said({subject:'mom',kind:'pickup',object:mugId,start:1,duration:1},{subject:'mom',kind:'putdown',object:mugId,spot:[3.6,5],start:3,duration:1}),/no free place|too far/);
});
test('a shot keeps its seats and things, and only uses things of the place while it matches the view',()=>{
  const facts={characterIds:['kid','dad','mom'],seconds:8,title:'One'},take={subject:'mom',kind:'pickup',object:mugId,start:1,duration:1};
  const kept=validateStage(stage({actions:[...stage().actions,take,{subject:'kid',kind:'reach',object:plateId,start:1,duration:1},{subject:'mom',kind:'putdown',object:mugId,spot:[1,2.8],start:3,duration:1}],matchView:{view:'view-1',sit:{mom:{seat:'seat-right',n:0,face:'left',size:1.05}}}}),facts);
  assert.equal(kept.actions.filter(a=>a.object).length,3);assert.deepEqual(kept.actions.at(-1).spot,[1,2.8]);assert.deepEqual(kept.matchView.sit.mom,{seat:'seat-right',n:0,face:'left',size:1.05});
  assert.throws(()=>validateStage(stage({matchView:undefined,actions:[take]}),facts),/matches its reference view/);assert.throws(()=>validateStage(stage({actions:[{...take,kind:'open'}]}),facts),/not possible/);
  assert.equal(viewOf(stage(),designs()).id,'view-1');
});
test('half turned on a sofa, a skirt or a dress reaches from the waist over both knees',async()=>{
  const sala=JSON.parse(await readFile(new URL('./fixtures/sala-view.json',import.meta.url),'utf8')),all=designs(sala),v=all.models[0].views[0],sofa=v.use.seats.find(s=>s.kind==='bench');
  for(const [name,scale] of [['Mother',1],['Tita',1],['Little girl',.75],['Storybook grandmother',1]]){
    const look=firstReady+readyLooks.findIndex(l=>l.name===name&&l.sheet==='Storybook characters'),d={...all,looks:{one:look},cast:['one']},s=stage({actors:[actor('one',0,scale)],actions:[sit('one')],matchView:{view:v.id,sit:{one:{seat:sofa.id,n:0}}}});
    const draw=mode=>buildStage(s,d,'Storybook Cartoon 3D',3,8,[],1080,1920,false,mode),[{legs}]=draw('joints').people,found=[];
    (function walk(n,x,y,k){const X=x+k*(n.x??0),Y=y+k*(n.y??0),q=k*(n.scale??1);if(n.kind==='art'){if(n.z===.011||n.z===.02)found.push([n,X,Y,q]);}else(n.children??[]).forEach(c=>walk(c,X,Y,q));})({children:draw().nodes},0,0,1);
    const box=z=>{const [n,X,Y,k]=found.find(q=>q[0].z===z),xs=[],ys=[];(function deep(i,m){if(Array.isArray(i))return i.forEach(q=>deep(q,m));if(!i||typeof i!=='object')return;const t=i.m?[m[0]*i.m[0]+m[2]*i.m[1],m[1]*i.m[0]+m[3]*i.m[1],m[0]*i.m[2]+m[2]*i.m[3],m[1]*i.m[2]+m[3]*i.m[3],m[0]*i.m[4]+m[2]*i.m[5]+m[4],m[1]*i.m[4]+m[3]*i.m[5]+m[5]]:m;if(i.g&&!i.clip)deep(i.g,t);else if(i.clip&&i.g&&/^M-400/.test(i.clip)){const at=+i.clip.split('L400 ')[2].split(' ')[0];ys.push(Y-k*(t[3]*at+t[5]));}else if(i.d&&typeof i.f==='string'){const u=i.d.match(/-?\d*\.?\d+/g).map(Number);for(let j=0;j<u.length;j+=2){xs.push(X+k*(t[0]*u[j]+t[2]*u[j+1]+t[4]));ys.push(Y-k*(t[1]*u[j]+t[3]*u[j+1]+t[5]));}}})(n.items,[1,0,0,1,0,0]);return {left:Math.min(...xs),right:Math.max(...xs),low:Math.min(...ys),top:Math.max(...ys)};};
    const cloth=box(.011),top=box(.02);assert.ok(cloth.top>top.low,`${name}: the skirt begins under the hem of the shirt`);
    for(const l of legs)assert.ok(l[1][0]>cloth.left&&l[1][0]<cloth.right,`${name}: a knee beside the skirt`);
    assert.ok(Math.max(...legs.map(l=>l[2][0]))<cloth.right,`${name}: a shin beside the skirt`);
  }
});
test('a wave from the sofa: elbow at the shoulder, forearm up, and the arm keeps its length from the thigh and back',async()=>{
  const v=designs(JSON.parse(await readFile(new URL('./fixtures/sala-view.json',import.meta.url),'utf8'))).models[0].views[0],seat=v.use.seats.find(s=>s.kind==='bench').id,far=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  for(const name of ['Father','Mother','Tito','Little boy'])for(const way of [-1,1])for(const cues of [[],[{speakerId:'one',start:0,duration:9}]]){
    const B=bookBody(readyLooks.find(l=>l.name===name&&l.sheet==='Storybook characters').look),q=stage({actors:[actor('one',0)],actions:[sit('one')],matchView:{view:v.id,sit:{one:{seat,n:0}}}}),two=new Map([...standsOf(q,v,8)].map(([id,p])=>[id,sitOf(v,p.place,{body:B,scale:1})])),o=two.get('one');
    const at=(t,wave)=>rigPose({actor:{...actor('one',0),shrug:0},t,x:0,face:o.d,feet:[{x:-.2,y:.17},{x:.2,y:.17}],stride:0,gait:0,gesture:{wave,point:0,shrug:0,talk:0,nod:0},directions:{wave:way},blink:0,sitting:1,body:o.B,seat:poseOf(o,handsAt(q,v,two,t).hands.get('one'),armsOn(q,two,'one',t,cues))})[way<0?'left':'right'];
    let last=null;for(let i=0;i<=90;i++){
      const k=Math.min(1,Math.max(0,1.5-Math.abs(i-45)/30)),a=at(3+i/30,k*k*(3-2*k)),who=`${name} ${way} ${i}`;
      assert.ok(Math.abs(far(a.shoulder,a.elbow)-B.arm[0])<1e-6&&Math.abs(far(a.elbow,a.hand)-B.arm[1])<1e-6,`${who}: the arm changes its length`);
      if(last)assert.ok(far(a.hand,last.hand)<.35&&far(a.elbow,last.elbow)<.15,`${who}: a jump`);last=a;
      if(k===1){const up=a.elbow[1]-a.shoulder[1];assert.ok(up>-.02&&up<.35*B.arm[0]&&way*(a.elbow[0]-a.shoulder[0])>.9*B.arm[0],`${who}: the elbow is beside the shoulder`);assert.ok(a.hand[1]-a.elbow[1]>.8*B.arm[1]&&way*(a.hand[0]-a.elbow[0])>0,`${who}: the forearm goes up`);}
    }
  }
});
test('three on one sofa with others standing: the child in front, two keep their distance, and nobody stands before those who sit',async()=>{
  const base=designs(JSON.parse(await readFile(new URL('./fixtures/sala-view.json',import.meta.url),'utf8'))).models[0].views[0],v={...base,use:{...base.use,seats:base.use.seats.map(s=>s.kind==='bench'?{...s,capacity:3,to:s.to.map((q,i)=>s.from[i]+(q-s.from[i])*.5)}:s)}},sofa=v.use.seats.find(s=>s.kind==='bench'),along=p=>(p.place.x-sofa.from[0])/(sofa.to[0]-sofa.from[0]);
  const three=[actor('dad',-3),actor('kid',-2,.75),actor('mom',-1)],sits=['dad','kid','mom'].map(sit),rest=['e','f','g'].map((id,i)=>actor(id,i+1)),q=extra=>stage({actions:sits,matchView:{view:v.id},...extra});
  const all=standsOf(q({actors:[...three,...rest]}),v,8),on=['dad','kid','mom'].map(id=>all.get(id));assert.deepEqual(all.problems,[]);
  assert.deepEqual(on.map(p=>p.place.n).sort(),[0,1,2]);assert.ok(on.every(p=>p.place.floor>=all.get('kid').place.floor-1e-9),'the child is nearest to us');
  for(const id of ['e','f','g']){const p=all.get(id);assert.ok(!p.seated);for(const s of on)assert.ok(p.y>=s.y||Math.abs(p.x-s.x)>.6*(sizeAt(v,p.y)+sizeAt(v,s.y))/2,`${id} covers somebody`);for(const o of ['e','f','g'])if(o!==id)assert.ok(Math.hypot(p.x-all.get(o).x,p.y-all.get(o).y)>.2);}
  const two=standsOf(q({actors:three.slice(0,2),actions:sits.slice(0,2)}),v,8);assert.deepEqual(['dad','kid'].map(id=>+along(two.get(id)).toFixed(2)).sort(),[.16,.82]);
});
test('with every stool of a table taken a child has the one in front, and from behind the hands are before the own body',()=>{
  const more=designs({...room,items:[...room.items,stool('front',0,1.4,1.2,.3)]}).models[0].views[0],v=approve(more,['behind','front']),seat=v.use.seats.find(s=>s.item==='front');assert.equal(seat.face,'back');
  const actors=[actor('dad',-3),actor('mom',-1),actor('kid',1,.75),actor('lola',3)],all=standsOf(stage({actors,actions:actors.map(a=>sit(a.id))}),v,8);
  assert.deepEqual(all.problems,[]);assert.equal(all.get('kid').place.seat,seat.id);
  const body=bookBody(readyLooks.find(l=>l.name==='Little boy').look),o=sitOf(v,all.get('kid').place,{body,scale:.75});assert.ok(o.table);
  for(const i of [-1,1]){const [x,y]=o.rest(i);assert.ok(x*i>0&&Math.abs(x)<body.neck&&y<o.hip+.6*(body.shoulder-body.hip));}
});
test('a bench of one slanting board looks into the room, a level one at us',()=>{
  const bench=rise=>({id:'bench',name:'Wooden bench',kind:'furniture',on:'floor',base:2,shapes:[{type:'line',color:'#6b3f20',points:[-3.3,2,-3.3,3.9],width:.1},{type:'line',color:'#6b3f20',points:[-3,.9,-3,1.9],width:.2},{type:'line',color:'#6b3f20',points:[-.6,.9+rise,-.6,1.9+rise],width:.2},{type:'polygon',color:'#b87436',points:[-3.2,1.9,-.4,1.9+rise,-.6,2.3+rise,-3.4,2.3]}]}),of=rise=>designs({...room,items:[bench(rise)]}).models[0].views[0].use.seats[0];
  assert.equal(of(.8).face,'right');assert.ok(of(.8).to[1]-of(.8).from[1]>.5);assert.equal(of(0).face,'front');assert.equal(of(0).from[1],of(0).to[1]);
});
const drawnBy=(v,looks)=>({characters:[],models:[{...flat,views:[v]}],movements:[],effects:[],approved:{},looks:Object.fromEntries(Object.entries(looks).map(([id,name])=>[id,firstReady+readyLooks.findIndex(l=>l.name===name&&l.sheet==='Storybook characters')])),cast:Object.keys(looks)});
test('in a jeepney people fill the benches along both sides, get no added chairs, and only whoever is put there drives',()=>{
  const seat=(id,name,kind,face,from,to,capacity)=>({id,name,kind,face,from,to,foot:[(from[0]+to[0])/2,(from[1]+to[1])/2-1],capacity,surface:[from,to,[to[0],to[1]+.1]],sure:1,state:'approved',hand:true});
  const jeep={...view,aspect:1.09,eye:6.4,people:1.4,walls:[],items:view.items.filter(i=>i.on!=='floor'),use:{seats:[seat('left','Bench on the left','bench','right',[-3.2,2.1],[-.8,5],4),seat('right','Bench on the right','bench','left',[.8,5],[3.2,2.1],4),seat('wheel',"Driver's seat",'chair','front',[-3.9,.3],[-3.9,.3],1)],tables:[],things:[]}};
  const ids=['a','b','c','d','e','f'],people=ids.map((id,i)=>({id,child:i===2,from:-3+i*1.2})),on=(taken)=>ids.map(id=>taken.get(id)?.seat),shot=stage({actors:ids.map((id,i)=>actor(id,-3+i*1.2,i===2?.75:1)),actions:ids.map(sit)});
  const all=assign(shot,jeep,people),driven=assign({...shot,matchView:{sit:{a:{seat:'wheel',n:0}}}},jeep,people);
  assert.deepEqual(on(all.taken).sort(),['left','left','left','right','right','right']);assert.deepEqual(all.problems,[]);
  assert.equal(driven.taken.get('a').seat,'wheel');assert.ok(!on(driven.taken).slice(1).includes('wheel'));
  assert.deepEqual(viewOf(shot,{models:[{id:'place-dining',views:[jeep]}]}).items.filter(i=>/^side-chair/.test(i.id)),[]);
});

test('a full sofa gets a chair at its side for the third person and one at the other side for the fourth; the saved room stays as it was',async()=>{
  const sala=designs(JSON.parse(await readFile(new URL('./fixtures/sala-view.json',import.meta.url),'utf8'))).models[0].views[0],d={models:[{...flat,views:[sala]}]},before=JSON.stringify(sala);
  const of=(n,sitters=n)=>{const actors=['dad','mom','lola','lolo'].slice(0,n).map((id,i)=>actor(id,i*2-3)),s=stage({actors,actions:actors.slice(0,sitters).map(a=>sit(a.id)),matchView:{view:sala.id}}),v=viewOf(s,d),all=standsOf(s,v,8);return {v,seats:actors.map(a=>all.get(a.id).place?.seat??null),chairs:v.use.seats.filter(q=>q.added)};},sofa=sala.use.seats.find(s=>s.kind==='bench').id,count=(l,id)=>l.filter(x=>x===id).length;
  assert.equal(of(2).chairs.length,0);assert.equal(of(4,2).chairs.length,0,'nobody needs a chair while only two sit');
  for(const n of [3,4]){const q=of(n);assert.equal(q.chairs.length,n-2);assert.equal(count(q.seats,sofa),2);assert.equal(new Set(q.seats.filter(s=>s!==sofa)).size,n-2);assert.ok(!q.seats.includes(null));}
  const [across]=of(3).chairs;assert.equal(across.face,'left','it looks at the sofa');assert.ok(Math.abs(across.foot[0])<5*sala.aspect);
  assert.equal(JSON.stringify(sala),before);
});
test('whoever sits in front of the table moves aside until everybody can be seen, unless people have to stay where they are',()=>{
  const v=approve(designs({...room,items:[...room.items,stool('front',0,1.4,1.2,.3)]}).models[0].views[0],['behind','front','left','right']),front=v.use.seats.find(s=>s.item==='front').id,behind=v.use.seats.find(s=>s.item==='behind').id,d=drawnBy(v,{dad:'Father',mom:'Mother',lola:'Storybook grandmother'});
  const see=(keep,what)=>buildStage(stage({actors:[actor('dad',-2),actor('mom',0),actor('lola',2)],actions:['dad','mom','lola'].map(sit),matchView:{view:v.id,...(keep?{keep}:{}),sit:{dad:{seat:front,n:0},mom:{seat:behind,n:0}}}}),d,'Storybook Cartoon 3D',2,8,[{speakerId:'mom',start:.5,duration:3}],900,1600,false,what);
  const left=see(true,'problems').filter(p=>p.kind==='hides');assert.ok(left.some(p=>p.id==='dad'&&p.other==='mom'&&p.speaks&&p.kept),JSON.stringify(left));assert.match(sayProblems(left,id=>id)[0],/dad hides mom’s face while they speak/);
  assert.deepEqual(see(false,'problems').filter(p=>p.kind==='hides'),[]);
  const at=keep=>see(keep).stands.find(s=>s.id==='dad');assert.equal(at(false).seat,front,'still on the seat chosen by hand');assert.ok(Math.abs(at(false).x-at(true).x)>.3);
});
