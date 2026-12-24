// People are drawn from their descriptions, which may be written in Filipino or Cebuano.
import assert from 'node:assert/strict';
import test from 'node:test';
import {storyLook,storyPeople} from '../app/shared/stick/hints.mjs';
import {buildStage,storybook,storytime} from '../app/shared/stick/build.mjs';
import {flatten} from '../app/shared/stick/paint.mjs';
import {characterGender} from '../app/shared/gender.mjs';

const person=(name,description,Age,face,Hair,Clothing)=>({name,description,identity:{id:name,fields:{Age,'Facial characteristics':face,Hair,Clothing}}});
const pick=(character,...keys)=>{const look=storyLook(character);return Object.fromEntries(keys.map(k=>[k,look[k]]));};
const nico=person('Nico','Anak nina Mila at Romy.','9–10 taong gulang','Malapad na ngiti, kayumangging balat, walang balbas o bigote, walang natatanging marka.','Maikli, tuwid, itim na buhok.','Matingkad na dilaw na kamiseta, asul na shorts, at simpleng tsinelas.');
const mila=person('Mila','Ina ni Nico at asawa ni Romy.','early 30s','Kayumangging balat, walang facial hair.','Mahabang itim na buhok na nakatali sa likod.','Matingkad na berdeng blusa, pulang palda, payak na apron kapag naglalaba o nagluluto, at tsinelas.');
const romy=person('Romy','Ama ni Nico at asawa ni Mila.','mid 30s','Makakapal na kilay, kayumangging balat, maikling bigote, walang natatanging marka.','Maikli at itim na buhok.','Matingkad na asul na kamiseta, kayumangging pantalon, at lumang sapatos; maalikabok ang damit pag-uwi mula sa trabaho.');

test('a boy without a beard or moustache has neither',()=>{
  assert.deepEqual(pick(nico,'fem','child','cut','moustache','beard','topColor','lower','lowerColor'),{fem:false,child:true,cut:'messy',moustache:false,beard:false,topColor:'#e8b33a',lower:'shorts',lowerColor:'#3f74b8'});
});
test('a mother is a woman with her own hair, blouse and skirt',()=>{
  assert.equal(characterGender(mila),'female');
  assert.deepEqual(pick(mila,'fem','cut','moustache','top','topColor','lower','lowerColor','skin'),{fem:true,cut:'ponytail',moustache:false,top:'blouse',topColor:'#4b9460',lower:'skirt',lowerColor:'#cf3f3a',skin:'#cf9768'});
});
test('a father with a short moustache keeps it',()=>{
  assert.equal(characterGender(romy),'male');
  assert.deepEqual(pick(romy,'fem','cut','moustache','beard','topColor','lower','lowerColor'),{fem:false,cut:'messy',moustache:true,beard:false,topColor:'#3f74b8',lower:'trousers',lowerColor:'#80552f'});
});
test('what someone does not have is not drawn, in English too',()=>{
  const face=text=>pick(person('Sam','A man.','40',text,'Short black hair.','White shirt.'),'moustache','beard','glasses');
  assert.deepEqual(face('No beard or mustache, no glasses.'),{moustache:false,beard:false,glasses:false});
  assert.deepEqual(face('No beard but a thin mustache, round glasses.'),{moustache:true,beard:false,glasses:true});
  assert.deepEqual(face('Walang balbas, makapal na bigote, nakasalamin.'),{moustache:true,beard:false,glasses:true});
});
test('Cebuano words are read as well',()=>{
  const ana=person('Ana','Inahan ni Ben.','35','Walay bungot.','Taas nga itom nga buhok.','Pula nga blusa ug itom nga palda.');
  assert.deepEqual(pick(ana,'fem','cut','top','topColor','lower','beard'),{fem:true,cut:'long',top:'blouse',topColor:'#cf3f3a',lower:'skirt',beard:false});
});

// The family of a real story, whose people came out as the same boy twice and the same woman twice.
const santa=[
  person('Mila','Ang nakatatandang kapatid ni Ben at batang tagapagsalaysay.','12 taong gulang','Kayumangging balat, walang facial hair, may maliit na nunal sa kaliwang pisngi.','Mahaba at makintab na itim na buhok na nakatali sa mababang buntot.','Dilaw na blusang may maliliit na pulang bulaklak, asul na palda, at tsinelas.'),
  person('Ben','Ang nakababatang kapatid ni Mila.','9 na taong gulang','Makakapal na kilay, kayumangging balat, walang facial hair.','Maikli, makintab, at bahagyang magulong itim na buhok.','Berdeng kamisetang may puting guhit, kayumangging shorts, at tsinelas.'),
  person('Nico','Ang kuya nina Mila at Ben na nagtatrabaho.','early 20s','Tuwid na kilay, kayumangging balat, may maliit na peklat sa baba.','Maikli, makintab, at itim na buhok na nakasuklay sa gilid.','Pulang delivery jacket na may puting guhit sa manggas, madilim na pantalon, at itim na sapatos.'),
  person('Nanay Liza','Ina nina Nico, Mila, at Ben.','early 40s','Kayumangging balat, may bahagyang guhit sa tabi ng mga mata.','Mahaba, makintab, at itim na buhok na nakapulupot sa batok.','Kahel na damit na may maliliit na puting tuldok at payak na tsinelas.')];
test('a family is drawn as four different people',()=>{
  const is=Object.fromEntries(Object.entries(storyPeople(santa)).map(([id,l])=>[id,[l.fem,l.cut,l.top,l.lower,l.topColor,l.pattern,!!l.lines]]));
  assert.deepEqual(is,{Mila:[true,'ponytail','blouse','skirt','#e8b33a','flower',false],Ben:[false,'messy','tee','shorts','#4b9460','stripe',false],
    Nico:[false,'side','coat','trousers','#cf3f3a',undefined,false],'Nanay Liza':[true,'bun','dress','dress','#f07b24','dots',true]});
});
test('two people with the same short hair do not get the same head, and what is described stays',()=>{
  const boy=(name,Hair,Age='10')=>person(name,'A boy.',Age,'',Hair,'Blue shirt.'),cuts=list=>Object.values(storyPeople(list)).map(l=>l.cut);
  assert.deepEqual(cuts([boy('a','Short black hair.'),boy('b','Short black hair.'),boy('c','Short black hair.'),boy('d','Short black hair.','40')]),['messy','side','crew','messy']);
  assert.deepEqual(cuts([boy('a','Short black hair.'),boy('b','Short, uneven black hair.')]),['side','messy']);
  assert.deepEqual(cuts([boy('a','Short hair, combed to the side.'),boy('b','Buzz cut.')]),['side','crew']);
});
test('a skirt, a side parting and a crew cut are drawn, in both cartoon styles',()=>{
  const people=storyPeople(santa),draw=(style,id,change={})=>JSON.stringify(flatten(buildStage({environment:'room',effect:'none',camera:'static',shot:'medium',actors:[{id,x:0,face:1,scale:1,color:'#888888'}],actions:[],props:[],objects:[],comic:[]},{characters:[],models:[],movements:[],effects:[],cast:[id],people:{[id]:{...people[id],...change}}},style,1,4,[],720,1280).nodes));
  assert.notEqual(draw(storytime,'Mila'),draw(storytime,'Mila',{lower:'trousers'}));
  for(const style of [storytime,storybook]){const heads=['messy','side','crew'].map(cut=>draw(style,'Nico',{cut}));assert.equal(new Set(heads).size,3);assert.ok(heads.every(h=>!/NaN|undefined/.test(h)));}
});
