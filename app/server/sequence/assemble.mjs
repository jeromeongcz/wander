import {interactionRoutes} from '../../shared/worlds/interaction-routes.mjs';
import {sceneCollisionWarnings} from '../../shared/worlds/scene-collisions.mjs';
import {worldMotionWarnings} from '../../shared/worlds/collision.mjs';
import {townShot} from '../../shared/worlds/spots.mjs';
import {placeWorldStages,placementModels,suppliedPlateModel} from '../../shared/worlds/anchors.mjs';
import {builtInWorlds} from '../../shared/worlds/world.mjs';
import {worldRoutes} from '../../shared/worlds/navigation.mjs';
import {townStand} from '../../shared/worlds/stage-frame.mjs';
import {layout3d} from '../../shared/stick3d/layout.mjs';
import {cleanMovements} from '../../shared/stick/movements.mjs';
import {aimAtNamed} from '../../shared/stick/aim.mjs';
import {hairsOf,headsOf} from '../../shared/stick/designs.mjs';
import {castHints,peopleOf} from '../../shared/stick/hints.mjs';
import {peopleInShots} from '../../shared/stick/shot-people.mjs';
import {isBook} from '../../shared/stick/treatment.mjs';
import {onVideo} from '../../shared/stick/phone-sides.mjs';
import {portraitLinks} from '../../shared/stick/portraits.mjs';
import {strangersFor} from '../../shared/stick/strangers.mjs';
import {tablesOf} from '../../shared/stick/tables.mjs';
import {cinematic,drawsPeople,isPainted} from '../../shared/stick/build.mjs';
import {resolveInserts,resolveProps} from '../../shared/stick/props.mjs';
import {inSisterRoom} from './sister-room.mjs';
import {visibleMaskRange} from './mask-timing.mjs';
import {fullFrameCompositionIssue,hasBackgroundCoverage,sequenceCameraCapability} from '../../shared/production-capabilities.ts';
import {effectKind} from '../../shared/sequence-readiness.ts';
import {poseDurations} from '../../shared/image-generation-v2.ts';
import {assembleShots} from './playback.mjs';
import {CreativeError} from '../creative/providers.mjs';
import {actionOccurrences} from '../creative/actions.mjs';
import {evaluateMotionCoverage} from '../../shared/motion-coverage.ts';
import {actionStateLabels,scheduleActionOccurrence} from '../../shared/action-playback.ts';
import {motionEffectById} from '../../shared/motion-effects.ts';
const fail=text=>{throw new CreativeError(409,text);};
const entity=s=>['character','expression','face','mouth','object'].includes(s.kind);
const effect=(s,intensity)=>{
  const kind=effectKind(s);
  if(!kind)fail('No local procedural implementation for '+s.name+'. Supply a static or frame sequence instead.');
  return {kind,start:s.start,end:s.end,intensity:.7*intensity};
};
const mainMove=(t,m)=>t.toLowerCase().includes(m);
export function compileShots(draft,plan,frames,{sceneId,shotId,allowAudio=false,adjustments=new Map(),attachments=new Map(),fps=30,clipShotIds=new Set(),visualEffects=[],style=cinematic,world3d=null,town=null,castNotes={},roomOf=()=>null}={}){
  // The drawings are only read here. They are most of a long plan, and this runs once for every shot, so they are not copied.
  const {stickDesigns,...plain}=draft,source={...structuredClone(plain),stickDesigns};
  // Retain preceding scenes for continuity of loop phase. Validate only the chosen shots as blockers for scene-by-scene work.
  const selected=new Set(source.scenes.flatMap(s=>(s.production?.shots??[]).filter(q=>(!sceneId||s.production.id===sceneId)&&(!shotId||q.id===shotId)).map(q=>q.id)));
  if(!selected.size)fail('Select a valid shot or scene.');
  const perSeq=new Map(plan.sequences.map(r=>[r.sequenceId,r])), prepared={},config=new Map();
  for(const scene of source.scenes){
    for(const shot of scene.production.shots){
      const layers=(shot.sequences??[]).map(s=>{
        const a=adjustments.get(s.id);
        return a?.start===undefined?s:{...s,start:a.start,end:a.end};
      }),ready=selected.has(shot.id);
      // Phase 8: a shot whose picture is an approved clip does not need its native artwork to be ready.
      const clipShot=clipShotIds.has(shot.id);
      if(ready&&!clipShot&&!shot.stage&&!hasBackgroundCoverage(shot.seconds,layers))
        fail('Add a complete shot image or background sequence covering the entire shot: '+shot.title+'.');
      const compositionIssue=fullFrameCompositionIssue(layers);
      if(ready&&compositionIssue)fail(compositionIssue);
      const missingMotion=ready?(shot.motionIntents??[]).find(intent=>intent.importance==='required'&&evaluateMotionCoverage(intent,layers,fps,false,{seconds:shot.seconds,subjects:[...(shot.characterIds??[]),...(shot.objectIds??[]),source.environments?.find(e=>e.name===scene.environment)?.identity?.id].filter(Boolean)}).coverage!=='covered'):null;
      if(ready&&!clipShot&&missingMotion)fail('Required movement is not covered by scheduled visual states or actions: '+missingMotion.visible+'.');
      const cast=layers.filter(entity).filter(s=>s.kind==='character'||s.kind==='object');
      const ids=[...new Set(cast.filter(s=>s.kind==='character').map(s=>s.subjectId))];
      const camera=layers.find(s=>s.kind==='camera'&&s.method==='procedural');
      if(ready&&!shot.stage&&!camera&&sequenceCameraCapability(shot.camera).state==='unsupported')
        fail('No local camera implementation is available for '+shot.camera+'. Preserve the direction and choose an executable camera treatment before animation.');
      const camText=[camera?.action,shot.camera].filter(Boolean).join(' '), amount=adjustments.get(camera?.id)?.intensity??1;
      const close=/close.up|upper.body/i.test(shot.fields.Framing??'');
      if(ready&&layers.filter(s=>s.kind==='camera').length>1)fail('Use one camera sequence per supported shot: '+shot.title+'.');
      const panMove=/\b(?:pan|track|tracking|parallax|drift)\b/i.test(camText),tiltMove=/\btilt\b/i.test(camText);
      const panDirection=/\bleft\b/i.test(camera?.action??'')?-1:/\bright\b/i.test(camera?.action??'')?1:1;
      const tiltDirection=/\bup\b/i.test(camera?.action??'')?-1:/\bdown\b/i.test(camera?.action??'')?1:1;
      const pullBack=/\b(?:pull(?:[- ]?(?:back|out))?|zoom\s*out|dolly\s*out|withdraw|back\s*away)\b/i.test(camText);
      const pushIn=/\b(?:push(?:[- ]?in)?|zoom\s*in|dolly\s*in|approach)\b/i.test(camText);
      const cinematic=/\bcinematic\b/i.test(camText);
      let zoom=0;
      if(pullBack)zoom=-.08*amount;
      else if(pushIn||/\b(?:zoom|dolly)\b/i.test(camText))zoom=.12*amount;
      else if(cinematic)zoom=.065*amount;
      const cam={pan:panMove?(panDirection===-1?-.09:.09)*amount:0,tilt:tiltMove?(tiltDirection===-1?-.065:.065)*amount:0,
        zoom,
        shake:mainMove(camText,'shake')?.005*amount:0,focus:/\bfocus\b/i.test(camText)?.8*amount:0,start:camera?.start??0,end:camera?.end??shot.seconds};
      // Optional execution-only camera override; authored camera direction remains untouched.
      const cameraOverride=adjustments.get(camera?.id)?.camera;
      if(cameraOverride)Object.assign(cam,cameraOverride);
      const effects=[];
      for(const saved of visualEffects.filter(row=>row.shotId===shot.id)){
        const preset=motionEffectById.get(saved.presetId);
        if(!preset)fail('A saved visual effect is no longer supported. Remove it from '+shot.title+' before previewing.');
        if(saved.maskId&&saved.maskStatus!=='approved')fail('A saved subject mask needs fresh approval before it can be rendered in '+shot.title+'.');
        effects.push({renderVersion:2,id:saved.id,presetId:preset.id,kind:preset.kind,start:saved.start,end:saved.end,intensity:saved.intensity,direction:saved.direction,speed:saved.speed,...(saved.motionOptions?{motionOptions:saved.motionOptions}:{}),...(saved.sourceVideoId?{maskVideoId:saved.sourceVideoId}:{}),
          ...(saved.maskFrames?.length?{maskFrames:saved.maskFrames.map(frame=>({src:'/api/assets/'+encodeURIComponent(frame.assetId),at:frame.at,sourceSrc:frame.sourceAssetId}))}:
            saved.maskAssetId?{maskSrc:'/api/assets/'+encodeURIComponent(saved.maskAssetId),maskSourceSrc:saved.sourceAssetId}:{})});
      }
      const actionEvents=[],actionWarnings=[];
      shot.sequences=layers.flatMap(s=>{
        const r=perSeq.get(s.id), adjustment=adjustments.get(s.id), intensity=adjustment?.intensity??1;
        if(s.method==='audio'){
          if(ready&&!allowAudio)fail('Prepare the timed audio before approval.');
          return [s];
        }
        if(s.method==='procedural'){
          if(s.kind==='camera')return [s];
          if(ready)effects.push(effect(s,intensity));
          return [s];
        }
        const sequenceArtwork=r?.assets.length?r.assets:r?.actionRequirements?.flatMap(action=>action.fingerprints??[]).slice(0,1)??[];
        if(r?.method==='unsupported'||!sequenceArtwork.length){
          if(ready&&!clipShot)fail(r?.reason||'Unsupported sequence: '+s.name);
          return [];
        }
        const ordered=sequenceArtwork.map(key=>frames.get(key));
        if(ordered.some(x=>!x)){
          if(ready&&!clipShot)fail('Approve missing artwork for '+s.name+'.');
          return [];
        }
        if(ready&&ordered.length>1&&new Set(ordered.map(x=>x.digest)).size<2)fail('All movement frames are identical for '+s.name+'.');
        const at=ids.indexOf(s.subjectId), index=at<0?Math.floor(Math.max(0,ids.length-1)/2):at;
        const isCharacter=s.kind==='character';
        const fit=s.fullFrame||s.kind==='background'||s.kind==='midground'||s.kind==='foreground'?'cover':isCharacter?(close?'close-up':'subject'):'overlay';
        const walk=/walk|run/i.test(s.action)&&s.method==='frames';
        const right=!/leftward|toward the left|move left|walk left|run left/i.test(s.action);
        const baseDuration=s.method==='static'?(s.end-s.start)*(s.fullFrame?1:s.speed):
          s.loop?1/8:(s.end-s.start)*(s.fullFrame?1:s.speed)/ordered.length;
        const attach=attachments.get(s.id);
        const durations=poseDurations(s.fullFrame?s.poses:[...new Set(s.poses)],ordered.length,s.start,s.end);
        const e={...(attach?{attach,z:35}:{}),frames:ordered.map((f,i)=>({src:f.assetId,crop:f.geometry,digest:f.digest,duration:durations?durations[i]*(s.fullFrame?1:s.speed):baseDuration})),
          index,count:Math.max(1,ids.length),fit,zoom:isCharacter?(close?1.36:.69):.31,
          scroll:fit==='cover'&&/scroll|parallax|track/i.test(s.action)?(s.kind==='foreground'?.15:s.kind==='midground'?.085:.038)*(/right/i.test(s.action)?-1:1):0,
          travel:walk?(right?1:-1)*.12*intensity:0};
        const actionStateFrames=[],actionTransitions=[];
        for(const action of s.actions??[]){
          const requirement=r?.actionRequirements?.find(x=>x.actionId===action.id);
          if(requirement?.capabilityStatus==='unsupported'&&ready)fail(requirement.reason||'This action requires an unsupported movement capability.');
          if(!['character','object'].includes(action.category)||(action.productionMethod??s.method)!=='frames')continue;
          if(!requirement?.fingerprints?.length)continue;
          const labels=actionStateLabels(action),stateAssets=requirement.fingerprints.map(key=>frames.get(key));
          if(ready&&stateAssets.length>1&&stateAssets.every(Boolean)&&new Set(stateAssets.map(x=>x.digest)).size<2)
            fail('All visual states are identical for '+action.name+'. Prepare distinct action artwork.');
          if(stateAssets.length!==labels.length||stateAssets.some(x=>!x)){
            if(ready)fail('Approve every action state for '+action.name+' before approving this shot.');
            continue;
          }
          for(const occurrence of actionOccurrences(s)){
            if(occurrence.actionId!==action.id)continue;
            if(occurrence.type==='event'){
              actionEvents.push({actionId:action.id,eventKind:occurrence.eventKind,atMs:occurrence.atMs,cycle:occurrence.cycle,name:action.name});
              continue;
            }
            const scheduled=scheduleActionOccurrence(action,occurrence,fps);
            actionWarnings.push(...scheduled.warnings.map(x=>({actionId:x.actionId,state:x.state,fps:x.fps,detail:x.detail})));
            for(const state of scheduled.states){
              const f=stateAssets[state.assetIndex];
              if(!f)continue;
              const anchor=action.visualStates?.[state.assetIndex]?.anchor;
              const preparedFrame={src:f.assetId,crop:f.geometry,digest:f.digest,duration:Math.max(1/fps,(state.endFrame-state.startFrame)/fps),...(anchor?{anchor}:{})};
              // The base character frame index supplies a stable manual/landmark anchor for attached props.
              const anchorIndex=Math.min(ordered.length-1,Math.max(0,Math.floor((state.startFrame-scheduled.startFrame)/Math.max(1,scheduled.endFrame-scheduled.startFrame)*ordered.length)));
              actionStateFrames.push({startFrame:state.startFrame,endFrame:state.endFrame,frame:preparedFrame,anchorIndex,state:state.state,actionId:action.id});
            }
            for(const t of scheduled.transitions){
              const from=stateAssets[t.fromIndex],to=stateAssets[t.toIndex];
              if(!from||!to)continue;
              const sameCrop=(a,b)=>['x','y','width','height','w','h'].every(k=>Math.abs((a?.[k]??0)-(b?.[k]??0))<1e-6);
              // Missing alignment or changing crop bounds are ambiguous; use a cut to avoid ghosting.
              const fa=action.visualStates?.[t.fromIndex]?.anchor,ta=action.visualStates?.[t.toIndex]?.anchor;
              const compatible=from.alpha===to.alpha&&!!action.guidance?.alignment&&sameCrop(from.geometry,to.geometry)&&
                fa?.x===ta?.x&&fa?.y===ta?.y&&fa?.contactX===ta?.contactX&&fa?.contactY===ta?.contactY;
              if(compatible)actionTransitions.push({startFrame:t.startFrame,frames:t.frames,from:{src:from.assetId,crop:from.geometry,digest:from.digest,duration:t.frames/fps,...(fa?{anchor:fa}:{})},to:{src:to.assetId,crop:to.geometry,digest:to.digest,duration:t.frames/fps,...(ta?{anchor:ta}:{})},easing:t.easing,fromAnchorIndex:0,toAnchorIndex:0,actionId:action.id});
            }
          }
        }
        for(const combined of plan.combinedRequirements??[]){
          if(combined.shotId!==shot.id||combined.sequenceId!==s.id)continue;
          const frame=frames.get(combined.fingerprint);
          if(!frame){if(ready)fail('Approve the combined pose artwork for overlapping actions before approving this shot.');continue;}
          for(const span of combined.spans??[]){
            const anchorIndex=Math.min(ordered.length-1,Math.max(0,Math.floor((span.startFrame+span.endFrame)/2/Math.max(1,shot.seconds*fps)*ordered.length)));
            actionStateFrames.push({startFrame:span.startFrame,endFrame:span.endFrame,frame:{src:frame.assetId,crop:frame.geometry,digest:frame.digest,duration:(span.endFrame-span.startFrame)/fps},anchorIndex,state:combined.states.map(x=>x.channel+': '+x.state).join(' + '),priority:1});
          }
        }
        if(actionStateFrames.length)e.actionSchedule={fps,states:actionStateFrames,transitions:actionTransitions};
        prepared[s.id]=e;
        return [{...s,speed:s.fullFrame?1:s.method==='static'?s.speed:s.speed*(adjustment?.speed??1),hold:s.fullFrame||s.method==='static'||s.hold}];
      });
      config.set(shot.id,{cam,effects,actionEvents,actionWarnings,sceneId:scene.production.id,title:shot.title,transition:shot.fields.Transition||scene.transition});
    }
  }
  const timeline=assembleShots(source,prepared,{fps});
  // What a stage-drawn shot needs on its own: only the designs it uses, and the shot before it for transitions.
  const sceneOf=new Map(source.scenes.flatMap(scene=>scene.production.shots.map(q=>[q.id,scene]))),shots=source.scenes.flatMap(scene=>scene.production.shots),all=source.stickDesigns??{},cast=(source.characters??[]).map(c=>c.identity?.id),described=castNotes.described??=castHints(source.characters),people=drawsPeople(style)?castNotes.people??=peopleOf(style,source.characters):null;
  // In the 3D styles the face and the clothes follow the shot.
  const inShots=people&&isBook(style)?castNotes.shots??=peopleInShots({style,scenes:source.scenes,characters:source.characters??[],people}):null;
  // The place the shot is really in, by name, and the story's own words about how busy it is.
  const strangersIn=shot=>{const scene=sceneOf.get(shot.id);return strangersFor((all.models??[]).find(m=>m.id===shot.stage.place)?.name??scene?.environment,shot.title,shot.fields?.Objective,scene?.beat);};
  // Every place has a table of its own; the scene's place is meant when a shot names none.
  const places=isPainted(style)?tablesOf(source.environments):null,tableAt=shot=>places?.get(shot.stage.place)??places?.get('place-'+source.environments?.find(e=>e.name===sceneOf.get(shot.id)?.environment)?.identity?.id);
  const names=new Map((source.characters??[]).map(c=>[c.identity?.id,c.name]));
  // A saved close picture of the wrong person is put right. Where the same person would be shown, nothing changes, so the shot keeps its approval.
  const aimed=stage=>{
    if(!['close','shoulder'].includes(stage.shot))return stage;
    const right=aimAtNamed(stage,names),shown=s=>s.actors?.some(a=>a.id===s.focus)?s.focus:s.actors?.[0]?.id;
    return shown(right)!==shown(stage)||right.over!==stage.over?right:stage;
  };
  const portraits=portraitLinks(source);
  const townWorld=town&&(town.world??builtInWorlds.find(w=>w.id===town.id)?.world);
  const worldPlaces=townWorld?shots.map((shot,i)=>({id:shot.id,seconds:shot.seconds,stage:shot.stage,world:townWorld,spot:townShot(shots,i,sceneOf,town)?.at})):[];
  const placementNames=placementModels(all.models,source.props??[]);
  const placements=addMovementContinuity(worldPlaces,placeWorldStages(worldPlaces,placementNames));
  if(townWorld)for(const entry of worldPlaces){
    if(!selected.has(entry.id)||!entry.spot||!entry.stage)continue;
    const here={at:entry.spot,placement:placements.get(entry.id)},layout=layout3d(entry.stage),
      plan=interactionRoutes(townWorld,here,entry.stage,layout,townStand),
      nav=worldRoutes(townWorld,here,entry.stage,layout,townStand),
      warnings=[...(here.placement?.furniture?.warnings??[]),...plan.warnings,...nav.warnings,...worldMotionWarnings(townWorld,here,entry.stage,layout,townStand,nav,plan),...sceneCollisionWarnings(townWorld,here,entry.stage,layout,townStand,nav,plan,all.models,entry.seconds)];
    if(warnings.length)fail(warnings.join(' '));
  }
  if(townWorld)for(const [i,shot] of shots.entries()){
    if(!selected.has(shot.id)||!shot.stage?.actions?.some(a=>a.worldTarget))continue;
    const here=townShot(shots,i,sceneOf,town);
    if(!here)fail(shot.title+': choose a 3D world place for its movement targets.');
    const plan=worldRoutes(townWorld,{...town,...here},shot.stage,layout3d(shot.stage),townStand);
    if(plan.warnings.length)fail(shot.title+': '+plan.warnings.join(' '));
  }
  const portraitFamilies=Object.fromEntries((town?.households??[]).filter(h=>h.houseId).map(h=>[
    h.houseId,h.members.flatMap(name=>(source.characters??[]).filter(c=>c.name===name&&c.identity?.id).map(c=>c.identity.id))
  ]));
  const stickOf=shot=>{
    const here=town&&townShot(shots,shots.indexOf(shot),sceneOf,town,(source.characters??[]).map(c=>({id:c.identity?.id,name:c.name})),all.models);
    const stage=aimed(shot.stage),// Whoever is on a video call is drawn too.
      actors=new Set([...(stage.actors??[]).map(a=>a.id),...(here?.ride?[here.ride.actor]:[]),...(stage.props??[]).filter(p=>p.side==='video').flatMap(p=>Object.values(onVideo(p,stage.actors,cast,stage.actions)))]),used=new Set([...[...(stage.objects??[]),...resolveProps(stage.props??[],all.models).props].map(o=>o.model),stage.place,...resolveInserts(stage.inserts,all.models).map(i=>i.model)]);
    if(here)for(const family of Object.values(portraitFamilies))for(const person of family)actors.add(person);
    for(const [model,people] of Object.entries(portraits))if(used.has(model))for(const person of people)actors.add(person);
    // Only for someone on screen with no design or chosen look, so every other shot keeps its approval.
    const hints=Object.fromEntries([...actors].filter(id=>!people&&described[id]&&all.looks?.[id]===undefined&&!all.characters?.some(c=>c.id===id)).map(id=>[id,described[id]]));
    const placement=placements.get(shot.id);
    const supplied=(stage.props??[]).flatMap(p=>{
      const bound=placement?.bindings[p.instance??p.model];
      return bound?.providedId&&!(all.models??[]).some(m=>m.id===p.model)
        ?[suppliedPlateModel(p.model,placementNames.find(m=>m.id===p.model)?.name??'Plate')]:[];
    });
    return inSisterRoom({stage,style,...(world3d?{world3d}:{}),...(here?{town:{id:town.id,...here,placement:placements.get(shot.id),portraitFamilies,revision:town.revision,...(Object.keys(town.designs??{}).length?{designs:town.designs}:{}),...(town.world?{world:town.world}:{})}}:{}),designs:{cast,...(Object.keys(portraits).length?{portraits}:{}),...(Object.keys(hints).length?{hints}:{}),...(people?{people:Object.fromEntries([...actors].filter(id=>people[id]).map(id=>[id,inShots?.get(shot.id)?.[id]??people[id]]))}:{}),...(isPainted(style)&&!stage.crowd&&strangersIn(shot)?{strangers:strangersIn(shot)}:{}),looks:all.looks??{},...(tableAt(shot)?{table:tableAt(shot)}:{}),...(people?{...headsOf(all.heads,actors),...hairsOf(all.hairs,actors)}:{}),characters:(all.characters??[]).filter(c=>actors.has(c.id)),models:[...(all.models??[]).filter(m=>used.has(m.id)),...supplied],movements:cleanMovements(all.movements),effects:all.effects??[]}},all.picks,roomOf);
  };
  const stick=id=>{
    const at=shots.findIndex(s=>s.id===id),shot=shots[at],before=shots[at-1];
    if(!shot?.stage)return {};
    return {stick:{...stickOf(shot),...(before?.stage?{previous:{...stickOf(before),seconds:before.seconds}}:{})}};
  };
  return timeline.filter(q=>selected.has(q.id)).map(q=>{
    const spec=config.get(q.id);
    for(const effect of spec.effects){
      if(!effect.motionOptions||!effect.maskSourceSrc)continue;
      const range=visibleMaskRange(q,effect.maskSourceSrc,fps);
      if(!range||effect.start<range.start-1e-6||effect.end>range.end+1e-6)
        fail('Subject motion no longer matches the displayed still in '+spec.title+'. Remove it and apply it again.');
    }
    const actionEvents=spec.actionEvents??[];
    return {...q,title:spec.title,sceneId:spec.sceneId,transition:spec.transition,camera:spec.cam,effects:spec.effects,
      actionEvents:actionEvents.sort((a,b)=>a.atMs-b.atMs),actionWarnings:spec.actionWarnings??[],...stick(q.id)};
  });
}
import {addMovementContinuity} from '../../shared/worlds/movement-stages.mjs';
