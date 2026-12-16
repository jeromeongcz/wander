import assert from 'node:assert/strict';
import test from 'node:test';
import {interactivePrompt} from '../app/shared/interactive-prompt.ts';
import {referenceSetPrompt} from '../app/shared/reference-request.ts';
import {shotBatchPrompt} from '../app/shared/shot-batch-prompt.ts';

// Every prompt that is copied to make a picture or a clip is interactive and carries the whole brief.
const project={name:'The River City',aspectRatio:'9:16',renderingStyle:'Painterly',artisticDirection:'Warm lamplight, wet stone.'};
const whole=(text,label)=>{
  for(const part of [/^Project Settings$/m,/^Artistic Direction$/m,/^(Reference Requirements|Required Approved References)$/m,/^Visual Continuity( Rules)?$/m,/^Output (Specifications|Requirements)$/m,/^Interactive Execution$/m])
    assert.match(text,part,label+' has '+part);
  assert.match(text,/wait for my command/i,label+' waits for a command');
};

test('one keyframe’s prompt is interactive and complete, around its own instructions',()=>{
  const text=interactivePrompt('Mara opens the gate at dusk.',{kind:'image',project,references:[{file:'Mara.png',name:'Mara'}]});
  whole(text,'keyframe');
  for(const value of ['The River City','9:16','Painterly','Warm lamplight, wet stone.','Mara.png','Mara opens the gate at dusk.'])assert.ok(text.includes(value),value);
  assert.match(text,/exactly one standalone image/);
});

test('a video prompt is interactive and complete, and asks for a clip',()=>{
  const text=interactivePrompt('Create one continuous 7 second video.',{kind:'video',project,references:[]});
  whole(text,'video');
  assert.match(text,/Create one continuous 7 second video\./);
  assert.match(text,/exactly one continuous video clip/);
  assert.doesNotMatch(text,/standalone image/);
});

test('what the project has not set is said so, and nothing to ask for gives nothing',()=>{
  assert.match(interactivePrompt('A gate.',{kind:'image',project:{name:''},references:[]}),/Artistic Direction\nNot set in the project/);
  assert.equal(interactivePrompt('  ',{kind:'image',project,references:[]}),'');
});

test('reference prompts, one or many, carry the same brief',()=>{
  const item=n=>({id:'r'+n,name:'Ref '+n,type:'character',file:`ref-${n}.png`,prompt:'A person.',aspectRatio:'9:16'});
  const options={projectId:'abcdef12',projectName:project.name,aspectRatio:'9:16',renderingStyle:project.renderingStyle,artisticDirection:project.artisticDirection};
  for(const items of [[item(1)],[item(1),item(2)]]){
    const text=referenceSetPrompt(items,options);
    whole(text,items.length+' references');
    assert.match(text,/^Aspect ratio: 9:16$/m);
  }
});

test('a shot and a scene have only the interactive prompt',()=>{
  const states=[{opening:true,at:0,description:'The gate.'},{opening:false,at:2,description:'The gate opens.'}];
  for(const scope of ['shot','scene']){
    const text=shotBatchPrompt(states,{scope,mode:'batch'});
    whole(text,scope);
    assert.match(text,/Interactive Sequential Image Generation/);
  }
});
