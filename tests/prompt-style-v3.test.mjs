import test from 'node:test';
import assert from 'node:assert/strict';
import {renderingStyles,resolveRenderingStyle} from '../app/shared/rendering-styles.ts';
import {compileReferencePrompt} from '../app/shared/reference-prompt.ts';
import {compileImagePrompt} from '../app/shared/image-generation-v2.ts';

test('every registered visual style keeps its shared signature and accepts asset refinements',()=>{
 assert.equal(renderingStyles.length,18);
 for(const style of renderingStyles){
  const object=resolveRenderingStyle(style,{assetType:'object'});
  assert.ok(object.positivePhrases.length,style+' has shared style guidance');
  assert.equal(object.assetGuidance,'clear object silhouette and authored construction');
  assert.match(object.positive, new RegExp(object.positivePhrases[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'));
  const frame=resolveRenderingStyle(style,{assetType:'frame'});
  assert.equal(frame.assetGuidance,'coherent composition and readable subject relationships');
  assert.equal(frame.name,style,'selected style is not automatically converted');
 }
});
test('reference and full-frame prompts combine the selected shared style with relevant asset guidance',()=>{
 const object=compileReferencePrompt({kind:'object',name:'Walking Staff',description:'Long carved wooden staff.',style:'Watercolor',budget:'unlimited'});
 assert.match(object.positive,/watercolor pigment washes/i);
 assert.match(object.positive,/clear object silhouette and authored construction/i);
 assert.doesNotMatch(object.positive,/clear facial identity|readable architecture/i);
 const frame=compileImagePrompt({kind:'character',fullFrame:true,subject:'Two travelers cross a bridge.',style:'Graphic Novel',budget:180});
 assert.match(frame.positive,/expressive ink/i);
 assert.match(frame.positive,/coherent composition and readable subject relationships/i);
});
test('asset guidance does not add photographic or realistic-anatomy constraints',()=>{
 const cartoon=compileReferencePrompt({kind:'character',name:'Fox',description:'A stylized fox.',style:'2D Cartoon',budget:'unlimited'});
 assert.match(cartoon.positive,/readable silhouette/i);
 assert.doesNotMatch(cartoon.positive,/photorealistic|realistic anatomy|natural anatomy/i);
 const watercolor=compileReferencePrompt({kind:'background',name:'Soft Valley',description:'A misty valley.',style:'Watercolor',budget:'unlimited'});
 assert.match(watercolor.positive,/readable architecture/i);
 assert.doesNotMatch(watercolor.positive,/hard outlines|sharp edges/i);
});
