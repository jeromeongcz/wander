import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStage,cinematic,storybook,styles} from '../app/shared/stick/build.mjs';
import {cinema3d,smooth} from '../app/shared/stick/cinema-look.mjs';
import {flatten} from '../app/shared/stick/paint.mjs';
import {readyLooks,firstReady,hairsFor} from '../app/shared/stick/ready-looks.mjs';
import {kindOf,people} from '../app/shared/stick/bookrig/people.mjs';
import {peopleOf,storyLook} from '../app/shared/stick/hints.mjs';
import {bookBody,storybookLook} from '../app/shared/stick/art/storybook.mjs';
import {renderingStyles} from '../app/shared/rendering-styles.ts';
import {namesAnotherStyle} from '../app/server/creative/follow-selection.mjs';

const pick=readyLooks.findIndex(l=>l.name==='Father'),designs={characters:[],models:[],movements:[],effects:[],approved:{},cast:['a'],looks:{a:firstReady+pick},people:{a:{...storyLook({name:'a'}),...readyLooks[pick].look}}};
const views=[{toward:true},{view:'side',face:1},{view:'back',toward:true},{view:'side',face:-1}],moves=[[],[{kind:'walk',start:0,duration:2,targetX:1}],[{kind:'sit',start:0,duration:.5}],[{kind:'wave',start:0,duration:2}],[{kind:'point',start:0,duration:2}]];
const figure=(style,view,actions)=>flatten(buildStage({environment:'stage',effect:'none',camera:'static',actors:[{id:'a',x:0,y:0,face:1,scale:1,color:'#d5a64e',...view}],actions:actions.map(a=>({subject:'a',...a})),objects:[],props:[],comic:[]},designs,style,1,3,[{speakerId:'a',start:0,duration:3}],640,360,true).figures[0].nodes());

