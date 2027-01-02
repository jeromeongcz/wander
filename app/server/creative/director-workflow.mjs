// Scoped, reviewable edits for the simplified production workspace.
import {artFields,cameraMoves,identityFields} from '../../shared/creative-v2.ts';

export const checkpoints=['script','storyboard','audio','video'];
export const checkpointAfter={script:'script',shots:'storyboard',captions:'audio',approve:'video'};
export function workflowOptions(value){
  if(value===undefined)return {mode:'autopilot',checkpoints:[]};
  if(!value||!['autopilot','guided'].includes(value.mode)||!Array.isArray(value.checkpoints)||
    value.checkpoints.some(x=>!checkpoints.includes(x))||new Set(value.checkpoints).size!==value.checkpoints.length)
    throw Object.assign(new Error('Choose valid production checkpoints.'),{status:400});
  return {mode:value.mode,checkpoints:value.mode==='guided'?[...value.checkpoints]:[]};
}
const appearance=['Age','Physical appearance','Anatomy and proportions','Facial characteristics','Hair','Clothing','Accessories'];
export function storyDirectorTargets(project){
  return ['title','premise'].map(field=>({kind:'story',tab:'Story',id:'brief/'+field,field,
    label:field==='title'?'Story · Title':'Story · Idea',value:project[field]??''}));
}
export function directorTargets(draft){
  if(!draft)return [];
  const targets=[];
  const add=(id,tab,label,value,extra={})=>{if(typeof value==='string')targets.push({id,tab,label,value,...extra});};
  for(const field of ['title','logline','storyArc'])add('story/'+field,'Script','Story · '+field,draft[field]??'',{storyField:field});
  for(const field of artFields)
    add('art-direction/'+field,'Storyboard','Project art direction · '+field,draft.artDirection?.fields?.[field]??'',{artDirection:true,field});
  for(const c of draft.characters??[]){
    if(!c.identity?.id)continue;
    for(const field of appearance)add('character/'+c.identity.id+'/'+field,'Storyboard',c.name+' · '+field,c.identity.fields?.[field]??'',{characterId:c.identity.id,field});
  }
  for(const e of draft.environments??[])if(e.identity?.id)
    for(const field of identityFields.environment)
      add('environment/'+e.identity.id+'/'+field,'Storyboard',e.name+' · '+field,e.identity.fields?.[field]??'',{environmentId:e.identity.id,field});
  for(const p of draft.props??[])for(const field of identityFields.object)
    add('prop/'+p.id+'/'+field,'Storyboard',p.name+' · '+field,p.fields?.[field]??'',{propId:p.id,field});
  for(const [i,s] of (draft.scenes??[]).entries()){
    const id=s.production?.id;if(!id)continue;
    for(const field of ['narration','beat'])add('scene/'+id+'/'+field,'Script','Scene '+(i+1)+' · '+field,s[field]??'',{sceneId:id,field});
    for(const [j,line] of (s.dialogue??[]).entries())add('dialogue/'+id+'/'+j,'Script','Scene '+(i+1)+' · '+line.speaker,line.line,{sceneId:id,index:j});
    for(const [j,q] of (s.production?.shots??[]).entries()){
      const label='Scene '+(i+1)+' · Shot '+(j+1);
      add('camera/'+id+'/'+q.id,'Video',label+' · Camera',q.camera??'Static',{sceneId:id,shotId:q.id,choices:[...cameraMoves]});
      for(const field of ['Poses','Expressions'])add('shot/'+id+'/'+q.id+'/'+field,'Storyboard',label+' · '+field,q.fields?.[field]??'',{sceneId:id,shotId:q.id,field});
    }
  }
  return targets;
}
export function directorImpact(draft,target){
  if(target.characterId){
    const c=draft.characters.find(c=>c.identity?.id===target.characterId);
    return (draft.scenes??[]).flatMap((s,i)=>s.characters?.includes(c?.name)||(s.production?.shots??[]).some(q=>q.characterIds?.includes(target.characterId)||q.stage?.actors?.some(a=>a.id===target.characterId))
      ?[{id:s.production.id,title:s.title||'Scene '+(i+1)}]:[]);
  }
  if(target.storyField||target.propId||target.artDirection)return (draft.scenes??[]).map(s=>({id:s.production.id,title:s.title}));
  if(target.environmentId){
    const e=draft.environments.find(e=>e.identity?.id===target.environmentId);
    return (draft.scenes??[]).filter(s=>s.environment===e?.name).map(s=>({id:s.production.id,title:s.title}));
  }
  const s=draft.scenes.find(s=>s.production?.id===target.sceneId);
  return s?[{id:s.production.id,title:s.title}]:[];
}
export function applyDirectorValue(draft,target,value){
  if(typeof value!=='string'||!value.trim()||value.length>4000||value.includes('\0')||target.choices&&!target.choices.includes(value))
    throw Object.assign(new Error('Enter a valid replacement for the selected field.'),{status:400});
  const next=structuredClone(draft);
  if(target.storyField)next[target.storyField]=value.trim();
  else if(target.artDirection){
    const spec=next.artDirection??{fields:{},referenceIds:[],approved:false,locked:false,revision:1};
    if(spec.locked)throw Object.assign(new Error('Unlock project art direction in Creative Studio before editing.'),{status:409});
    next.artDirection={...spec,fields:{...spec.fields,[target.field]:value.trim()},approved:false};
  }else if(target.environmentId||target.propId){
    const item=target.environmentId?next.environments.find(e=>e.identity?.id===target.environmentId):next.props.find(p=>p.id===target.propId);
    const spec=item.identity??item;
    if(spec.locked)throw Object.assign(new Error('Unlock this reference in Creative Studio before editing.'),{status:409});
    spec.fields={...spec.fields,[target.field]:value.trim()};spec.approved=false;
  }else if(target.characterId){
    const c=next.characters.find(c=>c.identity?.id===target.characterId);
    if(c.identity.locked)throw Object.assign(new Error('Unlock this character in Creative Studio before editing.'),{status:409});
    c.identity.fields={...c.identity.fields,[target.field]:value.trim()};
    c.identity.approved=false;
  }else{
    const s=next.scenes.find(s=>s.production?.id===target.sceneId);
    if(target.shotId){
      const q=s.production.shots.find(q=>q.id===target.shotId);
      if(target.choices)q.camera=value;
      else q.fields={...q.fields,[target.field]:value.trim()};
    }else if(target.index!==undefined)s.dialogue[target.index].line=value.trim();
    else s[target.field]=value.trim();
  }
  return next;
}

