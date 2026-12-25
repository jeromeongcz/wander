import test from 'node:test';
import assert from 'node:assert/strict';
import {renderingStyles,resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {migrateVisualConfig} from '../app/shared/image-generation-v2.ts';
import {configDefault} from '../app/shared/creative.ts';
import {styles} from '../app/shared/stick/build.mjs';
import {buildPrompt,settingsInput} from '../app/server/creative/schema.mjs';
import {narrativePrompt} from '../app/server/creative/staged.mjs';

const six=['Bold Line Stickman','Soft Illustrated Stickman','Minimal Line Stickman','Hand-Drawn Stickman','Graphic Novel Stickman','Monochrome Stickman','Storybook Cartoon','Storytime Stickman','Cinematic Cartoon'];
const sentence='Take genre, mood and the kind of video from the idea notes; if the notes do not say, choose them.';

test('the artwork styles are the ones the drawing knows, in order',()=>{
  assert.deepEqual([...renderingStyles],six);
  assert.deepEqual(styles,six);
  for(const name of six)assert.ok(resolveRenderingStyle(name).positive);
});
test('any old stored style or theme becomes Bold Line Stickman and stays saveable',()=>{
  for(const old of [{},{renderingStyle:'Anime'},{style:'Realistic'},{style:'Dark folklore'},{renderingStyle:'Watercolor',visualTheme:'misty'}])
    assert.equal(migrateVisualConfig(old).renderingStyle,'Bold Line Stickman',JSON.stringify(old));
  assert.equal(migrateVisualConfig({renderingStyle:'Monochrome Stickman'}).renderingStyle,'Monochrome Stickman');
  assert.equal(settingsInput({...configDefault,renderingStyle:'Anime'}).renderingStyle,'Bold Line Stickman');
});
test('planning prompts leave genre and mood to the idea notes',()=>{
  const project={title:'T',kind:'Original short story',format:'16:9',premise:'A walk.'};
  const config={...configDefault,genre:['Isekai'],visualTheme:'velvet-gloom'};
  for(const prompt of [buildPrompt(project,config),narrativePrompt(project,config)]){
    assert.doesNotMatch(prompt,/Isekai|velvet-gloom/);
    assert.ok(prompt.includes(sentence));
    assert.doesNotMatch(prompt,/Original short story/);
  }
});
