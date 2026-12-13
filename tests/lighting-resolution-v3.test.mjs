import test from 'node:test';
import assert from 'node:assert/strict';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';
import {compileImagePrompt} from '../app/shared/image-generation-v2.ts';
import {resolveLightingDirection} from '../app/shared/lighting-resolution.ts';

const reference=(name,fields,description='')=>compileReferencePrompt({kind:'background',name,description,fields,style:'Illustrated',budget:'unlimited'}).positive;
test('authored time and light are retained without generic even-lighting instructions',()=>{
 const lane=reference('Village Lane',{Lighting:'Late-autumn dusk with the last dim light along the lane.',Atmosphere:'Quiet and cold.'});
 assert.match(lane,/Late-autumn dusk/);assert.doesNotMatch(lane,/even lighting|neutral reference lighting/i);
 const shrine=reference('Shrine Clearing',{Lighting:'Pale morning light across frost.'});
 assert.match(shrine,/Pale morning light across frost/);assert.match(shrine,/frost/i);assert.doesNotMatch(shrine,/even lighting/i);
 const cellar=reference('Underground Cellar',{Lighting:'Deep darkness with faint lantern glow from above.'});
 assert.match(cellar,/Deep darkness with faint lantern glow from above/);assert.doesNotMatch(cellar,/even lighting/i);
});
test('emissive objects preserve their authored warm candlelight',()=>{
 const lantern=compileReferencePrompt({kind:'object',name:'Paper Lantern',description:'Washi paper lantern with warm candlelight inside.',fields:{Emission:'Warm candlelight inside.'},style:'Illustrated',budget:'unlimited'}).positive;
 assert.match(lantern,/warm candlelight/i);assert.doesNotMatch(lantern,/even lighting|neutral reference lighting/i);
});
test('neutral fallback is limited to isolated character and object references',()=>{
 assert.equal(resolveLightingDirection({},'character').guidance,'neutral reference lighting');
 assert.equal(resolveLightingDirection({},'object').guidance,'neutral reference lighting');
 assert.equal(resolveLightingDirection({},'environment').guidance,'');
 assert.equal(resolveLightingDirection({},'frame').guidance,'');
});
test('full-frame and environment prompt assembly do not append generic consistent lighting',()=>{
 const frame=compileImagePrompt({kind:'background',fullFrame:true,subject:'A frost-covered shrine clearing',fields:{Lighting:'Pale morning light and frost'},style:'Illustrated',budget:160});
 assert.match(frame.positive,/Pale morning light and frost/);assert.doesNotMatch(frame.positive,/consistent lighting/i);
 const environment=compileImagePrompt({kind:'background',environment:'A dark stone cellar',fields:{Lighting:'Faint lantern glow from above'},style:'Illustrated'});
 assert.match(environment.positive,/Faint lantern glow from above/);assert.doesNotMatch(environment.positive,/consistent lighting/i);
});
