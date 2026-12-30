// Storybook Cartoon 3D: the approved family rig, hung on the skeleton every figure moves with.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,cinematic,drawsPeople,isPainted,storybook,styles} from '../app/shared/stick/build.mjs';
import {actionKinds} from '../app/shared/stick/stage.mjs';
import {peopleOf,storyLook} from '../app/shared/stick/hints.mjs';
import {rigPose} from '../app/shared/stick/rig.mjs';
import {actorPose,stepOf} from '../app/shared/stick/motion.mjs';
import {KIN} from '../app/shared/stick/art/storybook-head.mjs';
import {bookBody} from '../app/shared/stick/art/storybook.mjs';
import {FAMILY} from '../app/shared/stick/bookrig/family.mjs';
import {kindOf,people} from '../app/shared/stick/bookrig/people.mjs';
import {wigParts,wigs} from '../app/shared/stick/bookrig/wigs.mjs';
import {perform} from '../app/shared/stick/acting.mjs';
import {actionPlan,characterActions,WATCH} from '../app/client/character-actions.ts';
import {firstReady,hairsFor,readyLooks} from '../app/shared/stick/ready-looks.mjs';
import {cleanDesigns} from '../app/shared/stick/designs.mjs';
import {compileShots} from '../app/server/sequence/assemble.mjs';
import {cuts} from '../app/shared/stick/art/cuts.mjs';
import {removedStyles,resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {migrateVisualConfig} from '../app/shared/image-generation-v2.ts';
import {excludedByNegative,namesOtherTechnique} from '../app/shared/style-conflicts.ts';
import {artField,namesAnotherStyle} from '../app/server/creative/follow-selection.mjs';

const actors=[{id:'a',x:-1.4,face:1,scale:1,color:'#12998f'},{id:'b',x:1.4,face:-1,scale:1,color:'#f07b24'}];
const stage=(extra={})=>({environment:'room',effect:'none',camera:'static',shot:'medium',actors,actions:[],props:[],objects:[],comic:[],...extra});
const designs={characters:[],models:[],movements:[],effects:[],cast:['a','b']};
const build=(s,t=1,d=designs,style=storybook)=>buildStage(s,d,style,t,8,[],720,1280);
const broken=v=>typeof v==='number'?!Number.isFinite(v):typeof v==='string'?/NaN|undefined|Infinity/.test(v):Array.isArray(v)?v.some(broken):!!v&&typeof v==='object'&&Object.values(v).some(broken);
const cup={model:'cup',x:0,y:0,scale:1,front:true,motion:'none'};
const person=look=>({...designs,people:{a:{...storyLook({name:'A'}),topColor:'#12998f',...look}}});

test('it can be chosen, and its name is not taken for the removed Storybook Cartoon',()=>{
  assert.ok(styles.includes(storybook)&&drawsPeople(storybook)&&isPainted(storybook)&&removedStyles.includes('Storybook Cartoon'));
  assert.equal(migrateVisualConfig({renderingStyle:storybook}).renderingStyle,storybook);
  assert.equal(migrateVisualConfig({renderingStyle:'Storybook Cartoon'}).renderingStyle,cinematic);
  const own=resolveRenderingStyle(storybook);
  assert.equal(artField('Positive prompt',own.positive+' '+storybook,storybook),own.positive+' '+storybook);
  assert.equal(namesAnotherStyle('Drawn as Storybook Cartoon',storybook),true);assert.equal(namesAnotherStyle(storybook,cinematic),true);
  assert.equal(namesOtherTechnique(storybook,storybook),false);assert.deepEqual(excludedByNegative(own.negative,storybook),[]);
});
test('every action and feeling draws with real numbers',()=>{
  for(const kind of actionKinds.filter(k=>!['custom','drive','sail','path','fly'].includes(k)))for(const t of [0,.7,1.9]){
    const action={subject:'a',kind,start:0,duration:3,targetX:0,with:'b',at:'b',distance:1,object:'cup'};
    assert.ok(!broken(build(stage({actions:[action],props:[cup]}),t).nodes),kind+' at '+t);
  }
});
test('every hairstyle, age, piece of clothing and side of a person draws with real numbers',()=>{
  const kinds=[{},{child:true,fem:true,top:'dress',lower:'dress',pattern:'dots'},{old:true,glasses:true,beard:true,moustache:true,mole:true,long:true,top:'coat',slippers:false},{fem:true,top:'blouse',lower:'skirt'},{child:true,lower:'shorts'}];
  for(const cut of ['bald','curly','messy','side','crew','cap','long','bob','ponytail','bun',...Object.keys(cuts)])for(const more of kinds)for(const view of [undefined,'back'])
    assert.ok(!broken(build(stage({actors:[{...actors[0],view}]}),1,person({cut,...more})).nodes),cut+JSON.stringify(more)+view);
});
test('the lower leg keeps its length in a walk and a run',()=>{
  for(const look of [{},{fem:true},{child:true}]){
    const body=bookBody(look),reach=kind=>[0,.4,.8,1.2,1.6,2].map(t=>{
      const actor={...actors[0],seed:1,step:stepOf(storybook)},pose={...actorPose(actor,{duration:4,objects:[],cues:[],props:[],actors:[actor],auto:true,actions:[{subject:'a',kind,start:0,duration:2,targetX:2}]},t,[]),body},q=rigPose(pose);
      return Math.hypot(q.kneeL[0]-q.p1.x,q.kneeL[1]-q.p1.y);
    });
    const all=['walk','run'].flatMap(reach);
    assert.ok(Math.max(...all)-Math.min(...all)<.02,JSON.stringify(look)+all.map(v=>v.toFixed(3)));
  }
});
test('people wear slippers unless the story gives them shoes, and shoes are drawn as shoes',()=>{
  const c=(id,Clothing)=>({name:id,identity:{id,fields:{Clothing}}}),p=peopleOf(storybook,[c('a','grey shirt and dark trousers'),c('b','grey shirt, trousers and black shoes')]);
  assert.equal(p.a.slippers,true);assert.equal(p.b.slippers,false);
  const drawn=slippers=>JSON.stringify(build(stage(),1,person({slippers})).nodes);assert.notEqual(drawn(true),drawn(false));
});
test('the hair sheets give a man, a woman and a boy their styles, each its own from every side, and another style draws its nearest hair',()=>{
  const sheets=Object.groupBy(readyLooks.map((l,n)=>({...l,n:n+firstReady})).filter(l=>l.sheet),l=>l.sheet);
  assert.deepEqual(Object.entries(sheets).map(([k,l])=>[k,l.length]),[['Storybook men',18],['Storybook women',17],['Storybook boys',8],['Storybook characters',13],['Cinematic characters',10]]);
  const used=new Set([...sheets['Storybook characters'],...sheets['Cinematic characters']].map(l=>l.look.book).filter(b=>wigs[b]));delete sheets['Storybook characters'];delete sheets['Cinematic characters'];
  for(const [sheet,list] of Object.entries(sheets)){
    const child=sheet.endsWith('boys'),draw=({n},style,actor={},actions=[])=>JSON.stringify(build(stage({actors:[{...actors[0],...actor}],actions}),1,{...person({child}),looks:{a:n}},style).nodes);
    const walk=targetX=>[{subject:'a',kind:'walk',start:0,duration:3,targetX}];
    for(const seen of [[{}],[{view:'back'}],[{},walk(3)],[{face:-1},walk(-6)]]){const all=list.map(l=>draw(l,storybook,...seen));assert.equal(new Set(all).size,list.length,sheet+JSON.stringify(seen));assert.ok(!/NaN|undefined/.test(all.join('')),sheet);}
    for(const l of list){if(wigs[l.look.book])used.add(l.look.book);assert.ok(['messy','bun','crew','curly'].includes(l.look.cut)||cuts[l.look.cut]||l.look.cut==='bob',l.name);assert.doesNotThrow(()=>draw(l,cinematic));}
  }
  assert.deepEqual([...used].sort(),Object.keys(wigs).sort());
});
test('a hairstyle is one haircut from every side: the same crown, width and length',()=>{
  const points=d=>{const out=[];let p;for(const [,c,v] of d.matchAll(/([MLC])([^MLCZ]*)/g)){const q=v.trim().split(/[ ,]+/).map(Number);if(c!=='C'){out.push(p=q);continue;}
    for(let i=0;i<q.length;i+=6){const [a,b,e,f,g,h]=q.slice(i,i+6);for(let t=.1;t<1.01;t+=.1){const s=1-t;out.push([s*s*s*p[0]+3*s*s*t*a+3*s*t*t*e+t*t*t*g,s*s*s*p[1]+3*s*s*t*b+3*s*t*t*f+t*t*t*h]);}p=[g,h];}}return out;};
  const paths=x=>!x?[]:Array.isArray(x)?x.flatMap(paths):[...(typeof x.d==='string'&&x.f?[x.d]:[]),...paths(x.g)];
  const box=(id,view)=>{const all=wigParts(id,view,5,{hair:'#2a1a12',skin:'#c98a5a'}).flatMap(p=>paths(p.items)).flatMap(points),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);return {top:Math.min(...ys),low:Math.max(...ys),x:[Math.min(...xs),Math.max(...xs)]};};
  // In the units of the hair sheets, where a head is about 520 high; the chin is at 0. The family's own three hairstyles belong to their heads.
  const styles=readyLooks.filter(l=>/^Storybook (men|women|boys)$/.test(l.sheet)).map(l=>l.look.book).filter(id=>wigs[id]),at={};assert.equal(new Set(styles).size,40);
  for(const id of styles){
    const [front,left,back,right]=['front','left','back','right'].map(v=>box(id,v)),all=at[id]={front,left,back,right},apart=k=>Math.max(...Object.values(all).map(b=>b[k]))-Math.min(...Object.values(all).map(b=>b[k]));
    assert.ok(apart('top')<32,id+' has one crown height: '+apart('top'));
    assert.ok(Math.abs(front.x[0]+back.x[1])<48&&Math.abs(front.x[1]+back.x[0])<48,id+' is as wide behind as in front: '+[front.x,back.x]);
    assert.ok(Math.abs(left.x[1]+right.x[0])<14&&Math.abs(left.low-right.low)<4,id+' is as deep and long on the left as on the right');
    if(['highpony','lowpony','braids','straight','shoulderlong','sidebraid','graybraid'].includes(id))assert.ok(apart('low')<32,id+' has one length: '+apart('low'));
    if(['pixiecut','halfup','boycrop','buzz','crew'].includes(id))assert.ok(Math.abs(back.low-right.low)<32,id+' has one nape: '+[back.low,right.low]);
  }
  // Styles that are easily mixed up differ in height from every side: each of a row is clearly lower than the next.
  for(const row of [['buzz','crew','quiff'],['boycrop','bedhead'],['sidepart','swept'],['slickback','swept'],['school','tinyquiff']])row.slice(1).forEach((id,i)=>{for(const v of ['front','left','back','right'])assert.ok(at[row[i]][v].top-at[id][v].top>18,[row[i],id,v,at[row[i]][v].top,at[id][v].top].join(' '));});
  // The buzz cut ends at the forehead, which is 218 before the neck.
  assert.ok(box('buzz','right').x[1]<230);
});
test('the actions of the popup are movements of the shots, drawn from every side and in the middle of the picture',()=>{
  const sides={front:{face:1,toward:true},left:{face:-1,view:'side'},back:{face:1,view:'back',toward:true},right:{face:1,view:'side'}};
  const at=(action,turn,t,style)=>{const plan=actionPlan(action,'a',turn,t);return buildStage(stage({environment:'stage',actors:[{...actors[0],...turn,face:plan.face,x:plan.x}],actions:plan.actions}),designs,style,t,WATCH,undefined,1000,1000);};
  assert.equal(new Set(characterActions.map(a=>a.name)).size,characterActions.length);
  for(const action of characterActions){
    assert.ok(actionKinds.includes(action.kind),action.name);
    for(const turn of Object.values(sides))for(const t of [.9,WATCH-1]){const {nodes,view}=at(action,turn,t,storybook);assert.ok(!broken(nodes),action.name);assert.ok(Math.abs(view.x)<1,action.name+' stays in the middle at '+t+': '+view.x);}
    assert.ok(!broken(at(action,sides.front,.9,cinematic).nodes),action.name);
  }
  // Whoever jumps facing the viewer keeps facing them while bending down.
  const paths=(nodes,out=new Set())=>{JSON.stringify(nodes,(k,v)=>{if(typeof v==='string'&&v.length>80&&v[0]==='M')out.add(v);return v;});return out;},jump=characterActions.find(a=>a.name==='Jump');
  const [stand,crouch,turned]=[[sides.front,.05],[sides.front,.3],[sides.right,.3]].map(([turn,t])=>paths(at(jump,turn,t,storybook).nodes)),same=other=>[...stand].filter(d=>other.has(d)).length/stand.size;
  assert.ok(same(crouch)>same(turned)+.2,same(crouch)+' '+same(turned));
  // From behind the same arm waves as from the front: on the other side of the picture.
  const wave=characterActions.find(a=>a.name==='Wave');assert.deepEqual([sides.front,sides.back].map(turn=>actionPlan(wave,'a',turn).actions[0].direction),[undefined,'left']);
});
test('somebody standing still keeps one posture from every side',()=>{
  const lean=actor=>perform([{actor:{id:'a',seed:1,...actor},face:actor.face??1,gesture:{},stride:0}],{auto:true,lines:[]},.6)[0].acting.head;
  assert.ok(lean({})!==0);assert.equal(lean({view:'back'}),-lean({}));assert.equal(lean({view:'side',face:-1}),-lean({view:'side',face:1}));
});
test('teenagers, grandparents and a little girl have a drawing of their own, chosen by hand or from the story',()=>{
  const c=(id,Age,Gender,more={})=>({name:id,identity:{id,fields:{Age,Gender,...more}}}),p=peopleOf(storybook,[c('a','16','boy or man'),c('b','15','girl'),c('c','70','man'),c('d','68','woman'),c('e','7','girl'),c('f','40','man'),c('g','8','boy'),c('h','17','girl',{Hair:'short curly hair',Clothing:'blue dress'})]);
  assert.deepEqual(Object.values(p).map(kindOf),['teenboy','teengirl','lolo','lola','girl','father','child','teengirl']);
  for(const [id,k] of [['a','teenboy'],['b','teengirl'],['c','lolo'],['d','lola'],['e','girl']]){assert.equal(p[id].book,people[k].hair.id,k);assert.equal(p[id].topColor,people[k].body.top,k);}
  // An uncle and an aunt are who the story calls so; somebody who only has one is not, nor one as young as a cousin.
  const kin=(name,description,Age='')=>kindOf(peopleOf(storybook,[{name,description,identity:{id:'k',fields:{Age,Gender:/Tita|Aunt|Nena/.test(name)?'woman':'man'}}}]).k);
  assert.deepEqual([kin('Tito Ramon',''),kin('Tita Baby','','45'),kin('Aunt Rosa','A kind woman'),kin('Ramon','Ana\u2019s uncle'),kin('Berto','Tito ni Ana')],['tito','tita','tita','tito','tito']);
  assert.deepEqual([kin('Ramon','He visits his aunt'),kin('Nena','A woman of 40','40'),kin('Tita Joy','','24'),kin('Tito Ben','','70'),kin('Tita Mia','','16')],['father','mother','mother','lolo','teengirl']);
  // A child is always as large as its own drawing: never as tall as a grown-up, and never made small twice.
  const tall=scale=>JSON.stringify(build(stage({actors:[{...actors[0],scale}]}),1,person(people.girl.look)).nodes);assert.equal(tall(1),tall(.75));assert.equal(tall(.6),tall(.75));
  const crown=k=>bookBody(people[k].look).head;assert.ok(crown('girl')*.75<crown('lola')*.8);
  // What the story says about hair and clothes stays.
  assert.equal(p.h.book,undefined);assert.equal(p.h.lower,'dress');
  // From the side an eye is about as big as from the front.
  for(const k of Object.values(KIN))assert.ok(k.side.size[0]>k.eye[1]&&k.side.size[0]<k.eye[1]*2,k.who+k.side.size);
  const own=readyLooks.map((l,n)=>[l,n+firstReady]).filter(([l])=>l.sheet==='Storybook characters');
  assert.deepEqual(own.map(([l])=>kindOf(l.look)),['teenboy','teengirl','lolo','lola','girl','tito','tita','child','mother','father','cousinboy','cousingirl','tindera']);
  for(const view of [undefined,'back'])for(const actions of [[],[{subject:'a',kind:'walk',start:0,duration:3,targetX:3}]]){const all=own.map(([,n])=>JSON.stringify(build(stage({actors:[{...actors[0],view}],actions}),1,{...person({}),looks:{a:n}}).nodes));assert.equal(new Set(all).size,13);assert.ok(!/NaN|undefined/.test(all.join('')));}
});
test('cousins and the owner of a store have a drawing of their own, when the story calls the person itself so',()=>{
  const drawn=(name,description,Age,Gender,more={})=>peopleOf(storybook,[{name,description,identity:{id:'k',ownGender:true,fields:{Age,Gender,...more}}}]).k,kin=(...a)=>kindOf(drawn(...a));
  assert.deepEqual([kin('Ben','Ana\u2019s cousin, a boy','10','boy'),kin('Pinsan Joy','','9','girl'),kin('Kiko','Pinsan ni Ana','8','boy'),kin('Nena','Tindera','50','woman'),kin('Nena','A kind woman who owns a sari-sari store','','woman'),kin('Rosa','May-ari ng tindahan','','woman')],['cousinboy','cousingirl','cousinboy','tindera','tindera','tindera']);
  assert.deepEqual([kin('Ana','A girl visiting her cousin','9','girl'),kin('Ana','A girl whose cousin lives far away','9','girl'),kin('Rosa','The store owner\u2019s daughter','','woman'),kin('Mark','His cousin','25','man'),kin('Ana','She buys candy at the store','','woman'),kin('Ana','She talks to the tindera','','woman'),kin('Nena','Tindera','65','woman'),kin('Ben','Store owner','','man')],['girl','girl','mother','father','mother','mother','lola','father']);
  assert.equal(drawn('Joy','Her cousin','11','girl',{Hair:'braided black hair'}).book,people.cousingirl.hair.id);
  // The apron goes with a blouse and a skirt, and is not seen from behind below the waist.
  const items=(more,view)=>JSON.stringify(build(stage({actors:[{...actors[0],view}]}),1,person({...people.tindera.look,...more})).nodes).includes(people.tindera.body.apron);
  assert.equal(items({}),true);assert.equal(items({top:'dress',lower:'dress'}),false);assert.equal(items({lower:'trousers'}),false);
  // Cousins are the same height, taller than the little ones and smaller than any grown-up.
  const tall=k=>bookBody(people[k].look).head;assert.ok(Math.abs(FAMILY.cousinboy.crown-FAMILY.cousingirl.crown)<1);assert.ok(tall('girl')<tall('cousingirl')&&tall('cousingirl')*.75<tall('lola')*.8);
});
test('a character can have another hairstyle and stays the same person, in the shots too',()=>{
  const at=name=>firstReady+readyLooks.findIndex(l=>l.name===name),id=actors[0].id,drawn=(look,hair,view)=>JSON.stringify(buildStage(stage({actors:[{...actors[0],...view}]}),{characters:[],models:[],movements:[],effects:[],looks:{[id]:at(look)},...(hair?{hairs:{[id]:hair}}:{})},storybook,1,4,[],1280,720).nodes);
  readyLooks.forEach((l,i)=>{if(l.sheet!=='Storybook characters')return;const hairs=hairsFor(i+firstReady);
    assert.deepEqual(hairs[0],{name:'Own hair',n:i+firstReady});assert.equal(new Set(hairs.map(h=>h.name)).size,hairs.length);
    // Nobody is offered the thinning hair of the grandfather and the uncle, or hair of the other kind.
    for(const {n} of hairs.slice(1)){const {look,name}=readyLooks[n-firstReady];assert.ok(wigs[look.book]||name.startsWith('Original '),name);assert.equal(look.fem,l.look.fem);assert.ok(!['Storybook grandfather','Tito'].includes(name));}});
  for(const view of [{},{view:'side'},{view:'back'}])assert.equal(new Set([drawn('Tita',0,view),...hairsFor(at('Tita')).slice(1).map(h=>drawn('Tita',h.n,view))]).size,hairsFor(at('Tita')).length);
  // Silver hair keeps its colour and is for grown-ups: first for a grandparent, last for the others.
  const row=name=>hairsFor(at(name)).map(h=>h.name);assert.equal(row('Storybook grandmother')[1],'Silver Low Bun');assert.equal(row('Mother').at(-1),'Soft Silver Bob');assert.ok(!row('Teenage girl').includes('Gray Braid')&&!row('Little boy').includes('White Waves')&&row('Little boy').includes('Curly Top'));
  assert.ok(drawn('Mother',at('Gray Braid')).includes('#9d9492')&&!drawn('Mother',at('Twin Braids')).includes('#9d9492'));
  assert.ok(drawn('Tita',at('Cousin girl')).includes(people.tita.body.top),'her clothes stay');
  // Only the number of a look that exists is kept, and nothing at all for a project without a chosen hairstyle.
  assert.deepEqual(cleanDesigns({hairs:{a:at('Tita'),b:9999,c:'x','bad id':at('Tita')}}).hairs,{a:at('Tita')});assert.ok(!('hairs' in cleanDesigns({}))&&!('hairs' in cleanDesigns({hairs:{}})));
  const draft={characters:[{name:'A',identity:{id:'a',fields:{}}}],scenes:[{production:{id:'sc',shots:[{id:'one',title:'one',seconds:2,fields:{},camera:'static',sequences:[],stage:stage({actors:[{...actors[0],id:'a'}]})}]}}]},made=hairs=>compileShots({...draft,stickDesigns:{characters:[],models:[],movements:[],effects:[],...(hairs?{hairs}:{})}},{sequences:[]},[],{style:storybook})[0].stick.designs;
  assert.deepEqual(made({a:at('Tita'),gone:at('Tita')}).hairs,{a:at('Tita')});assert.ok(!('hairs' in made()));
});
test('the little boy is as tall as the little girl',()=>{
  const tall=(id,look)=>FAMILY[id].crown*bookBody(look).hip/FAMILY[id].hip,boy=tall('child',{child:true,fem:false}),girl=tall('girl',people.girl.look);
  assert.ok(Math.abs(boy-girl)<.02,boy+' '+girl);
});
test('a picture that keeps sizes shows a child smaller than a grown-up',()=>{
  const zoom=(look,sized)=>build(stage({actors:[actors[0]],sized}),1,person(look)).view.zoom,girl=people.girl.look,tito=people.tito.look;
  assert.ok(zoom(girl)>zoom(tito));assert.equal(zoom(girl,true),zoom(tito,true));
});
test('somebody walking has the far arm behind the legs, unless it carries something',()=>{
  // The drawings of a person lie in layers: the legs are at .005.
  const layers=extra=>{const z=[],walk=v=>{if(!v||typeof v!=='object')return;if(v.kind==='art')z.push(v.z);Object.values(v).forEach(walk);};walk(build(stage({actors:[actors[0]],actions:[{subject:'a',kind:'walk',start:0,duration:4,targetX:3}],...extra}),1.3,person(people.tito.look)).nodes);return z;};
  assert.ok(layers().includes(.002));
  assert.ok(!layers({props:[{...cup,holder:'a'}]}).includes(.002));
});