/** Voice changes apply to the speaker, while delivery changes apply to one cue. */
export function audioDirectorTargets(sheet){
  if(!sheet?.audioPlan)return [];
  const targets=[],seen=new Set();
  const scenes=sheet.audioPlan.scenes??[],profiles=sheet.audioPlan.profiles??[];
  for(const scene of scenes)for(const shot of scene.shots)for(const cue of shot.cues){
    const row=sheet.audio?.find(a=>a.id===cue.id),profile=profiles.find(p=>p.identity===cue.identity);
    if(!row||!cue.identity)continue;
    const affected=scenes.filter(s=>s.shots.some(q=>q.cues.some(c=>c.identity===cue.identity))).map(s=>({id:s.id,title:s.title}));
    if(!seen.has(cue.identity)){
      seen.add(cue.identity);
      const common={kind:'audio',sequenceId:cue.id,sceneId:scene.id,affected,tab:'Audio'};
      if(sheet.voiceOptions?.length)targets.push({...common,id:'audio/voice/'+cue.id,label:(cue.speaker??'Speaker')+' · Voice',field:'voice',value:row.voice,
        choices:sheet.voiceOptions.map(v=>v.id),choiceLabels:Object.fromEntries(sheet.voiceOptions.map(v=>[v.id,v.label]))});
      targets.push({...common,id:'audio/pace/'+cue.id,label:(cue.speaker??'Speaker')+' · Pace',field:'pace',value:String(row.delivery.pace),pause:row.delivery.pause});
      if(profile)targets.push({...common,id:'audio/pronunciation/'+cue.id,label:profile.name+' · Pronunciation',field:'pronunciation',
        value:(profile.pronunciations??[]).map(p=>p.word+' = '+p.say).join('\n'),profile});
    }
    targets.push({kind:'audio',tab:'Audio',id:'audio/delivery/'+cue.id,sequenceId:cue.id,sceneId:scene.id,field:'delivery',
      label:scene.title+' · '+(cue.speaker??'Speaker')+' · Delivery',value:cue.deliveryNote??'',emotion:cue.emotion??'',emphasis:cue.emphasis??'',
      affected:[{id:scene.id,title:scene.title}]});
  }
  return targets;
}
export function applyAudioDirector(sequences,id,target,value){
  if(typeof value!=='string'||value.length>1200||value.includes('\0'))throw Object.assign(new Error('Invalid audio change.'),{status:400});
  const sequenceId=target.sequenceId;
  if(target.field==='voice'){
    if(!target.choices.includes(value))throw Object.assign(new Error('Choose an available voice.'),{status:400});
    return sequences.setVoice(id,{sequenceId,voice:value});
  }
  if(target.field==='pace')return sequences.setDelivery(id,{sequenceId,pace:Number(value),pause:target.pause});
  if(target.field==='delivery')return sequences.setDirection(id,{sequenceId,delivery:value,emotion:target.emotion,emphasis:target.emphasis});
  if(target.field==='pronunciation'){
    const pronunciations=value.split('\n').filter(s=>s.trim()).map(line=>{
      const at=line.indexOf('=');if(at<1)throw Object.assign(new Error('Use one word = pronunciation per line.'),{status:400});
      return {word:line.slice(0,at).trim(),say:line.slice(at+1).trim()};
    });
    return sequences.setProfile(id,{sequenceId,...target.profile,pronunciations});
  }
  throw Object.assign(new Error('Unknown audio change.'),{status:400});
}
export function outputDirectorTargets(output){
  const common={kind:'output',tab:'Export',affected:[]};
  return [
    {...common,id:'output/resolution',field:'resolution',label:'Export · Resolution',value:output.resolution,choices:['720p','1080p']},
    {...common,id:'output/captions',field:'captions',label:'Export · Captions',value:output.captions,choices:['embedded','srt','off']},
  ];
}
