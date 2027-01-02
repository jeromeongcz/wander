import {renderingStyles} from '../../shared/rendering-styles.ts';
import {directorTargets,storyDirectorTargets,audioDirectorTargets,applyAudioDirector,outputDirectorTargets} from '../creative/director-workflow.mjs';
import { next, uuid, idRoute, jsonBody, reply } from '../http.mjs';

/** Scene production, Create with AI, and creative planning. Answers the request, or returns `next` when the address is not one of these. */
export async function sequenceRoutes({req,res,url,p,method},{sequences,publish,receive,autopilot,autoMusic,teaserPick,creative,shotLook,artworkReview}){
  // Phase 3C: a shot's picture is an approved full-shot video (server side; the activation control waits for Phase 8 preview).
  // Phase 8 continuity: the boundaries of a shot's media, with review notes from the plan.
  const shotContinuity=new RegExp(`^/api/projects/(${uuid})/shots/([A-Za-z0-9_.:-]{1,160})/continuity$`).exec(p);
  if(shotContinuity&&method==='GET')return reply(res,200,sequences.continuityNotes(shotContinuity[1],shotContinuity[2]));
  // Phase 8 intervals: approved clips that own a keyframe's or the opening's interval of a shot.
  const shotIntervals=new RegExp(`^/api/projects/(${uuid})/shots/([A-Za-z0-9_.:-]{1,160})/source-intervals(/remove)?$`).exec(p);
  if(shotIntervals){
    const [,projectId,shotId,remove]=shotIntervals;
    if(method==='GET'&&!remove)return reply(res,200,{shotId,intervals:sequences.shotIntervals(projectId,shotId)});
    if(method==='POST'&&remove){const body=await jsonBody(req,2_000);const out=sequences.deactivateShotInterval(projectId,shotId,String(body?.candidateId??''));publish();return reply(res,200,out);}
    if(method==='POST'){const body=await jsonBody(req,2_000);const out=sequences.activateShotInterval(projectId,shotId,String(body?.candidateId??''),{replaceCoverage:body?.replaceCoverage===true});publish();return reply(res,200,out);}
  }
  const shotVideo=new RegExp(`^/api/projects/(${uuid})/shots/([A-Za-z0-9_.:-]{1,160})/source-video(/remove)?$`).exec(p);
  if(shotVideo){
    const [,projectId,shotId,remove]=shotVideo;
    if(method==='GET'&&!remove)return reply(res,200,sequences.shotVideo(projectId,shotId));
    if(method==='POST'&&remove){const removed=sequences.deactivateShotVideo(projectId,shotId);publish();return reply(res,200,removed);}
    if(method==='POST'&&!remove){const body=await jsonBody(req,2_000);const active=sequences.activateShotVideo(projectId,shotId,String(body?.candidateId??''),{replaceCoverage:body?.replaceCoverage===true});publish();return reply(res,200,active);}
  }
  const seqPrompt=idRoute('projects','/sequences/prompt/([0-9a-f]{32})').exec(p);
  if(method==='GET'&&seqPrompt)return reply(res,200,sequences.externalFramePrompt(seqPrompt[1],seqPrompt[2],url.searchParams.get('profile')??'universal'));
  const seqVideoPrompt=idRoute('projects','/sequences/video-prompt/([0-9a-f]{32})').exec(p);
  if(method==='GET'&&seqVideoPrompt)return reply(res,200,sequences.videoPrompt(seqVideoPrompt[1],seqVideoPrompt[2],url.searchParams.get('coverage'),url.searchParams.get('profile')??'universal-video'));
  const seqReferences=idRoute('projects','/sequences/references/([0-9a-f]{32})').exec(p);
  if(method==='GET'&&seqReferences)return reply(res,200,sequences.pictureReferences(seqReferences[1],seqReferences[2]));
  const seqImport=idRoute('projects','/sequences/import/([0-9a-f]{32})').exec(p);
  if(method==='POST'&&seqImport)return receive(req,res,sequences.frameDestination(seqImport[1],seqImport[2]),url,null,seqImport[2]);
  const seqHistory=idRoute('projects','/sequences/history/([0-9a-f]{32})').exec(p);
  if(method==='GET'&&seqHistory)return reply(res,200,sequences.candidateHistory(seqHistory[1],seqHistory[2],url.searchParams.get('before'),url.searchParams.getAll('skip')));
  const seqCompose=idRoute('projects','/sequences/composition').exec(p);
  if(method==='GET'&&seqCompose)return reply(res,200,sequences.composition(seqCompose[1],{fps:url.searchParams.has('fps')?Number(url.searchParams.get('fps')):undefined}));
  if(method==='POST'&&seqCompose)return reply(res,200,sequences.saveComposition(seqCompose[1],await jsonBody(req,160_000)));
  const videoCharacters=idRoute('projects','/sequences/video-characters').exec(p);
  if(method==='GET'&&videoCharacters)return reply(res,200,sequences.videoCharacters.read(videoCharacters[1]));
  if(method==='POST'&&videoCharacters)return reply(res,200,sequences.videoCharacters.save(videoCharacters[1],await jsonBody(req,48_000)));
  const director=idRoute('projects','/director/(targets|propose|edit|style|output|story|prop|references)').exec(p);
  if(director){
    const id=director[1],op=director[2],c=creative.read(id),project=creative.directorBrief(id);
    const output=c.config.autopilot?.output??{resolution:'1080p',captions:c.config.captions?'embedded':'off'};
    const targets=()=>{
      let audio=[];
      try{audio=audioDirectorTargets(sequences.inspect(id));}catch{/* Audio is available after scene planning. */}
      return [...storyDirectorTargets(project),...directorTargets(c.draft),...audio,...outputDirectorTargets(output)];
    };
    const storyChange=(target,value,apply=false)=>creative.directorStory(id,{version:c.version,apply,story:{
      title:project.title,premise:project.premise,format:project.format,genre:c.config.genre[0],language:c.config.language,
      duration:c.config.duration,autoLength:!!c.config.autoLength,artChoice:c.config.autopilot?.artChoice??c.config.renderingStyle,
      [target.field]:value}});
    const preview=(target,value)=>{
      if(!target)throw Object.assign(new Error('The selection changed. Reload it first.'),{status:409});
      if(target.kind==='story'){
        if(typeof value!=='string'||value.length>(target.field==='title'?100:4000))throw Object.assign(new Error('Enter a valid story change.'),{status:400});
        return {...storyChange(target,value),target};
      }
      if(target.kind==='audio'||target.kind==='output'){
        if(typeof value!=='string'||value.length>1200||value.includes('\0')||target.choices&&!target.choices.includes(value))
          throw Object.assign(new Error('Choose a valid replacement.'),{status:400});
        return {version:c.version,target,affected:target.affected??[]};
      }
      return creative.directorEdit(id,{version:c.version,targetId:target.id,value});
    };
    if(method==='GET'&&op==='targets')return reply(res,200,{version:c.version,targets:targets()});
    if(method==='POST'){
      const body=await jsonBody(req,42_000);
      if(autopilot.running(id))throw Object.assign(new Error('Pause Autopilot before applying or requesting a change.'),{status:409});
      if(op==='style'){
        if(body.version!==c.version)throw Object.assign(new Error('The story already changed. Reload it first.'),{status:409});
        if(c.config.mode==='Manual')throw Object.assign(new Error('Manual mode does not send AI requests.'),{status:409});
        const schema={type:'object',additionalProperties:false,required:['style'],properties:{style:{type:'string',enum:[...renderingStyles]}}};
        const result=await creative.askOnce('direction','Choose the best supported cartoon artwork style for this story. Return one exact style name.\n'+JSON.stringify({styles:renderingStyles,brief:body.brief?.slice?.(0,40000)??''}),schema);
        if(!renderingStyles.includes(result?.style))throw Object.assign(new Error('The AI returned an unsupported style.'),{status:502});
        const saved=creative.resolveDirectorStyle(id,{version:c.version,style:result.style});
        return reply(res,200,{version:saved.version,style:result.style});
      }
      if(op==='references')return reply(res,200,creative.directorReferences(id,body));
      if(op==='prop')return reply(res,200,creative.directorProp(id,body));
      if(op==='output')return reply(res,200,creative.directorOutput(id,body));
      if(op==='story')return reply(res,200,creative.directorStory(id,body));
      if(op==='edit'){
        if(body.version!==c.version)throw Object.assign(new Error('The project changed. Reload before editing.'),{status:409});
        if(body.changes)return reply(res,200,creative.directorEdit(id,body));
        const target=targets().find(t=>t.id===body.targetId),p=preview(target,body.value);
        if(body.apply!==true)return reply(res,200,p);
        if(target.kind==='audio'||target.kind==='output'||target.kind==='story'){
          if(body.before!==target.value)throw Object.assign(new Error('This setting changed. Review it again.'),{status:409});
          if(target.kind==='story')return reply(res,200,storyChange(target,body.value,true));
          if(target.kind==='audio')return reply(res,200,applyAudioDirector(sequences,id,target,body.value));
          return reply(res,200,creative.directorOutput(id,{version:c.version,output:{...output,[target.field]:body.value}}));
        }
        return reply(res,200,creative.directorEdit(id,body));
      }
      if(op==='propose'){
        if(c.config.mode==='Manual')throw Object.assign(new Error('Manual mode does not send AI requests.'),{status:409});
        const all=targets(),selected=all.find(t=>t.id===body.targetId);
        if(body.version!==c.version||!selected)throw Object.assign(new Error('The selection changed. Reload it first.'),{status:409});
        if(typeof body.instruction!=='string'||!body.instruction.trim()||body.instruction.length>1200)throw Object.assign(new Error('Enter an instruction of up to 1,200 characters.'),{status:400});
        if(body.shotId&&body.shotId!==selected.shotId)throw Object.assign(new Error('The selected shot changed. Review it again.'),{status:409});
        const candidates=body.autoSelect===true?all.filter(t=>t.tab===body.tab||body.tab==='Video'&&(t.tab==='Storyboard'||t.tab==='Video')||body.tab==='Storyboard'&&t.tab==='Video')
          .filter(t=>body.shotId?t.shotId===body.shotId:!t.sceneId||t.kind==='audio'&&t.field!=='delivery'||t.sceneId===body.sceneId).slice(0,150):[selected];
        if(!candidates.some(t=>t.id===selected.id))candidates.unshift(selected);
        const schema={type:'object',additionalProperties:false,required:['targetId','value','summary'],properties:{
          targetId:{type:'string',enum:candidates.map(t=>t.id)},value:{type:'string'},summary:{type:'string'}}};
        const result=await creative.askOnce('corrections','You are the director of an animated story. Choose the field that best matches the instruction and revise only that field. Preserve other facts. Return a replacement value and short explanation. For choices return an exact allowed value. For pronunciation use one word = pronunciation per line.\n'+JSON.stringify({title:c.draft?.title,sceneId:body.sceneId,selection:selected.id,instruction:body.instruction,targets:candidates.map(({id,label,value,choices})=>({id,label,value,choices}))}),schema,{confirmLimit:body.confirmLimit===true});
        if(typeof result?.summary!=='string'||result.summary.length>1000)throw Object.assign(new Error('The AI returned an invalid proposal.'),{status:502});
        const target=candidates.find(t=>t.id===result.targetId),proposal=preview(target,result.value);
        return reply(res,200,{...proposal,value:result.value,summary:result.summary});
      }
    }
  }
  const reviewPlan=idRoute('projects','/autopilot/review').exec(p);
  if(reviewPlan&&method==='GET')return reply(res,200,autopilot.review(reviewPlan[1]));
  const autoRoute=idRoute('projects','/autopilot(/cancel|/pause|/recreate|/made)?').exec(p);
  if(autoRoute?.[2]==='/made'&&method==='GET')return reply(res,200,autopilot.made(autoRoute[1]));
  if(autoRoute&&method==='GET'&&(!autoRoute[2]||autoRoute[2]==='/recreate'))return reply(res,200,autopilot.estimate(autoRoute[1],!!autoRoute[2]));
  if(autoRoute?.[2]==='/recreate'&&method==='POST')return reply(res,202,autopilot.recreate(autoRoute[1],await jsonBody(req,1_000)));
  if(autoRoute&&method==='POST'&&autoRoute[2]!=='/made')return autoRoute[2]?reply(res,200,autopilot[autoRoute[2]==='/pause'?'pause':'cancel'](autoRoute[1])):reply(res,202,autopilot.start(autoRoute[1],await jsonBody(req,1_000)));
  if(method==='GET'&&p==='/api/music-tags')return reply(res,200,autoMusic.list());
  const fitRoute=idRoute('projects','/fit-voices').exec(p);
  if(method==='POST'&&fitRoute){await jsonBody(req,1_000);return reply(res,200,await autopilot.fitVoices(fitRoute[1]));}
  const trimRoute=idRoute('projects','/trim-silence').exec(p);
  if(method==='POST'&&trimRoute)return reply(res,200,autopilot.trimSilence(trimRoute[1],{preview:(await jsonBody(req,1_000))?.preview===true}));
  const tagRoute=idRoute('assets','/music').exec(p);
  if(method==='POST'&&tagRoute)return reply(res,200,autoMusic.tag(tagRoute[1],await jsonBody(req,2_000)));
  const videoCheck=idRoute('projects','/video-check').exec(p);
  if(videoCheck&&method==='GET')return reply(res,200,{kept:autopilot.videoCheck.kept(videoCheck[1]),passed:autopilot.videoCheck.passed(videoCheck[1])});
  if(videoCheck&&method==='POST'){
    const b=await jsonBody(req);if(b?.passed===undefined)return reply(res,200,{kept:autopilot.videoCheck.keep(videoCheck[1],b?.kept)});
    autopilot.videoCheck.pass(videoCheck[1],b.passed);return reply(res,200,{passed:true});
  }
  const teaserRoute=idRoute('projects','/teaser(/pick)?').exec(p);
  if(method==='GET'&&teaserRoute&&!teaserRoute[2])return reply(res,200,teaserPick.view(teaserRoute[1]));
  if(method==='POST'&&teaserRoute){const body=await jsonBody(req);if(teaserRoute[2])return reply(res,202,teaserPick.start(teaserRoute[1],body));sequences.setTeaser(teaserRoute[1],{shotId:body.shotId??null,picked:'person'});return reply(res,200,teaserPick.view(teaserRoute[1]));}
  const fixesRoute=idRoute('projects','/shot-fixes(/cancel|/undo)?').exec(p);
  if(fixesRoute&&method==='GET'&&!fixesRoute[2])return reply(res,200,autopilot.fixes.view(fixesRoute[1]));
  if(fixesRoute&&method==='POST'){
    const body=await jsonBody(req,80_000);if(fixesRoute[2]==='/cancel')return reply(res,200,autopilot.fixes.cancel(fixesRoute[1]));
    return fixesRoute[2]?reply(res,200,autopilot.fixes.undo(fixesRoute[1],body)):reply(res,202,autopilot.fixes.start(fixesRoute[1],body));
  }
  const narratorRoute=idRoute('projects','/narrator-sound(/sample)?').exec(p);
  if(narratorRoute&&method==='GET'&&!narratorRoute[2])return reply(res,200,sequences.narratorSound(narratorRoute[1]));
  if(narratorRoute&&method==='POST'){const body=await jsonBody(req,1_000);return reply(res,200,await (narratorRoute[2]?sequences.narratorSample:sequences.setNarratorSound)(narratorRoute[1],body));}
  const photoRoute=new RegExp(`^/api/projects/(${uuid})/reference-photos(?:/(${uuid}))?$`).exec(p);
  if(photoRoute){
    const stop=new AbortController();res.once('close',()=>stop.abort());
    if(method==='GET'&&photoRoute[2]){const {bytes,mime}=await creative.photos.file(photoRoute[1],photoRoute[2],'small',stop.signal);res.writeHead(200,{'content-type':mime,'content-length':bytes.length,'cache-control':'private, max-age=86400','x-content-type-options':'nosniff'});return res.end(bytes);}
    if(method==='GET')return reply(res,200,creative.photos.list(photoRoute[1],url.searchParams.get('target')));
    if(method==='POST'&&!photoRoute[2])return reply(res,200,await creative.photos.search(photoRoute[1],await jsonBody(req,2_000),stop.signal));
  }
  const lookRoute=idRoute('projects','/shot-look').exec(p);
  if(method==='GET'&&lookRoute)return reply(res,200,shotLook.list(lookRoute[1]));
  if(method==='POST'&&lookRoute)return reply(res,202,shotLook.start(lookRoute[1],await jsonBody(req,24_000_000)));
  const reviewRoute=idRoute('projects','/artwork-review').exec(p);
  if(method==='GET'&&reviewRoute)return reply(res,200,url.searchParams.has('saved')?artworkReview.reviews(reviewRoute[1]):artworkReview.list(reviewRoute[1]));
  if(method==='POST'&&reviewRoute)return reply(res,202,artworkReview.start(reviewRoute[1],await jsonBody(req,4_000)));
  const planningBudget=idRoute('projects','/sequences/planning-budget').exec(p);
  if(method==='GET'&&planningBudget)return reply(res,200,sequences.planningBudget(planningBudget[1],{shotId:url.searchParams.get('shotId')||undefined,sceneId:url.searchParams.get('sceneId')||undefined}));
  const effectProposal=idRoute('projects','/sequences/effects/proposals/([0-9a-f-]{36})').exec(p);
  if(method==='GET'&&effectProposal)return reply(res,200,creative.effectProposal(effectProposal[1],effectProposal[2]));
  const effectAction=idRoute('projects','/sequences/effects/(propose|apply|library|remove)').exec(p);
  if(method==='POST'&&effectAction){const body=await jsonBody(req,24_000);const projectId=effectAction[1],action=effectAction[2];
    if(action==='propose')return reply(res,202,creative.suggestEffects(projectId,body));
    if(action==='apply')return reply(res,200,sequences.applyEffectProposal(projectId,body));
    if(action==='library')return reply(res,200,sequences.applyLibraryEffect(projectId,body));
    return reply(res,200,sequences.removeEffect(projectId,body));
  }
  const seqRoute=idRoute('projects','/sequences').exec(p);
  if(method==='GET'&&seqRoute)return reply(res,200,sequences.inspect(seqRoute[1],{fps:url.searchParams.has('fps')?Number(url.searchParams.get('fps')):undefined}));
  const seqAction=idRoute('projects','/sequences/(prepare|approve-frames|audio|audio-restore|audio-accept|audio-discard|audio-fit|narration-words|voice-delivery|voice-audition|voice-profile|cue-direction|fix-timing|source-align|source-windows|source-apply|source-clear|audio-levels|audio-placement|audio-placement-remove|intro-audio|stick-sounds|stick-stage|artwork-style|audio-mix|caption-style|caption-cues|caption-fit|voice|voice-override|voice-upgrade|preview|confirm-shot-motion|approve-shots|approve-all-shots|adjust-motion|attach-layer|landmarks|disable-mouth|production-assets|output-rate|visual-review)').exec(p);
  if(method==='POST'&&seqAction){
    const body=await jsonBody(req,['approve-shots','approve-all-shots'].includes(seqAction[2])?104_000:16_384);
    if(seqAction[2]==='visual-review')return reply(res,200,sequences.saveVisualReview(seqAction[1],body));
    if(seqAction[2]==='production-assets')return reply(res,200,sequences.requiredReferenceList(seqAction[1],body));
    if(seqAction[2]==='confirm-shot-motion')return reply(res,200,sequences.confirmShotMotion(seqAction[1],body));
    if(seqAction[2]==='approve-all-shots')return reply(res,200,sequences.approveAllShots(seqAction[1],body));
    if(seqAction[2]==='approve-shots')return reply(res,200,sequences.approveShots(seqAction[1],body));
    if(seqAction[2]==='output-rate')return reply(res,200,sequences.setOutputRate(seqAction[1],body));
    if(seqAction[2]==='adjust-motion')return reply(res,200,sequences.adjustMotion(seqAction[1],body));
    if(seqAction[2]==='landmarks')return reply(res,202,sequences.analyzeLandmarks(seqAction[1],body));
    if(seqAction[2]==='disable-mouth')return reply(res,200,sequences.disableMouth(seqAction[1],body));
    if(seqAction[2]==='attach-layer')return reply(res,200,sequences.attachLayer(seqAction[1],body));
    if(seqAction[2]==='preview')return reply(res,200,await sequences.play(seqAction[1],body));
    if(seqAction[2]==='caption-style')return reply(res,200,sequences.saveCaptionStyle(seqAction[1],body));
    if(seqAction[2]==='caption-fit')return reply(res,200,sequences.fitCaptions(seqAction[1]));
    if(seqAction[2]==='caption-cues')return reply(res,200,sequences.saveCaptionCues(seqAction[1],body));
    if(seqAction[2]==='voice')return reply(res,200,sequences.setVoice(seqAction[1],body));
    if(seqAction[2]==='voice-override')return reply(res,200,sequences.setVoiceOverride(seqAction[1],body));
    if(seqAction[2]==='voice-upgrade')return reply(res,200,sequences.upgradeVoice(seqAction[1],body));
    if(seqAction[2]==='audio-restore')return reply(res,200,sequences.restoreAudio(seqAction[1],body));
    if(seqAction[2]==='audio-fit'){const out=await sequences.fitAudio(seqAction[1],body);return reply(res,out.total?202:200,out);}
    if(seqAction[2]==='narration-words'){const out=await sequences.narrationWords(seqAction[1],body);return reply(res,out.total?202:200,out);}
    if(seqAction[2]==='fix-timing')return reply(res,202,await sequences.fixTiming(seqAction[1],body));
    if(seqAction[2]==='source-align')return reply(res,202,await sequences.alignSource(seqAction[1],body));
    if(seqAction[2]==='source-windows')return reply(res,200,sequences.saveWindows(seqAction[1],body));
    if(seqAction[2]==='source-apply')return reply(res,202,await sequences.applyWindows(seqAction[1],body));
    if(seqAction[2]==='source-clear')return reply(res,200,sequences.clearWindows(seqAction[1],body));
    if(seqAction[2]==='voice-profile')return reply(res,200,sequences.setProfile(seqAction[1],body));
    if(seqAction[2]==='cue-direction')return reply(res,200,sequences.setDirection(seqAction[1],body));
    if(seqAction[2]==='audio-placement')return reply(res,200,sequences.savePlacement(seqAction[1],body));
    if(seqAction[2]==='intro-audio')return reply(res,200,sequences.saveIntro(seqAction[1],body));
    if(seqAction[2]==='audio-placement-remove')return reply(res,200,sequences.removePlacement(seqAction[1],body));
    if(seqAction[2]==='audio-levels')return reply(res,200,sequences.setLevel(seqAction[1],body));
    if(seqAction[2]==='artwork-style')return reply(res,200,sequences.restyle(seqAction[1],body));
    if(seqAction[2]==='stick-stage')return reply(res,200,sequences.setStickStage(seqAction[1],body));
    if(seqAction[2]==='stick-sounds')return reply(res,200,await sequences.setStickSound(seqAction[1],body));
    if(seqAction[2]==='voice-delivery')return reply(res,200,sequences.setDelivery(seqAction[1],body));
    if(seqAction[2]==='voice-audition'){const sample=await sequences.audition(seqAction[1],body);res.writeHead(200,{'content-type':'audio/wav','content-length':sample.bytes.length,'cache-control':'no-store'});return res.end(sample.bytes);}
    if(seqAction[2]==='audio-accept')return reply(res,200,sequences.acceptAudio(seqAction[1],body));
    if(seqAction[2]==='audio-discard')return reply(res,200,sequences.discardAudio(seqAction[1],body));
    if(seqAction[2]==='audio-mix')return reply(res,200,sequences.saveAudioMix(seqAction[1],body));
    if(seqAction[2]==='audio')return reply(res,202,await sequences.prepareAudio(seqAction[1],body));
    return seqAction[2]==='prepare'?reply(res,202,sequences.prepare(seqAction[1],body)):reply(res,200,sequences.approveFrames(seqAction[1],body));
  }
  const scopedRepairRoute=idRoute('projects','/creative/scoped-production-repair').exec(p);
  if(method==='POST'&&scopedRepairRoute){
    const body=await jsonBody(req,16_000);
    return reply(res,body.operation==='start'?202:200,await creative.scopedProductionRepair(scopedRepairRoute[1],body));
  }
  const planning=idRoute('projects','/creative/(config|draft|generate|approve|approve-script|approve-scene|unlock-script|confirm-scene-plan|confirm-scene-plans|unlock|restore|production-repair|timing-repair|speech-rebalance|restore-receipts)').exec(p);
  if(method==='POST'&&planning){
    // A plan carries its drawn places, and one place with its reference view can be 1.3 MB.
    const [,id,op]=planning;const b=await jsonBody(req,op==='draft'?24_000_000:40_000);
    const map={config:'saveConfig',draft:'saveDraft',generate:'generate',approve:'approve','approve-script':'approveScript','approve-scene':'approveScene','unlock-script':'unlockScript','confirm-scene-plan':'confirmScenePlan','confirm-scene-plans':'confirmScenePlans',unlock:'unlock',restore:'restore','production-repair':'productionRepair','timing-repair':'timingRepair','speech-rebalance':'speechRebalance','restore-receipts':'restoreReceipts'};
    return reply(res,op==='generate'?202:200,await creative[map[op]](id,b));
  }
  return next;
}
