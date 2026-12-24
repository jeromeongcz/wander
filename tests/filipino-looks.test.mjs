// People are drawn from their descriptions, which may be written in Filipino or Cebuano.
import assert from 'node:assert/strict';
import test from 'node:test';
import {storyLook} from '../app/shared/stick/hints.mjs';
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
