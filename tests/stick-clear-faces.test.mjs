// Nobody and nothing stays in front of a face: people stand where the floor has room, move out of each other's way, and large, held or worn things leave faces free.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,cinema3d} from '../app/shared/stick/build.mjs';
import {cleanDesigns} from '../app/shared/stick/designs.mjs';
import {setDown} from '../app/shared/stick/placement.mjs';
import {withoutGlow} from '../app/shared/stick/compose.mjs';
import {naturalMoves} from '../app/shared/stick/natural.mjs';
import {designProblems} from '../app/shared/stick/design-check.mjs';
import {storyLook} from '../app/shared/stick/hints.mjs';
import {floorAt,sizeAt,standsOf,viewOf} from '../app/shared/stick/views.mjs';
import {inSisterRoom,sisterRoom} from '../app/server/sequence/sister-room.mjs';

const rect=(color,points)=>({type:'rect',color,points,width:.02,glow:false}),actor=(id,x,o={})=>({id,x,face:1,scale:1,color:'#c0392b',...o});
const wide=[[-3,-1],[3,-1],[3,3.4],[-3,3.4]],view=(o={})=>({id:'v',name:'Yard',aspect:.5628,eye:5.1,people:1.2,middle:0,walls:[],floor:wide,items:[{id:'sky',name:'Sky',kind:'decor',on:'back',shapes:[rect('#9cc4dd',[-3,3.4,3,10])]}],spots:[],...o});
const drawn=(v,models=[],people={})=>({...cleanDesigns({models:[{id:'p',name:'Yard',category:'object',shapes:[rect('#9cc4dd',[-20,0,20,18])],parts:[],seats:[],views:[v]},...models]}),cast:Object.keys(people),people});
const stage=(actors,o={})=>({environment:'village',place:'p',effect:'none',camera:'static',shot:'wide',time:'day',actors,actions:[],props:[],objects:[],comic:[],matchView:{view:'v',follow:true},...o});
const see=(s,d,what,t=2)=>buildStage(s,d,cinema3d,t,4,[],360,640,false,what),hidden=(s,d)=>see(s,d,'problems').filter(p=>p.kind==='hides');

