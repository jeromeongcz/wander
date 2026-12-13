import test from 'node:test';
import assert from 'node:assert/strict';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';
import {resolveReferenceComposition} from '../app/shared/reference-composition.ts';

const compile=(input)=>compileReferencePrompt({style:'Illustrated',budget:'unlimited',...input});
test('installed object keeps its mounting context while standalone objects stay isolated',()=>{
 const mounted=compile({kind:'object',name:'Ancient Trapdoor',description:'Square wooden hatch with iron fittings, installed in the guest room floor.',fields:{Placement:'Installed in the tatami floor'}});
 assert.match(mounted.positive,/installed/);
 assert.doesNotMatch(mounted.negative,/room|scenery/);
 const standalone=compile({kind:'object',name:'Ancient Trapdoor',description:'Square wooden hatch with iron fittings.'});
 assert.match(standalone.positive,/only the object, complete and uncropped/);
 assert.match(standalone.negative,/unrelated scenery/);
 assert.match(standalone.positive,/plain neutral studio background/i);
});
test('compound object components remain together and are not treated as extra objects',()=>{
 const result=compile({kind:'object',name:'Shimenawa Ropes',description:'Braided sacred rope with shide streamers and paper talismans.',fields:{'Required components':'braided ropes, shide, talismans and fastening structure'}});
 for(const required of ['braided ropes','shide','talismans','fastening structure'])assert.match(result.positive,new RegExp(required,'i'));
 assert.doesNotMatch(result.negative,/multiple objects/i);
 assert.match(result.negative,/unrelated objects/);
});
test('emissive and text-bearing object conditions are preserved',()=>{
 const paper=compile({kind:'object',name:'Paper Lantern',description:'Washi lantern with a warm candle inside.',fields:{Materials:'Washi paper',Emission:'Warm candlelight'}});
 assert.match(paper.positive,/emission and lit or unlit condition/i);
 assert.match(paper.negative,/text/i,'no-text is appropriate without a text-bearing requirement');
 const shrine=compile({kind:'object',name:'Shrine Lantern',description:'Moss-covered stone lantern with an unlit wick.',fields:{Condition:'The wick is unlit'}});
 assert.match(shrine.positive,/unlit condition/i);
 const textBearing=compile({kind:'object',name:'Newspaper',description:'A page with the headline “River Opens Today”.',fields:{'Required text':'River Opens Today'}});
 assert.doesNotMatch(textBearing.negative,/\btext\b/i);
});
test('composition resolver exposes composable policy facts for installed assemblies',()=>{
 const resolved=resolveReferenceComposition('object','Installed assembled lamp with a lit candle',{Components:'stand and shade'},false);
 assert.equal(resolved.installed,true);assert.equal(resolved.compound,true);assert.equal(resolved.emissive,true);
});