test('the people of Cinematic Cartoon 3D are their own drawings on the storybook rig, whole from every side',()=>{
  for(const view of views)for(const actions of moves){
    const [book,cinema]=[storybook,cinema3d].map(style=>figure(style,view,actions));
    assert.ok(cinema.some(o=>o.f?.finish.id==='a')&&!book.some(o=>o.f),'only the cinematic one is finished');
    assert.ok(!/NaN|undefined/.test(JSON.stringify(cinema)));
    assert.ok(cinema.length>=book.length*.6,'no part is missing');
  }
});
test('each age and gender has a cinematic person of its own, and the storybook people stay who they are',()=>{
  const kinds=[{},{child:true},{teen:true},{old:true}].flatMap(age=>[{...age},{...age,fem:true}]);
  const of=cinema=>kinds.map(k=>kindOf({...k,...(cinema?{cinema}:{})}));
  assert.equal(new Set(of(true)).size,8);
  assert.ok(of(true).every(k=>k.startsWith('cine')&&people[k]));
  assert.ok(of(false).every(k=>!String(k).startsWith('cine')));
});
test('a story gives a teenager the cinematic drawing with its own hair and clothes, and the hair the story asks for',()=>{
  const cast=(Hair)=>peopleOf(cinema3d,[{name:'Carlo',description:'A teenage boy',identity:{id:'b',fields:{Age:'16',Gender:'male',Hair}}},{name:'Mia',description:'A teenage girl',identity:{id:'g',fields:{Age:'15',Gender:'female',Hair}}}]);
  const {b,g}=cast('');
  assert.equal(kindOf(b),'cineteenboy');assert.equal(kindOf(g),'cineteengirl');
  for(const [look,id] of [[b,'cineteenboy'],[g,'cineteengirl']])for(const k of ['cut','book','topColor','lowerColor'])assert.equal(look[k],people[id].look[k],id+' '+k);
  assert.equal(cast('shoulder-length bob').g.book,g.book);assert.equal(cast('short messy hair').b.book,b.book);assert.notEqual(cast('long braids').g.cut,g.cut);
});
test('a story gets a baby in a blanket and a toddler in dungarees by age or by name, and other clothes when it says so',()=>{
  const one=(Age,description,Clothing,style=cinema3d)=>peopleOf(style,[{name:'Eli',description,identity:{id:'a',fields:{Age,Gender:'male',Clothing}}}]).a,kind=(...q)=>kindOf(one(...q));
  for(const [age,words,who] of [['3 months','','cinebaby'],['0','','cinebaby'],['newborn','','cinebaby'],['','A sleeping baby boy','cinebaby'],['14 months','','cinetoddler'],['2','','cinetoddler'],['3 years old','','cinetoddler'],['','A toddler','cinetoddler'],['4','A boy','cineboy'],['8','A boy who carries his baby brother','cineboy'],['35','A father','cineman']])assert.equal(kind(age,words),who,age+words);
  assert.ok(!kind('2','',undefined,storybook).startsWith('cine')&&!one('2','',undefined,storybook).toddler,'the other style keeps its child');
  const plain=one('2',''),red=one('2','','red overalls, brown shoes'),shirt=one('2','','green shirt and blue shorts');
  assert.ok(plain.overalls&&plain.barefoot&&plain.lowerColor===people.cinetoddler.look.lowerColor);
  assert.ok(red.overalls&&!red.barefoot&&red.lowerColor!==plain.lowerColor);assert.ok(!shirt.overalls);
  assert.equal(one('3 months','','a yellow blanket and a white knitted cap').cut,people.cinebaby.look.cut,'no cap with a peak');
  assert.notEqual(one('3 months','','wrapped in a yellow blanket').topColor,one('3 months','').topColor);
});
test('a baby is a head and a bundle from every side, smaller than a toddler, who is smaller than a boy, and a close-up shows the face',()=>{
  const of=name=>readyLooks.find(l=>l.name===name).look,draw=(look,stage={})=>buildStage({environment:'stage',effect:'none',camera:'static',shot:stage.shot,focus:'a',actors:[{id:'a',x:0,y:0,face:1,scale:1,color:'#d5a64e',...stage.actor}],actions:stage.actions??[],objects:[],props:[],comic:[]},{...designs,people:{a:look},looks:{}},cinema3d,1,3,[],640,360,stage.checking===true,stage.checking===true?undefined:stage.checking);
  const [baby,toddler,boy]=['Cinematic baby','Cinematic toddler','Cinematic boy'].map(name=>({...storyLook({name:'a'}),...of(name)}));
  for(const view of views)for(const actions of moves){const nodes=flatten(draw(baby,{actor:view,actions:actions.map(a=>({subject:'a',...a})),checking:true}).figures[0].nodes());assert.ok(nodes.length&&!/NaN|undefined/.test(JSON.stringify(nodes)));assert.ok(!nodes.some(o=>o.n.part==='arms'),'it has no arms');}
  const size=look=>draw(look,{checking:'bodies'}).get('a').scale;assert.ok(size(baby)<size(toddler)&&size(toddler)<size(boy));
  for(const look of [baby,toddler]){const {view}=draw(look,{shot:'close'}),eyes=bookBody(look).head*size(look);assert.ok(Math.abs(view.y-eyes)*view.zoom/360<.15,'the eyes are near the middle: '+(view.y-eyes)*view.zoom/360);}
});
test('its smooth cloth loses the weave and no shape',()=>{
  const weave={d:'M0 0',f:{p:'fiber'}},shape={d:'M0 0 L1 1',f:'#ffffff'};
  assert.deepEqual(smooth([weave,shape,{clip:'M0 0',g:[weave,shape]}]),[null,shape,{clip:'M0 0',g:[null,shape]}]);
});
test('a project can choose it, new ones still start in Cinematic Cartoon, and the two names are not mixed up',()=>{
  assert.ok(styles.includes(cinema3d));assert.deepEqual([...renderingStyles],styles);assert.equal(renderingStyles[0],cinematic);
  for(const [words,selected,other] of [[cinema3d,cinematic,true],[cinematic,cinema3d,true],[cinema3d,cinema3d,false],[cinematic,cinematic,false]])assert.equal(namesAnotherStyle('Drawn as '+words,selected),other,words+' in '+selected);
});
test('its ten people are chosen by hand with hairstyles of their own kind, and become storybook people in the other style',()=>{
  const at=sheet=>readyLooks.flatMap((l,i)=>l.sheet===sheet?[i+firstReady]:[]),own=at('Cinematic characters');
  assert.equal(own.length,10);assert.equal(own.at(-1),readyLooks.length-1+firstReady,'they are the last, so saved numbers keep their look');
  const books=n=>hairsFor(n).map(h=>readyLooks[h.n-firstReady].look.book??'');
  for(const n of own){assert.ok(hairsFor(n).length>8);assert.ok(books(n).slice(1).some(b=>b.startsWith('cine'))||readyLooks[n-firstReady].look.old);}
  for(const n of at('Storybook characters'))assert.ok(!books(n).some(b=>b.startsWith('cine')));
  for(const n of own){const look=storybookLook(readyLooks[n-firstReady].look);assert.ok(!kindOf(look).startsWith('cine')&&!look.book);}
  for(const n of own)for(const style of styles)assert.ok(buildStage({environment:'stage',effect:'none',camera:'static',actors:[{id:'a',x:0,y:0,face:1,scale:1,color:'#d5a64e'}],actions:[],objects:[],props:[],comic:[]},{...designs,looks:{a:n}},style,1,3,[],640,360).nodes.length,style);
});
