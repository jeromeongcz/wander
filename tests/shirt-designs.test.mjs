// "Change the T-shirt design": what the AI draws on somebody's clothes has to show on the figure.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage,storybook,storytime} from '../app/shared/stick/build.mjs';
import {flatten} from '../app/shared/stick/paint.mjs';
import {cleanDesigns,designKey} from '../app/shared/stick/designs.mjs';
import {compileStickDesigns,stickDesignPrompt} from '../app/server/creative/stick-design.mjs';
import {storyPeople,wornIn} from '../app/shared/stick/hints.mjs';
import {stickProject} from './helpers/stick-project.mjs';

const nico={name:'Nico',description:'Ang kuya nina Mila at Ben.',identity:{id:'nico',fields:{Age:'early 20s',Hair:'Maikling itim na buhok.',Clothing:'Pulang delivery jacket na may puting guhit sa manggas, madilim na pantalon.'}}};
const rect=(color,...points)=>({type:'rect',color,points,width:.02,glow:false}),base={id:'nico',type:'human',description:'Nico, a young man in a red T-shirt with a yellow star, dark trousers and black shoes.',skin:'#a96b42',footColor:'#222222',browColor:'#111111',head:[rect('#a96b42',-1,-1,1,1)],hairBack:[],hairFront:[],
  torso:[rect('#c52e32',-.5,0,.5,.8)]};
const star={type:'polygon',color:'#ffd21f',points:[-.1,.3,.1,.3,0,.55],width:.02,glow:false},word={type:'text',color:'#ffffff',points:[-.3,.1,.3,.25],width:.02,glow:false,text:'SANTA'};
const draw=(design,style=storytime,extra={})=>JSON.stringify(flatten(buildStage({environment:'room',effect:'none',camera:'static',shot:'medium',actors:[{id:'nico',x:0,face:1,scale:1,color:'#888888',...extra}],actions:[],props:[],objects:[],comic:[]},{characters:design?[design]:[],models:[],movements:[],effects:[],cast:['nico'],people:storyPeople([nico])},style,1,4,[],720,1280).nodes));

