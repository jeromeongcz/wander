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
  const jacket=draw({...base,description:'Nico, a young man in a red jacket.'});assert.notEqual(draw(base),jacket);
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
  assert.equal('print' in cleanDesigns({characters:[old]}).characters[0],false);assert.equal(cleanDesigns({characters:[{...old,print:true}]}).characters[0].print,true);
  assert.equal(designKey(cleanDesigns({characters:[old]}).characters[0]),designKey(cleanDesigns(cleanDesigns({characters:[old]})).characters[0]));
});
test('the AI is told that prints show, and its new design is marked for it',()=>{
  const draft={title:'t',logline:'',scenes:[],characters:[nico],environments:[],props:[],stickDesigns:{characters:[base],models:[],movements:[],effects:[],approved:{}}};
  const prompt=stickDesignPrompt(draft,{ids:['nico'],instruction:'change tshirt design',fresh:true,style:storytime});
  assert.match(prompt,/printed on the top/);assert.match(prompt,/visibly different/);
  const out=compileStickDesigns({characters:[{...base,torso:[...base.torso,star]}],models:[],effects:[]},draft,['nico'],[],{instruction:'change tshirt design',fresh:true}).stickDesigns;
  assert.equal(out.characters[0].print,true);assert.deepEqual(out.requests,{nico:['change tshirt design']});
});
test('what a person asked for is kept with the design it was asked for',async t=>{
  const f=await stickProject(t),before=await f.doc();await f.ok(`/projects/${f.id}/creative/unlock`,{version:before.version});
  const job=await f.ok(`/projects/${f.id}/creative/generate`,{version:(await f.doc()).version,stage:'stick-design',designIds:[f.who],instruction:'a red shirt',fresh:true},202);
  for(let i=0;i<200;i++){const j=(await f.ok('/state')).jobs.find(x=>x.id===job.id);if(j&&j.state!=='running'){assert.equal(j.state,'completed',JSON.stringify(j).slice(0,300));break;}await new Promise(r=>setTimeout(r,50));}
  assert.deepEqual((await f.doc()).draft.stickDesigns.requests,{[f.who]:['a red shirt']});
});