test('a wave seen from the side is one arm: the near one, elbow close to the chest, forearm up in front of the face',()=>{
  const far=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  for(const {name,look} of readyLooks.filter(l=>l.sheet==='Storybook characters'))for(const face of [1,-1]){
    const own=bookBody(look),B={...own,neck:own.narrow,rest:[-.05,-.05]},at=(t,wave)=>{const r=rigPose({actor:{...actors[0],shrug:0},profile:true,t,x:0,face,feet:[{x:0,y:.17},{x:0,y:.17}],stride:0,gait:0,gesture:{wave,point:0,shrug:0,talk:0,nod:0},directions:{},blink:0,sitting:0,body:B});return face>0?[r.left,r.right]:[r.right,r.left];};
    for(let i=0;i<40;i++){
      const [near,off]=at(i/20,1),who=`${name} ${face} ${i}`,ahead=p=>face*p[0];
      assert.ok(Math.abs(near.shoulder[0])<.05,`${who}: the shoulder is on the side of the chest`);
      assert.ok(ahead(near.elbow)>0&&ahead(near.elbow)<=own.arm[0]&&near.elbow[1]<near.shoulder[1],`${who}: the elbow is close to the body`);
      assert.ok(near.hand[1]-near.elbow[1]>.7*own.arm[1]&&ahead(near.hand)>own.nose+.12,`${who}: the hand is up and clear of the face`);
      assert.ok(Math.abs(far(near.elbow,near.hand)-own.arm[1])<1e-9&&off.hand[1]<off.elbow[1],`${who}: the forearm keeps its length and the far arm hangs`);
    }
    assert.ok(Math.abs(far(at(1,0)[0].shoulder,at(1,0)[0].elbow)-own.arm[0])<1e-9,name);
  }
  // In the picture: one raised arm, in front of the body, whichever way the shot says.
  for(const face of [1,-1])for(const direction of ['left','right',undefined]){
    const s=stage({actors:[{...actors[0],view:'side',face}],actions:[{subject:'a',kind:'wave',start:0,duration:3,direction}]}),raised=[],walk=n=>{if(n?.kind==='art'&&n.z>=.079&&n.z<.09)raised.push(n.z);(n?.children??[]).forEach(walk);};
    build(s,1.5,{...person(readyLooks.find(l=>l.name==='Father'&&l.sheet==='Storybook characters').look),cast:['a']}).nodes.forEach(walk);
    assert.deepEqual(raised.map(z=>+z.toFixed(3)),[.085],`${face} ${direction}`);
  }
});
