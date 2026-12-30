import test from 'node:test';
import assert from 'node:assert/strict';
import {moodOf,moodsOf,outfitsOf,peopleInShots,wordsOf} from '../app/shared/stick/shot-people.mjs';
import {peopleOf} from '../app/shared/stick/hints.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';

const eli={id:'e',name:'Eli'},dado={id:'d',name:'Mang Dado'},style='Cinematic Cartoon 3D';
const person=(id,name,Clothing,more={})=>({name,description:'',identity:{id,fields:{Age:'40',Clothing,...more}}});
test('the words of a shot go to the person they are about',()=>{
  const said=wordsOf("Mang Dado looks quietly at Eli with calm eyes. Eli's mouth is tight; Dado gentle.",[eli,dado],'d');
  assert.match(said.get('d'),/calm eyes.*gentle/);assert.match(said.get('e'),/mouth is tight/);assert.doesNotMatch(said.get('e'),/calm/);
  const both=wordsOf('Eli and Mang Dado look worried.',[eli,dado],'e');assert.match(both.get('e'),/worried/);assert.match(both.get('d'),/worried/);
});
test('a feeling is read with its change, and a denied one does not count',()=>{
  assert.deepEqual(moodOf('a small smile that fades into quiet sadness'),{from:'warm',to:'sad'});
  assert.deepEqual(moodOf('calm, tired, a faint kind smile near the end'),{from:'calm',to:'warm'});
  assert.equal(moodOf('gently worried').from,'worried');assert.equal(moodOf('a quiet face, no smile or smirk').from,'calm');assert.equal(moodOf('an ordinary face').from,undefined);
});
test('nobody smiles on beside somebody who is down; without a word about faces nothing changes',()=>{
  const shot={seconds:6,fields:{Expressions:'Eli hurt and quiet.'},stage:{actors:[{id:'e'},{id:'d'}],actions:[]}};
  assert.deepEqual(moodsOf(shot,[eli,dado]),{e:{from:'sad'},d:{from:'calm'}});
  assert.deepEqual(moodsOf({...shot,fields:{}},[eli,dado]),{});assert.deepEqual(moodsOf({...shot,fields:{Expressions:'Both smile warmly.'}},[eli,dado]),{});
});
test('the mood fills the time without a planned feeling and gives way to one',()=>{
  const actor={id:'e',x:0,seed:1,scale:1,mood:{from:'worried',to:'sad',at:4}},scene={actions:[{subject:'e',kind:'surprised',start:2,duration:1}],cues:[],actors:[actor]};
  const at=t=>actorPose(actor,scene,t).gesture.resting;
  assert.equal(at(1).on,1);assert.equal(at(2.5).on,0);assert.equal(at(3.5).p,0);assert.equal(at(5).p,1);
  assert.equal(actorPose({...actor,mood:undefined},scene,1).gesture.resting,undefined);
});
test('clothes for a place are told apart from the ones always worn',()=>{
  assert.deepEqual(outfitsOf('Red T-shirt, blue jeans and white sneakers.'),[]);
  assert.deepEqual(outfitsOf('At school: white blouse, navy skirt. At home: yellow T-shirt, denim shorts.').map(o=>o.when),['school','home']);
  const worn=outfitsOf('Navy work shirt, gray trousers; a clean light-blue polo shirt at the school ceremonies.');
  assert.deepEqual(worn.map(o=>o.when),[undefined,'ceremony']);assert.match(worn[1].words,/light-blue polo shirt.*gray trousers/);
});
test('every shot shows the clothes of its place, and one slip of the plan is passed over',()=>{
  const characters=[person('l','Lia','At school: white blouse, navy pleated skirt and black shoes. At home: mustard-yellow T-shirt, denim shorts and blue rubber slippers.',{Gender:'female'}),person('g','Mang Dado','Gray guard shirt, navy pants, navy cap, black shoes. At home he wears a faded gray sando, checkered shorts and worn slippers.')];
  const shot=(id,who,words)=>({id,seconds:5,fields:{...(words?{'Clothing variations':words}:{})},stage:{actors:[{id:who}],actions:[]}}),scene=(environment,...shots)=>({title:'',beat:'',environment,production:{shots}});
  const scenes=[scene('Silid-aralan',shot('1','l'),shot('2','g')),scene('Kusina ng Bahay',shot('3','l','mustard T-shirt'),shot('4','l','a white blouse and a navy skirt'),shot('5','l','mustard T-shirt'),shot('6','g')),scene('Kalsada',shot('7','l'),shot('8','g'))];
  const people=peopleOf(style,characters),m=peopleInShots({style,scenes,characters,people}),look=(id,who)=>m.get(id)[who];
  assert.equal(look('1','l').lower,'skirt');for(const id of ['3','4','5','7'])assert.equal(look(id,'l').lower,'shorts','shot '+id);
  assert.equal(look('2','g').cut,'cap');assert.notEqual(look('6','g').cut,'cap');assert.equal(look('6','g').lower,'shorts');assert.equal(look('8','g').cut,'cap');
  const same=[person('s','Sam','Red T-shirt, blue jeans')],all=peopleOf(style,same);
  assert.equal(peopleInShots({style,scenes:[scene('Kalsada',shot('9','s'))],characters:same,people:all}).get('9').s,all.s);
});