test('where the floor is narrow, people stand nearer to us, where it has room for all of them',()=>{
  const v=view({floor:[[-2.7,-2.4],[4.2,-2.4],[2,.1],[-1.4,.5],[-2.2,2.2],[-2.1,2.8],[-2.7,2.8]],spots:[{id:'left',name:'Left',x:-2.5,y:1.4},{id:'door',name:'Door',x:-2.5,y:2.6}]}),d=drawn(v);
  for(const n of [2,3]){
    const s=stage(['a','b','c'].slice(0,n).map((id,i)=>actor(id,i*2.6-2.6))),saved=viewOf(s,d),all=[...standsOf(s,saved,4).values()];
    for(const p of all){const f=floorAt(saved,p.y);assert.ok(p.x>=f.lo&&p.x<=f.hi,JSON.stringify([n,p,f]));}
    all.sort((a,b)=>a.x-b.x).slice(1).forEach((p,i)=>assert.ok(p.x-all[i].x>=.7*sizeAt(saved,Math.min(p.y,all[i].y)),`${n} people: ${all[i].x} and ${p.x}`));
    assert.deepEqual(hidden(s,d),[]);
  }
  // A floor over the whole picture leaves everybody where they always were.
  const s=stage([actor('a',-2),actor('b',2)]),whole=viewOf(s,drawn(view()));assert.deepEqual([...standsOf(s,whole,4).values()].map(p=>p.y),[1.2,1.2]);
});
test('places the plan chose, one behind the other, are moved apart; places chosen by hand are not',()=>{
  const spots=[{id:'near',name:'Near',x:.2,y:1},{id:'far',name:'Far',x:.3,y:1.9}],d=drawn(view({spots})),at=(x,y)=>({matchView:{view:'v',at:{a:{x:.2,y:1},b:{x,y}}}});
  const planned=stage([actor('a',-1),actor('b',1)],at(.3,1.9));assert.deepEqual(hidden(planned,d),[]);
  const {stands}=see(planned,d,undefined);assert.ok(Math.abs(stands[0].x-stands[1].x)>.5,JSON.stringify(stands));
  const byHand=stage([actor('a',-1),actor('b',1)],{matchView:{view:'v',at:{a:{x:.21,y:1.02},b:{x:.31,y:1.91}}}});assert.equal(hidden(byHand,d).length,1);
  // Also while one of them walks up.
  assert.deepEqual(hidden({...planned,actions:[{subject:'b',kind:'walk',start:0,duration:1,targetX:1.4}]},d),[]);
});
test('a child stands in front of the grown-up who gives them something or holds their hand, unless they were placed by hand',()=>{
  const spots=[{id:'l',name:'Left',x:-.4,y:1.7},{id:'r',name:'Right',x:.6,y:1.6}],d=drawn(view({spots})),people=[actor('boy',-1,{scale:.75}),actor('nena',1)];
  const at=(boy,kind,o={})=>stage(people,{actions:[{subject:'nena',kind,with:'boy',start:.4,duration:2}],matchView:{view:'v',at:{boy,nena:{x:.6,y:1.6}}},...o}),y=s=>{const q=standsOf(s,viewOf(s,d),4);return [q.get('boy').y,q.get('nena').y];};
  for(const kind of ['give','holdhands']){const [boy,nena]=y(at({x:-.4,y:1.7},kind));assert.ok(boy<nena,`${kind}: ${boy} ${nena}`);assert.equal(nena,1.6);}
  const line=y(at(undefined,'give',{matchView:{view:'v',follow:true}}));assert.ok(line[0]<line[1],line.join());
  assert.deepEqual(y(at({x:-.4,y:1.72},'give')),[1.72,1.6]);
  assert.deepEqual(y(at({x:-.4,y:1.7},'look')),[1.7,1.6]);
  const grown=at({x:-.4,y:1.7},'give');grown.actors=[actor('boy',-1),actor('nena',1)];assert.deepEqual(y(grown),[1.7,1.6]);
});
test('somebody behind a gate or a tree of the place steps aside until their face is seen',()=>{
  const gate={id:'gate',name:'Gate',kind:'furniture',on:'floor',base:1,shapes:[rect('#1f6a5a',[-1.2,.8,-.5,6])]},v=view({spots:[{id:'one',name:'Inside',x:-.8,y:1.8}]});
  const at=items=>see(stage([actor('a',0),actor('b',3)],{matchView:{view:'v',at:{a:{x:-.8,y:1.8}}}}),drawn({...v,items:[...v.items,...items]}),undefined).stands.find(p=>p.id==='a').x;
  assert.ok(Math.abs(at([])+.8)<.01);const x=at([gate]);assert.ok(x<-1.2||x>-.5,'at '+x);
});
test('a ladder is about as high as a roof, and stands behind whoever works at it',()=>{
  const ladder={id:'ladder',name:'Hagdang Kawayan',category:'object',size:'big',shapes:[rect('#c99a3b',[-1.8,0,1.8,14])],parts:[],seats:[]},{props:[p]}=setDown([{model:'ladder',x:0,y:0,scale:1.3}],[ladder],'village');
  assert.ok(14*p.scale<=7.01&&14*p.scale>5,'height '+14*p.scale);assert.deepEqual(designProblems(ladder).filter(q=>/larger/.test(q)),[]);
  // Drawn from back to front; the layer that changes with its colour is the ladder.
  for(const actions of [[{subject:'a',kind:'reach',object:'ladder',start:.2,duration:3}],[]]){
    const s=stage([actor('a',0)],{props:[{model:'ladder',x:0,y:0,scale:1.3,front:false}],actions}),of=color=>see(s,drawn(view(),[{...ladder,shapes:[rect(color,ladder.shapes[0].points)]}])).nodes,[one,two]=['#c99a3b','#3b6ac9'].map(of);
    const at=one.findIndex((n,i)=>JSON.stringify(n)!==JSON.stringify(two[i])),person=one.findIndex(n=>n.alive);assert.ok(at>=0&&person>=0&&at<person,JSON.stringify([at,person]));
  }
});
test('a blanket held up with both hands stays below the face, also in the arms of a child',()=>{
  const blanket={id:'kumot',name:'Kumot',category:'object',size:'arms',shapes:[rect('#2f6fb8',[-2.2,0,2.2,4.2])],parts:[],seats:[]},people={a:storyLook({name:'Lia'},0)};
  for(const scale of [1,.7]){
    const s=stage([actor('a',0,{scale})],{matchView:undefined,place:undefined,props:[{model:'kumot',x:0,y:0,scale:1,front:true,holder:'a'}]}),d=drawn(view(),[blanket],people);
    const fig=buildStage(s,d,cinema3d,2,4,[],360,640,true),[g]=fig.things[0].nodes(),[face]=see(s,d,'faces').faces,top=g.y+4.2*(g.sy??g.scale);
    assert.ok(top<face.y-.3*face.size,`scale ${scale}: the blanket reaches ${top}, the face is at ${face.y}`);assert.ok(g.y>-.05,'and it is not in the ground');
  }
});
test('nobody wears a hat in bed',()=>{
  const look=cut=>({a:{...storyLook({name:'Mang Dado'},0),fem:false,cut}}),bed=actions=>stage([actor('a',0)],{environment:'room',place:undefined,matchView:undefined,actions}),lie=[{subject:'a',kind:'lie',start:0,duration:1}];
  const draw=(cut,actions)=>JSON.stringify(see(bed(actions),drawn(view(),[],look(cut)),undefined).nodes);
  for(const cut of ['cap','strawhat','beanie']){assert.equal(draw(cut,lie),draw('crew',lie),cut);assert.notEqual(draw(cut,[]),draw('crew',[]),cut);}
});
test('two people who each hug the other both step closer, as for one hug',()=>{
  const hug=(subject,other)=>({subject,kind:'hug',with:other,start:1.5,duration:3}),steps=actions=>naturalMoves({actors:[actor('a',-2),actor('b',2)],actions},{},6).filter(a=>a.kind==='step');
  const one=steps([hug('a','b')]),both=steps([hug('a','b'),hug('b','a')]);assert.ok(one.some(s=>s.subject==='a')&&one.some(s=>s.subject==='b'));assert.deepEqual(both,one);
});
test('whoever falls to the ground outside lies in front of the others and above the captions; in a room nothing changes',()=>{
  const v=view({floor:[[-1.9,.2],[1.9,.2],[1,2.4],[-1,2.4]],spots:[{id:'gate',name:'Gate',x:0,y:2}]}),people=[actor('a',-3),actor('b',0),actor('c',3)],at=environment=>{const s=stage(people,{environment,actions:[{subject:'b',kind:'lie',start:0,duration:1}]});return standsOf(s,viewOf(s,drawn(v)),4);};
  const out=at('school');assert.ok(out.get('b').y<out.get('a').y&&out.get('b').y<out.get('c').y&&out.get('b').y>.5,JSON.stringify([...out]));
  const s=stage(people,{environment:'room'});assert.deepEqual([...at('room')].map(([id,p])=>[id,p.y]),[...standsOf(s,viewOf(s,drawn(v)),4)].map(([id,p])=>[id,p.y]));
});
test('a pool of light over a face hides nobody; a solid thing does',()=>{
  const glow={kind:'art',z:1,items:[{e:[0,0,2,2],f:{q:[0,0,2],c:[[0,'#fff',.5],[1,'#fff',0]]}}]},wall={kind:'art',z:1,items:[{e:[0,0,2,2],f:'#333'}]};
  assert.deepEqual(withoutGlow([{kind:'group',x:0,y:0,rot:0,scale:1,children:[glow,wall]}]),[{kind:'group',x:0,y:0,rot:0,scale:1,children:[wall]}]);
});
test('the baby of Cinematic Cartoon 3D is carried whatever size the plan gave it, also by somebody who sits down',()=>{
  const s=stage([actor('a',1.2),actor('b',.6)],{actions:[{subject:'a',kind:'sit',start:1,duration:1}],focus:'b'}),d=drawn(view(),[],{a:storyLook({name:'Mang Dado'},0),b:{...storyLook({name:'Eli'},1),child:true,baby:true}});
  assert.deepEqual(buildStage(s,d,cinema3d,2,4,[],360,640,false,'faces').faces.map(f=>f.id),['a']);
});
test('a baby beside a grown-up is carried in both arms; a child, and whoever speaks or walks, is not',()=>{
  const s=(o={},baby={})=>stage([actor('a',1.2),actor('b',.6,{scale:.4,...baby})],{actions:[{subject:'b',kind:'blink',start:1,duration:1}],focus:'b',...o}),d=drawn(view(),[],{a:storyLook({name:'Mang Dado'},0),b:{...storyLook({name:'Eli'},1),child:true}}),who=(q,cues=[])=>buildStage(q,d,cinema3d,2,4,cues,360,640,false,'faces').faces.map(f=>f.id);
  assert.deepEqual(who(s()),['a']);
  assert.deepEqual(who(s({},{scale:.75})),['a','b']);assert.deepEqual(who(s({},{x:-2})),['a','b']);
  assert.deepEqual(who(s({actions:[{subject:'b',kind:'walk',start:1,duration:1,targetX:1.2}]})),['a','b']);assert.deepEqual(who(s({actions:[{subject:'a',kind:'wave',start:0,duration:1}]})),['a','b']);
  assert.deepEqual(who(s(),[{speakerId:'b',start:1,duration:1}]),['a','b']);
  assert.deepEqual(hidden(s(),d),[]);assert.doesNotThrow(()=>see(s(),d));
});
test('in a saved building the bed is in its own room: nobody is tiny on a bed seen from its foot end, or turns round in it to look at somebody',()=>{
  const wall={side:'back',x1:-3,x2:3,top:[8,8],foot:[4.3,4.3],color:'#c9bfa8',trim:'#e8e2d6',finish:'plaster'},bed={id:'bed',name:'Examination bed',kind:'furniture',on:'floor',base:3.2,shapes:[rect('#ffffff',[-1,3.2,1,4.8])],lie:{head:[.3,5.5],feet:[-.2,4.9],top:[[-1,4.8],[.6,4.8],[.8,5.6],[-.2,5.6]],cover:'#5f86b3'}};
  const people={a:storyLook({name:'Elena'},0),b:storyLook({name:'Mang Dado'},1)},actions=[{subject:'a',kind:'lie',start:0,duration:1},{subject:'a',kind:'look',at:'b',start:1.5,duration:2}],shot=stage([actor('a',-1.6),actor('b',1.6)],{environment:'room',actions});
  const outside=drawn(view(),[],people),room=drawn(view({id:'r',eye:6,walls:[wall],items:[bed]})).models[0],picks={p:{saved:'Clinic: Street front'}},stick={stage:shot,designs:outside};
  const inside=inSisterRoom(stick,picks,name=>name==='Clinic: Street front'?room:null);
  assert.equal(inside.stage.matchView.view,'r');assert.equal(inside.designs.models[0].id,'p');
  const face=t=>see(inside.stage,inside.designs,'faces',t).faces.find(f=>f.id==='a'),early=face(1.4),late=face(3.4);
  assert.ok(early.size>.15&&Math.hypot(early.x-late.x,early.y-late.y)<.2,JSON.stringify([early,late]));
  assert.equal(inSisterRoom({...stick,stage:{...shot,actions:[]}},picks,()=>room).designs,outside);assert.equal(inSisterRoom(stick,{p:{saved:'Clinic: Street front',change:true}},()=>room),stick);assert.equal(inSisterRoom(stick,picks,()=>null),stick);
});
test('the room with a bed is found among the saved rooms of the same building only',()=>{
  const rows=[['1','Clinic: Street front',false],['2','Clinic: Waiting area',false],['3','Hospital: Ward',true],['4','Clinic: Check-up room',true]].map(([id,name,lie])=>({id,kind:'location',name,data:JSON.stringify({name,views:[{walls:lie?[1]:[],items:[lie?{lie:{}}:{}]}]})}));
  const store={get:(q,id)=>q.includes('sqlite_master')?{1:1}:rows.find(r=>r.id===id),all:()=>rows.map(({data,...r})=>r)};
  assert.equal(sisterRoom(store,'Clinic: Street front').name,'Clinic: Check-up room');assert.equal(sisterRoom(store,'Village street'),null);assert.equal(sisterRoom({...store,get:()=>undefined},'Clinic: Street front'),null);
});