test('a design of a T-shirt turns the described jacket into a T-shirt',()=>{
  assert.deepEqual([wornIn(base.description,false).top,wornIn(base.description,false).lower],['tee','trousers']);
  assert.deepEqual(wornIn('A tall man with a friendly face.',false),{},'without clothes in the words nothing changes');
  const now={...base,print:true},jacket=draw({...now,description:'Nico, a young man in a red jacket.'});assert.notEqual(draw(now),jacket);
});
test('what is drawn on the shirt shows, in both cartoon styles, but not on the back',()=>{
  for(const style of [storytime,storybook]){
    const plain=draw({...base,print:true},style),printed=draw({...base,print:true,torso:[...base.torso,star,word]},style);
    assert.ok(!plain.includes('#ffd21f'));assert.ok(/#ffd21f/i.test(printed),style+' shows the star');assert.ok(printed.includes('SANTA'),style+' shows the letters');assert.ok(!/NaN|undefined/.test(printed));
    assert.ok(!/#ffd21f/i.test(draw({...base,print:true,torso:[...base.torso,star]},style,{view:'back'})));
    // Shorts, a neck or a sleeve drawn as part of the body are not a print.
    const rest=draw({...base,print:true,torso:[...base.torso,rect('#12ab34',-.4,-.4,.4,0),rect(base.skin,-.1,.7,.1,1),rect('#12ab34',.55,.4,.8,.5)]},style);assert.ok(!/#12ab34/i.test(rest),style);
  }
});
test('a design made before keeps the look its approval was given for',()=>{
  const old={...base,torso:[...base.torso,star]};assert.ok(!/#ffd21f/i.test(draw(old)));
  assert.equal(draw(old),draw({...old,description:'Nico.'}),'its words do not change the clothes either');
  assert.equal('print' in cleanDesigns({characters:[old]}).characters[0],false);assert.equal(cleanDesigns({characters:[{...old,print:true}]}).characters[0].print,true);
  assert.equal(designKey(cleanDesigns({characters:[old]}).characters[0]),designKey(cleanDesigns(cleanDesigns({characters:[old]})).characters[0]));
});
test('the AI is told that prints show, and its new design is marked for it',()=>{
  const draft={title:'t',logline:'',scenes:[],characters:[nico],environments:[],props:[],stickDesigns:{characters:[base],models:[],movements:[],effects:[],approved:{}}};
  const prompt=stickDesignPrompt(draft,{ids:['nico'],instruction:'change tshirt design',fresh:true,style:storytime});
  assert.match(prompt,/printed on the top/);assert.match(prompt,/visibly different/);
  const out=compileStickDesigns({characters:[{...base,torso:[...base.torso,star]}],models:[],effects:[]},draft,['nico'],[],{instruction:'change tshirt design',fresh:true,style:storytime}).stickDesigns;
  assert.equal(out.characters[0].print,true);assert.deepEqual(out.requests,{nico:['change tshirt design']});
});
test('what a person asked for is kept with the design it was asked for',async t=>{
  const f=await stickProject(t),before=await f.doc();await f.ok(`/projects/${f.id}/creative/unlock`,{version:before.version});
  const job=await f.ok(`/projects/${f.id}/creative/generate`,{version:(await f.doc()).version,stage:'stick-design',designIds:[f.who],instruction:'a red shirt',fresh:true},202);
  for(let i=0;i<200;i++){const j=(await f.ok('/state')).jobs.find(x=>x.id===job.id);if(j&&j.state!=='running'){assert.equal(j.state,'completed',JSON.stringify(j).slice(0,300));break;}await new Promise(r=>setTimeout(r,50));}
  assert.deepEqual((await f.doc()).draft.stickDesigns.requests,{[f.who]:['a red shirt']});
});
test('only words that name a garment dress a person, and what they rule out is not worn',()=>{
  const worn=(text,fem=false)=>{const {top,lower,long}=wornIn(text,fem);return [top,lower,long];};
  assert.deepEqual(worn('A young man dressed in a red T-shirt and blue jeans.'),['tee','trousers',false]);
  assert.deepEqual(worn('A man in a white dress shirt and black trousers.'),['tee','trousers',false]);
  assert.deepEqual(worn('A woman in a yellow sundress.',true),['dress','dress',false]);
  for(const text of ['A girl with black hair tied on top of her head','A woman with a top knot','A stern investor with gray hair','A clerk at the address desk'])assert.deepEqual(wornIn(text,true),{},text);
  for(const text of ['A man in a red T-shirt instead of a jacket, dark trousers.','A man in a red T-shirt, no jacket, dark trousers.','A man without a jacket and in a red T-shirt, dark trousers.'])assert.deepEqual(worn(text),['tee','trousers',false],text);
});
test('a design that names no colour for the trousers leaves the colour of the story',()=>{
  assert.equal('lowerColor' in wornIn('A man in a red shirt and trousers.',false),false);
  assert.equal(wornIn('A man in a red shirt and brown trousers.',false).lowerColor,'#80552f');
});
test('a T-shirt on somebody the story puts in a dress is not drawn as a dress',()=>{
  const ana={name:'Ana',description:'A woman.',identity:{id:'nico',fields:{Age:'30',Hair:'Long black hair',Clothing:'Yellow dress'}}};
  const drawn=description=>JSON.stringify(flatten(buildStage({environment:'room',effect:'none',camera:'static',shot:'medium',actors:[{id:'nico',x:0,face:1,scale:1,color:'#888888'}],actions:[],props:[],objects:[],comic:[]},{characters:[{...base,print:true,description}],models:[],movements:[],effects:[],cast:['nico'],people:storyPeople([ana])},storybook,1,4,[],720,1280).nodes));
  assert.ok(!drawn('Ana in a red dress.').includes('#2b4170'));assert.ok(drawn('Ana in a red T-shirt with a star.').includes('#2b4170'),'a skirt of its own colour');
});
test('a print on a jacket is not hidden behind an open front',()=>{
  const coat={...base,print:true,description:'Nico in a red hoodie and dark trousers.'};
  for(const [style,front] of [[storybook,'#f2efe8'],[storytime,'#f4efe4']]){
    assert.ok(draw(coat,style).includes(front),style);
    const printed=draw({...coat,torso:[...base.torso,star]},style);assert.ok(/#ffd21f/i.test(printed));assert.ok(!printed.includes(front),style);
  }
});
test('a round print stays round, while stripes still fill the shirt',()=>{
  const round={type:'ellipse',color:'#00ff00',points:[0,.45,.15,.15],width:.02,glow:false},stripe=rect('#00ffff',-.1,0,.1,.8),design={...base,print:true,torso:[...base.torso,round,stripe]};
  const bookish=JSON.parse(draw(design,storybook)),oval=bookish.find(x=>x.n.color==='#00ff00').n,band=bookish.find(x=>x.n.color==='#00ffff').n.points.map(p=>p[1]);
  assert.ok(Math.abs(oval.rx-oval.ry)<.002,oval.rx+' by '+oval.ry);assert.ok(Math.max(...band)-Math.min(...band)>1);
  const [,rx,ry]=/"e":\[[^,]+,[^,]+,([^,]+),([^\]]+)\],"f":"#00ff00"/.exec(draw(design));assert.ok(Math.abs(rx-ry)<.002,rx+' by '+ry);
  const ys=/"d":"M([^"]+) Z","f":"#00ffff"/.exec(draw(design))[1].split(' L').map(p=>Number(p.split(' ')[1]));assert.ok(Math.max(...ys)-Math.min(...ys)>1.3);
});
test('only a design made for a cartoon style is marked, and an older one not when its clothes stay',()=>{
  const belt=rect('#222222',-.5,.05,.5,.15),old={...base,torso:[...base.torso,belt]},draft={title:'t',logline:'',scenes:[],characters:[nico],environments:[],props:[],stickDesigns:{characters:[old],models:[],movements:[],effects:[],approved:{}}};
  const made=(design,options)=>'print' in compileStickDesigns({characters:[design],models:[],effects:[]},draft,['nico'],[],options).stickDesigns.characters[0];
  assert.equal(made(old,{fresh:true,style:'Bold Line Stickman'}),false);assert.equal(made(base,{style:storybook}),true);
  assert.equal(made({...old,skin:'#b47a4e'},{instruction:'lighter skin',style:storytime}),false,'nothing about the clothes changed');
  assert.equal(made({...old,torso:[...base.torso,star]},{instruction:'a star on the shirt',style:storytime}),true);
  assert.equal(made({...old,description:'Nico in a red jacket.'},{instruction:'a jacket',style:storytime}),true);
});
test('the AI is asked for torso details only where they are not a print',()=>{
  const draft={title:'t',logline:'',scenes:[],characters:[nico],environments:[],props:[],stickDesigns:{characters:[base],models:[],movements:[],effects:[],approved:{}}},ask=(style,more={})=>stickDesignPrompt(draft,{ids:['nico'],instruction:'brown hair',style,...more});
  assert.match(ask('Bold Line Stickman'),/three of torso detail/);assert.match(ask('Bold Line Stickman'),/neck reaching/);
  for(const style of [storybook,storytime]){assert.doesNotMatch(ask(style),/of torso detail|neck reaching/);assert.match(ask(style),/plain top is that one shape/);assert.match(ask(style),/before prints showed/);}
  assert.doesNotMatch(ask(storytime,{fresh:true}),/before prints showed/);
});
test('a person designed without a head is kept where the app draws the head itself, and refused where it does not',()=>{
  const draft={title:'t',logline:'',scenes:[],characters:[nico],environments:[],props:[]},make=(design,style)=>compileStickDesigns({characters:[{...base,...design}],models:[],effects:[]},draft,['nico'],[],{style}).stickDesigns.characters[0];
  const made=make({head:[],skin:'#b97c4f'},storytime);
  assert.deepEqual(made.torso.map(x=>x.color),base.torso.map(x=>x.color));
  assert.equal(made.head.length,1);assert.equal(made.head[0].color,'#b97c4f','a plain head in the skin colour, for a style that needs one');
  assert.throws(()=>make({head:[]},'Classic Stickman'),/no usable/i);
  assert.throws(()=>make({head:[],type:'quadruped'},storytime),/no usable/i,'an animal is drawn from its own head');
  assert.throws(()=>make({head:[],torso:[]},storytime),/no usable/i,'without clothes there is nothing to use');
});
