import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compileImagePrompt,migrateVisualConfig,chooseFullFrameMethod,selectShotReference,shotReferenceConditioning,generationPreset,workload} from '../app/shared/image-generation-v2.ts';
import {inspectArtwork} from '../app/server/images/inspection.mjs';
import {encodePng} from '../app/server/images/codec.mjs';
import {createStore} from '../app/server/store.mjs';
import {createCreative} from '../app/server/creative/engine.mjs';
import {configDefault,settingsInput} from '../app/server/creative/schema.mjs';
import {createArtwork} from '../app/server/artwork/library.mjs';
import {createRequirements} from '../app/server/references/requirements.mjs';
import {createPictures} from '../app/server/references/pictures.mjs';
import {createHeavyLock} from '../app/server/heavy-lock.mjs';
import {createSequenceProduction} from '../app/server/sequence/production.mjs';
import {planAssets} from '../app/server/sequence/assets.mjs';
import {forestPlan} from '../benchmarks/sequence-v3/plan.mjs';
import {renderingStyleRegistry,renderingStyles,renderingStyleRegistryVersion} from '../app/shared/rendering-styles.ts';

function image(w=32,h=32,n=1){const rgba=Buffer.alloc(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;rgba[i]=n*20;rgba[i+1]=y%255;rgba[i+2]=x%255;rgba[i+3]=x>w*.25&&x<w*.75&&y>h*.1&&y<h*.9?255:0;}return encodePng({width:w,height:h,rgba});}
async function harness(t,{nodes=true,styleTransfer=false,style='Photorealistic',quality='Draft',generation={},checkpoints=['sd_xl_base_1.0.safetensors','animagine-xl-3.1.safetensors'],modify=()=>{},objects=false}={}){
 const dir=await mkdtemp(join(tmpdir(),'wanderer-v2-')),media=join(dir,'media');await mkdir(media);
 const store=createStore(join(dir,'db.sqlite')),events=[],jobs=new Map(),submissions=[];
 const publish=()=>events.push(store.all('SELECT stage,state,done,total FROM jobs'));
 const creative=createCreative({store,publish,adapters:{}}),artwork=createArtwork({store,media,publish}),requirements=createRequirements({store,publish,artwork}),lock=createHeavyLock({store});
 const imagegen=createPictures({store,publish,requirements});
 const sequences=createSequenceProduction({store,creative,imagegen,publish,media,lock});
 t.after(async()=>{await sequences.close();await artwork.close();await creative.close();store.close();await rm(dir,{recursive:true,force:true});});
 const id='v2-project';store.run('INSERT INTO projects (id,title,format,kind,premise,updated) VALUES (?,?,?,?,?,?)',id,'Forest','9:16','Folklore','A forest',Date.now());
 const config={...configDefault,quality,duration:8,renderingStyle:style,generation:{characterConsistency:false,environmentConsistency:false,...generation},details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
 creative.saveConfig(id,{version:0,config});
 const draft=forestPlan();for(const q of draft.scenes[0].production.shots)q.sequences=q.sequences.filter(s=>['background','character','camera','environment'].includes(s.kind));
 // Objects a shot uses are required references now; most fixtures test other things and keep the shots object-free.
 if(!objects)for(const q of draft.scenes[0].production.shots)q.objectIds=[];
 modify(draft);
 const saved=creative.saveDraft(id,{version:1,draft});creative.approve(id,{version:saved.version,continue:true});
 return {id,store,sequences,draft};
}

test('all 18 rendering techniques validate and compile with local previews and explicit guidance',async()=>{
 assert.equal(renderingStyles.length,18);
 assert.equal(new Set(renderingStyleRegistry.map(s=>s.id)).size,18);
 for(const style of renderingStyleRegistry){
  assert.ok((await readFile(join(process.cwd(),'public',style.thumbnail))).length>0);
  const config=settingsInput({...configDefault,renderingStyle:style.name});
  assert.equal(config.renderingStyle,style.name);
  const prompt=compileImagePrompt({style:style.name,subject:'A traveler',pose:'raising a lantern',kind:'character',role:'character-reference'});
  assert.ok(prompt.positive.includes(style.name));
  assert.ok(prompt.positive.toLowerCase().includes(style.positive.split(',')[0].toLowerCase()));
  assert.equal(prompt.compiler.styleRegistryVersion,renderingStyleRegistryVersion);
 }
 assert.doesNotMatch(compileImagePrompt({style:'Watercolor'}).negative,/\bblurry\b/);
 assert.match(compileImagePrompt({style:'Pixel Art'}).negative,/smooth interpolation/);
 assert.equal(migrateVisualConfig({renderingStyle:'Illustrated'}).renderingStyle,'Illustrated');
});

test('V2 preferences migrate old styles without mutating legacy inputs and validate saved choices',()=>{
 const old={style:'Dark folklore',approved:['asset']},before=structuredClone(old);
 const c=migrateVisualConfig(old);assert.equal(c.visualTheme,'Dark folklore');assert.equal(c.renderingStyle,'Illustrated');assert.deepEqual(old,before);
 assert.equal(migrateVisualConfig({style:'Realistic'}).renderingStyle,'Photorealistic');
 assert.throws(()=>settingsInput({...configDefault,generation:{seed:-1}}));
 assert.equal(generationPreset('Premium',c.generation).steps,35);
 assert.equal(workload(12,3),2160);assert.throws(()=>workload(0,3));
});
test('compiler selects one subject, strips operational/style conflicts, retains long visual details and stays deterministic',()=>{
 const input={subject:'Mara blue shirt',fields:{Hair:'black hair',Dialogue:'Lola speaks',Clothing:'blue shirt','Required poses':'laughing, crying, lying down',Personality:'talkative',Texture:'fine handwoven fabric '.repeat(30)},pose:'eyes lift',positive:'Anime. animate at 30 fps. captions. 00:01. export video. detailed face',style:'Photorealistic',theme:'anime rural dread',negative:'blurry, blurry'};
 const a=compileImagePrompt(input);assert.deepEqual(a,compileImagePrompt(input));
 assert.match(a.positive,/Photorealistic/);assert.match(a.positive,/eyes lift/);assert.doesNotMatch(a.positive,/anime|Lola|fps|caption|export|00:|laughing|crying|talkative/i);
 assert.ok(a.positive.split(/\s+/).length>72);assert.match(a.positive,/fine handwoven fabric/);assert.equal(a.compiler.wordBudget,null);assert.match(a.negative,/comic panels/);
 assert.equal((a.negative.match(/blurry/g)??[]).length,1);
});

test('full-frame prompts lead with shot composition before shared location context',()=>{
 const draft=forestPlan(),shot=draft.scenes[0].production.shots[0],sequence=shot.sequences.find(s=>s.kind==='background');
 sequence.fullFrame=true;sequence.alpha=false;
 shot.title='Newspaper reveal';shot.description='Extreme close-up of a newspaper opening to Mateo portrait';
 draft.environments[0].description='A long empty corridor with repeating overhead lights';
 const asset=planAssets(draft,{quality:'Draft',config:{renderingStyle:'Illustrated'}}).assets.find(a=>a.fullFrame);
 assert.ok(asset.prompt.includes('Extreme close-up of a newspaper'));
 assert.ok(asset.prompt.indexOf('Extreme close-up of a newspaper')<asset.prompt.indexOf('long empty corridor'));
});

test('After Hours reference decisions follow shot focus and independent consistency settings',()=>{
 const refs=[{id:'tower',name:'Night Office Tower',kind:'background',enabled:true,available:true},
  {id:'mateo',name:'Mateo',kind:'character',enabled:true,available:true},
  {id:'indicator',name:'Floor indicator',kind:'object',enabled:true,available:true}];
 assert.equal(selectShotReference(refs,'Medium shot of Mateo waiting for the elevator').selectedId,'mateo');
 assert.equal(selectShotReference(refs,'Close-up of the Floor indicator showing the wrong number').selectedId,'indicator');
 assert.equal(selectShotReference(refs,'Wide establishing view of the empty office').selectedId,'tower');
 const independent=selectShotReference(refs.map(r=>({...r,enabled:r.kind!=='background'})),'Wide establishing view');
 assert.notEqual(independent.selectedId,'tower');
 assert.match(independent.references.find(r=>r.id==='tower').reason,/disabled/);
 assert.equal(selectShotReference(refs.map(r=>({...r,available:false})),'Portrait').selectedId,null);
});
test('local inspection compares decoded pixels, validates integrity and reports semantic uncertainty',()=>{
 const bytes=image(),first=inspectArtwork(bytes,{width:32,height:32,alpha:true}),second=inspectArtwork(bytes,{previous:first});
 assert.ok(second.warnings.some(x=>/Identical/.test(x)));assert.deepEqual(second.unverified,['subject identity','pose semantics','shot composition','environment continuity','visible text legibility','comic panel layout','rendering style']);
 assert.ok(!second.warnings.some(x=>/uniform sampled luminance/.test(x)));assert.equal(second.version,3);
 const flat=encodePng({width:32,height:32,rgba:Buffer.alloc(32*32*4,255)});
 assert.ok(inspectArtwork(flat).warnings.some(x=>/uniform sampled luminance/.test(x)));
 assert.throws(()=>inspectArtwork(bytes,{width:64,height:64}));assert.throws(()=>inspectArtwork(bytes.subarray(0,30)));
});
test('legacy asset keys survive compiler migration and changed specifications invalidate them',()=>{
 const draft=forestPlan(),legacy=planAssets(draft,{quality:'Draft'}),key=legacy.assets[0].fingerprint;
 const v2=planAssets(draft,{quality:'Draft',config:{renderingStyle:'Photorealistic'},preservedFingerprints:new Set([key]),approvedAssets:[{fingerprint:key,assetId:'approved',approved:true}]});
 assert.equal(v2.assets[0].fingerprint,key);assert.equal(v2.assets[0].assetId,'approved');
 draft.environments[0].description='Changed architecture';assert.notEqual(planAssets(draft,{quality:'Draft',config:{renderingStyle:'Photorealistic'},preservedFingerprints:new Set([key])}).assets[0].fingerprint,key);
});

test('photo prompts retain explicit style exclusions without imposing them on anime projects',()=>{
 const photoreal=compileImagePrompt({style:'Photorealistic',negative:'anime, heavy painterly shading, faded colors'});
 assert.match(photoreal.negative,/anime, manga, cartoon rendering/);
 assert.match(photoreal.negative,/heavy painterly shading/);
 assert.doesNotMatch(compileImagePrompt({style:'Anime'}).negative,/\banime\b|manga/i);
});

test('legacy atmosphere does not silently become an explicit illustration preference',()=>{
 const legacy={...configDefault,style:'Dark folklore'};
 delete legacy.renderingStyle;
 const saved=settingsInput(legacy);
 assert.equal(saved.visualTheme,'Dark folklore');
 assert.equal(saved.renderingStyle,undefined);
 assert.equal(migrateVisualConfig(saved).requiresStyleConfirmation,true);
 assert.equal(migrateVisualConfig(saved,{'Art style':'Photorealistic horror'}).renderingStyle,'Photorealistic');
 assert.equal(migrateVisualConfig(saved,{'Art style':'Photorealistic horror'}).requiresStyleConfirmation,false);
 assert.equal(migrateVisualConfig(saved,{'Art style':'Not anime'}).requiresStyleConfirmation,true);
 assert.equal(migrateVisualConfig({...saved,renderingStyle:'Illustrated'},{'Art style':'Photorealistic horror'}).renderingStyle,'Illustrated');
});

test('asset-aware prompts preserve long identity alongside pose and framing',()=>{
 const subject='A fictional traveler in a wool coat '.repeat(30);
 const input={subject,pose:'0s - lifts her eyes toward the window',perspective:'eye-level close-up',style:'Photorealistic',kind:'character'};
 const face=compileImagePrompt({...input,role:'expression'});
 const body=compileImagePrompt({...input,role:'character-reference'});
 assert.match(face.positive,/lifts her eyes toward the window/);
 assert.match(face.positive,/eye-level close-up/);
 assert.match(face.positive,/expression detail/);
 assert.match(body.positive,/full body head to toe/);
 assert.ok(face.positive.split(/\s+/).length>72);
 assert.equal(face.previousPositive,compileImagePrompt(input).positive);
});

test('composition-first state prompts preserve complete state and visible text without inheriting future action lists',()=>{
 const draft=forestPlan(),shot=draft.scenes[0].production.shots[0],sequence=shot.sequences.find(s=>s.kind==='background');
 sequence.fullFrame=true;sequence.alpha=false;sequence.method='frames';sequence.poses=['0s - The dial shows 2:15 above a closed hatch','1s - The hatch opens to reveal a bronze compass'];sequence.frameHint=2;
 sequence.action='Future explosion in the next shot';sequence.positive='Later the compass vanishes';
 shot.fields={Framing:'Wide view across the brass cabin',Foreground:'Closed metal hatch', 'Visible text':'2:15','Visual focus':'environment',Narration:'A narrator describes a dragon',Poses:'Then a dragon appears','Sound effects':'Loud thunder'};
 const plan=planAssets(draft,{quality:'Draft',config:{renderingStyle:'Illustrated'}}),assets=plan.assets.filter(a=>a.sequenceId===sequence.id);
 assert.equal(assets.length,2);assert.match(assets[0].prompt,/The dial shows 2:15 above a closed hatch/);assert.match(assets[1].prompt,/hatch opens to reveal a bronze compass/);
 assert.doesNotMatch(assets[0].prompt,/bronze compass|Future explosion|compass vanishes|narrator|dragon|Loud thunder/);
 assert.match(assets[0].prompt,/Visible text: 2:15/);assert.doesNotMatch(assets[0].negative,/unwanted text|no text/);
 assert.equal(assets[0].compiler.version,10);assert.ok(assets[0].compiler.textLimitation);assert.equal(assets[0].visualContext.focus,'environment');
 const refs=[{id:'character',kind:'character',name:'Traveler',enabled:true,available:true},{id:'environment',kind:'background',name:'Cabin',enabled:true,available:true}];
 assert.equal(selectShotReference(refs,'Medium shot of Traveler','environment').selectedId,'environment');
 sequence.poses[0]='0s - '+('Long visual state with a visible detail '.repeat(120));
 const oversized=planAssets(draft,{quality:'Draft',config:{renderingStyle:'Illustrated'}}).assets.find(a=>a.sequenceId===sequence.id);
 assert.deepEqual(oversized.compiler.requiredOmissions,[]);
 assert.match(oversized.prompt,/Long visual state/);
});

test('full-frame generation policy does not depend on action vocabulary',()=>{
 // An unspecified change does not inherit the previous frame: it is an independent composition at denoise 1, keeping its references.
 const defaults=chooseFullFrameMethod({previous:true});assert.equal(defaults.method,'text-to-image');assert.equal(defaults.denoise,1);
 assert.equal(chooseFullFrameMethod({previous:true,reference:true}).method,'reference-to-image');
 assert.equal(chooseFullFrameMethod({previous:true,sourceExplicit:true}).method,'image-to-image','a user-selected source is inherited');
 assert.equal(chooseFullFrameMethod({previous:true,sourceExplicit:true}).denoise,.68,'the unchanged preset for an unspecified change');
 assert.equal(chooseFullFrameMethod({previous:true,continuity:false,change:'subtle'}).method,'text-to-image','continuity off stops automatic inheritance');
 assert.equal(chooseFullFrameMethod({previous:true,change:'structural'}).denoise,.75);
 assert.equal(chooseFullFrameMethod({previous:true,change:'subtle'}).denoise,.4);
 assert.equal(chooseFullFrameMethod({previous:true,reference:true,change:'new-composition'}).method,'reference-to-image');
 assert.equal(chooseFullFrameMethod({previous:true,mask:true}).method,'inpainting');
 assert.equal(chooseFullFrameMethod({previous:false}).denoise,1);
});

test('an object a shot uses is a required reference and appears in the generate set',async t=>{
 const h=await harness(t,{objects:true,modify:d=>{d.scenes.forEach(sc=>sc.production.shots.forEach(q=>q.sequences?.filter(x=>x.kind==='background').forEach(x=>{x.fullFrame=true;x.alpha=false;})));}});
 const sheet=h.sequences.inspect(h.id);
 const lantern=sheet.referenceReadiness.find(r=>r.kind==='object'&&r.name==='Lantern');
 assert.ok(lantern,'the object used by the shots is listed as a required reference');
 assert.notEqual(lantern.stage,'approved');
});

test('composition-first compiler preserves independent visual beats across documentary, anime and cinematic shots',async()=>{
 const {compileFullFrameVisual}=await import('../app/server/sequence/visual-spec.mjs');
 for(const spec of [
   {style:'Documentary',framing:'Macro view of a laboratory instrument',state:'The engraved scale reads 12:30',next:'A liquid sample crosses the scale',focus:'object',text:'12:30',preserve:'Same instrument and scale'},
   {style:'Anime',framing:'Wide view of a volcanic crater',state:'A bridge spans the glowing fissure',next:'The bridge folds into a ring',focus:'environment',text:'',preserve:'Same crater rim and viewpoint'},
   {style:'Photorealistic',framing:'Low angle inside a tram',state:'A traveler reaches for the overhead rail',next:'The traveler grips the rail with both hands',focus:'character',text:'',preserve:'Same coat, rail and camera'},
 ]){
   const shot={fields:{Framing:spec.framing,'Visual focus':spec.focus,'Visible text':spec.text,Narration:'VOICE_ONLY_MARKER',Poses:spec.next},camera:'Static'};
   const sequence={method:'frames',description:'A complete shot',action:spec.next,positive:'FUTURE_ONLY_MARKER',negative:'',continuity:'Stable location'};
   const input={shot,sequence,scene:{},subjects:[],style:{},visual:{renderingStyle:spec.style,visualTheme:''},draft:{},state:spec.state,stateDirection:{preserve:spec.preserve}};
   const first=compileFullFrameVisual(input),last=compileFullFrameVisual({...input,state:spec.next});
   assert.ok(first.positive.includes(spec.state));assert.ok(first.positive.includes(spec.framing));assert.ok(first.positive.includes(spec.preserve));assert.ok(first.positive.includes(spec.style));
   assert.ok(!first.positive.includes(spec.next));assert.ok(!last.positive.includes(spec.state));assert.ok(last.positive.includes(spec.next));
   assert.doesNotMatch(first.positive,/VOICE_ONLY_MARKER|FUTURE_ONLY_MARKER/);
   assert.deepEqual(first.compiler.requiredOmissions,[]);
   if(spec.text){assert.ok(first.positive.includes(spec.text));assert.doesNotMatch(first.negative,/unwanted text/);assert.ok(first.compiler.textLimitation);}
 }
});

test('state composition overrides remove explicitly superseded shot directions and protect essential identity/style under prompt pressure',async()=>{
 const {compileFullFrameVisual}=await import('../app/server/sequence/visual-spec.mjs');
 const shot={composition:'Closed aperture framing',shot:'Old wide framing',fields:{Foreground:'Closed aperture',Background:'Empty hall','Visible text':'3',Lighting:'Cold lamp'}};
 const sequence={method:'frames',description:'Closed aperture before reveal',perspective:'Old camera',action:'Then reveal',positive:'Future pose',negative:'',continuity:''};
 const style={};const visual={renderingStyle:'Illustrated',visualTheme:'Long optional direction '.repeat(300)};
 const subjects=[{kind:'character',subject:{name:'Traveler',description:'Blue coat',identity:{fields:{Hair:'Black'}}}}];
 const result=compileFullFrameVisual({shot,sequence,scene:{},subjects,style,visual,state:'The aperture is open',stateDirection:{composition:'View into opened aperture',foreground:'Open aperture',background:'',framing:'Close view',visibleText:'7',changes:'Aperture opens'},draft:{}});
 assert.match(result.positive,/View into opened aperture/);assert.match(result.positive,/Open aperture/);assert.match(result.positive,/Visible text: 7/);assert.match(result.positive,/Blue coat/);assert.match(result.positive,/Illustrated/);
 assert.doesNotMatch(result.positive,/Closed aperture|Empty hall|Old wide framing|Old camera|Visible text: 3/);
 assert.ok(result.compiler.overrides.includes('foreground'));assert.deepEqual(result.compiler.requiredOmissions,[]);
});

test('V5 preflight reports observed provider usage without estimating missing tokens',async t=>{
 const h=await harness(t);
 const record=(id,usage)=>h.store.run('INSERT INTO creative_jobs VALUES (?,?,?,?,?,?,?,?,?,?,?)',id,h.id,'plan',null,'completed','Draft saved','{}',JSON.stringify({usage}),Date.now(),Date.now(),null);
 record('usage-fixture-1',{input:123,output:45,reasoning:null});record('usage-fixture-2',{input:null,output:5,reasoning:0});
 const usage=h.sequences.inspect(h.id).preflight.resourceUsage;
 assert.equal(usage.imageSamples,0);assert.equal(usage.imageSeconds,0);
 assert.deepEqual(usage.aiByProcess.plan,{jobs:2,input:123,output:50,reasoning:0,inputSamples:1,outputSamples:2,reasoningSamples:1});
});

test('project conditioning is opt-in, validated and keeps existing automatic defaults',()=>{
 const defaults=settingsInput(configDefault);
 assert.equal(defaults.generation.referenceConditioning,null);
 assert.equal(defaults.generation.checkpoint,null);
 const input={kind:'character',weight:.75,framing:'Wide shot'};
 const automatic=shotReferenceConditioning(input);
 assert.deepEqual(shotReferenceConditioning({...input,override:null}),automatic);
 assert.equal(automatic.weight,.30);assert.equal(automatic.startAt,.25);assert.equal(automatic.endAt,.85);
 const override={weight:.55,startAt:.1,endAt:.9};
 const saved=settingsInput({...configDefault,generation:{checkpoint:'sdxl',referenceConditioning:override}});
 assert.equal(saved.generation.checkpoint,'sdxl');
 assert.deepEqual(saved.generation.referenceConditioning,override);
 const actual=shotReferenceConditioning({...input,override:saved.generation.referenceConditioning});
 for(const k of Object.keys(override))assert.equal(actual[k],override[k]);
 for(const invalid of [{weight:2,startAt:.1,endAt:.9},{weight:.5,startAt:.9,endAt:.1},{weight:.5,startAt:-1,endAt:.9}])
   assert.throws(()=>settingsInput({...configDefault,generation:{referenceConditioning:invalid}}),/Reference conditioning/);
});
test('complete-shot prompt puts subject and action first, retains authored visual facts and reports character counts',async t=>{
 const {compileFullFrameVisual,formatCheckpointPrompt,promptBudgetEvidence}=await import('../app/server/sequence/visual-spec.mjs');
 const state='Mara raises a brass key';
 const input={shot:{fields:{Framing:'Medium close-up',Lighting:'Amber lamp'},camera:'Static'},sequence:{method:'static',description:state,continuity:'Same blue coat',negative:''},scene:{},subjects:[{kind:'character',subject:{name:'Mara',description:'Young woman',identity:{id:'mara',fields:{Hair:'Black hair',Clothing:'Blue coat'}}}}],style:{'Color palette':'Muted blue'},visual:{renderingStyle:'Illustrated',visualTheme:'Quiet suspense'},state:'',stateDirection:{visibleSubjectIds:['mara']},draft:{}};
 const before=compileFullFrameVisual({...input,previousBudget:true}),after=compileFullFrameVisual(input);
 assert.match(after.positive,/^Visible subjects: Mara, Current visual state: Mara raises a brass key/);
 assert.match(after.positive,/^Visible subjects: Mara, Current visual state: Mara raises a brass key/);
 for(const fact of [state,'Medium close-up','Amber lamp','Same blue coat','Black hair','Blue coat','Muted blue','Quiet suspense','Illustrated'])assert.ok(after.positive.includes(fact),fact);
 assert.equal(after.negative,before.negative);
 assert.ok(after.positive.length<before.positive.length);
 assert.equal(after.compiler.requiredOmissions.length,0);
 assert.equal(promptBudgetEvidence(after.positive,after.negative).tokenizer,'unavailable');
 assert.ok(formatCheckpointPrompt(after.positive,{model:'animagine',renderingStyle:'Anime',prioritizeSubject:true}).positive.startsWith('Visible subjects: Mara'));
 t.diagnostic('Positive prompt characters: '+before.positive.length+' → '+after.positive.length+' (synthetic fixture; exact tokenizer unverified)');
});
