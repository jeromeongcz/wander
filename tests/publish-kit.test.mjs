import assert from 'node:assert/strict';
import test from 'node:test';
import {blankKit,follow,localDraft,platformText} from '../app/shared/publish.ts';

test('a kit filled from the plan has whole-phrase hashtags and text for every platform',()=>{
  const kit=localDraft('Ang Hiling ni Nico','Nag-ipon sina Romy at Mila.','Original short story',['AI decides','Dark fantasy'],['Filipino','Storytime Stickman']);
  assert.deepEqual(kit.hashtags,['#OriginalShortStory','#DarkFantasy','#Filipino','#StorytimeStickman','#Animation','#AIVideo']);
  assert.equal(kit.platforms.tiktok.text,'Nag-ipon sina Romy at Mila.\n\n'+kit.hashtags.join(' '));
  assert.equal(kit.platforms.youtube.title,'Ang Hiling ni Nico');
});
test('platform text follows the main text until someone writes their own',()=>{
  const old=localDraft('Title','First.','Original short story',[]);
  const own={...old,platforms:{...old.platforms,tiktok:{title:'Title',text:'My own words'}}};
  const next=follow(own,{...own,title:'New title',description:'Second.'});
  assert.equal(next.platforms.tiktok.text,'My own words');
  assert.equal(next.platforms.instagram.text,platformText(next,'instagram'));assert.match(next.platforms.instagram.text,/^Second\./);
  assert.equal(next.platforms.youtube.title,'New title');
  const typed=follow(old,{...old,platforms:{...old.platforms,youtube:{title:'Mine',text:'Mine too'}}});
  assert.deepEqual(typed.platforms.youtube,{title:'Mine',text:'Mine too'});
  assert.equal(follow(blankKit,{...blankKit,description:'Hello'}).platforms.facebook.text,'Hello');
});
