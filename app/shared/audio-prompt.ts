// A prompt for an outside audio tool. The wording is the approved line, never rewritten; the recording is uploaded back.
export function audioPrompt({kind,words,language,speaker,direction,seconds}:{kind:string;words:string;language:string;speaker?:string;direction?:string;seconds:number}){
  const speech=kind==='narration'||kind==='dialogue',length=`Target duration: ${seconds.toFixed(1)} seconds`;
  if(!speech)return [`Create this sound:\n${words.trim()}`,length,'Deliver only this sound, with no speech or music.'].join('\n');
  return [`Say exactly these words:\n${words.trim()}`,`Language: ${language}`,`Voice: ${speaker?.trim()||'Narrator'}`,
    direction?.trim()?`Delivery: ${direction.trim()}`:'',length,'Deliver only the spoken words, with no music or sound effects.'].filter(Boolean).join('\n');
}

// ---- Complete prompts for an outside audio tool (Scene Editor audio, Phase 1) ----
// One builder for a cue, a scene, selected scenes and the whole project. Global rules and voice profiles appear once per prompt.
// Wording is always the approved text, never rewritten. Times come from the production timeline and are guidance for the outside
// tool, not a promise about what it returns. No phrase or word times are written: none are verified at this stage.
export type PlanCue={id:string;number:number;kind:'narration'|'dialogue';identity:string|null;speaker:string|null;text:string;start:number;end:number;seconds:number;shotStart:number;
  emotion:string;emphasis:string;deliveryNote?:string;delivery:string;cutByTrim?:boolean;continuesFromPrevious:boolean;continuesNext:boolean;gapBefore:number};
export type PlanShot={id:string;title:string;start:number;end:number;cues:PlanCue[]};
export type PlanScene={id:string;title:string;start:number;end:number;shots:PlanShot[]};
export type VoiceProfile={id:string;identity:string;name:string;role:'Narrator'|'Character';description:string;style:string;emotion:string;pace:number;pause:number;pronunciations:{word:string;say:string}[]};
export type AudioPlan={project:{title:string;language:string;genre:string[]};seconds:number;scenes:PlanScene[];profiles:VoiceProfile[];
  unresolved:{cueId:string;number:number}[];timeline:{custom:boolean;outdated:boolean};count:number};
export type BuiltPrompt={title:string;text:string;seconds:number;cues:number};

export const clock=(seconds:number)=>{
  const total=Math.max(0,Math.round(seconds*1000)),minutes=Math.floor(total/60000),rest=total%60000;
  return String(minutes).padStart(2,'0')+':'+String(Math.floor(rest/1000)).padStart(2,'0')+'.'+String(rest%1000).padStart(3,'0');
};
const range=(a:number,b:number)=>clock(a)+'–'+clock(b);
const secs=(value:number)=>value.toFixed(3)+' seconds';
const number=(cue:PlanCue)=>String(cue.number).padStart(2,'0');
const allCues=(plan:AudioPlan)=>plan.scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues));

const globalRules=[
  'Speak every approved line exactly as written. Do not add, remove, reorder or paraphrase words.',
  'Keep each speaker\'s voice identical everywhere it appears.',
  'Use natural, expressive, human delivery that follows each cue\'s emotion and the story\'s progression.',
  'Aim for each cue to start and finish inside its listed time. The times are guidance: keep the delivery natural before forcing a time.',
  'Keep every listed silence. Do not start a cue early to fill a silence.',
  'Where a cue continues into the next one, deliver them as one connected sentence.',
  'Do not read timestamps, cue numbers, speaker labels or these instructions aloud.',
  'No music, sound effects, background noise or extra speech. Clean, isolated speech only.',
];

function profileLines(profile:VoiceProfile){
  const parts=[profile.description,profile.style&&'Speaking style: '+profile.style,profile.emotion&&'Default emotional tone: '+profile.emotion];
  if(Math.abs(profile.pace-1)>1e-6)parts.push('Pace: about '+Math.round(profile.pace*100)+'% of a natural pace.');
  if(profile.pause>0)parts.push('Pause about '+(profile.pause/1000).toFixed(2).replace(/0$/,'')+' seconds after sentences.');
  const sentence=(text:string)=>/[.!?]$/.test(text)?text:text+'.';
  return [profile.id+' — '+profile.name,parts.filter(Boolean).map(text=>sentence(String(text))).join(' ')||'No description saved. Choose a natural voice that suits the role.'];
}

function cueBlock(cue:PlanCue,profiles:Map<string,VoiceProfile>,withTime=true){
  const lines=['Cue '+number(cue)+' — '+(cue.identity&&profiles.get(cue.identity)?.id?profiles.get(cue.identity)!.id+' ':'')+(cue.speaker??'Unresolved speaker')];
  if(withTime){
    lines.push('Time: '+range(cue.start,cue.end)+' (allocated '+secs(cue.seconds)+')');
    if(cue.gapBefore>=0.05)lines.push('Silence before this cue: '+secs(cue.gapBefore));
    else if(cue.gapBefore<=-0.05)lines.push('Planned overlap with the previous cue: '+secs(-cue.gapBefore));
  }
  if(cue.emotion)lines.push('Emotion: '+cue.emotion);
  if(cue.delivery)lines.push('Delivery: '+cue.delivery);
  if(cue.emphasis)lines.push('Emphasis: '+cue.emphasis);
  if(cue.continuesFromPrevious)lines.push('Continuity: continues the sentence from the previous cue. Carry the intonation straight in, with no restart.');
  if(cue.continuesNext)lines.push('Continuity: the sentence continues in the next cue. Do not end with falling intonation and do not pause at the boundary.');
  if(cue.cutByTrim)lines.push('Note: the video timeline trims this cue. Review before using it.');
  lines.push('Spoken script:',cue.text);
  return lines.join('\n');
}

/** A prompt for one cue, with its voice profile, direction and place in the timeline. */
export function cuePrompt(plan:AudioPlan,cueId:string):string{
  const cue=allCues(plan).find(item=>item.id===cueId);
  if(!cue)return '';
  const profile=plan.profiles.find(item=>item.identity===cue.identity);
  const pronounce=pronunciations(plan);
  const lines=['Say exactly these words:',cue.text,'Language: '+plan.project.language,
    'Voice: '+(profile?profileLines(profile).join('. '):(cue.speaker??'Unresolved speaker – choose before recording'))];
  if(cue.emotion)lines.push('Emotion: '+cue.emotion);
  if(cue.delivery)lines.push('Delivery: '+cue.delivery);
  if(cue.emphasis)lines.push('Emphasis: '+cue.emphasis);
  if(pronounce.length)lines.push('Pronunciation: '+pronounce.map(item=>item.word+' = '+item.say).join('; '));
  lines.push('Target duration: '+cue.seconds.toFixed(1)+' seconds (project time '+range(cue.start,cue.end)+')');
  if(cue.continuesFromPrevious)lines.push('This continues a sentence from the previous cue; start mid-sentence in the same voice and tone.');
  if(cue.continuesNext)lines.push('The sentence continues in the next cue; do not end with falling intonation.');
  lines.push('Deliver only the spoken words, with no music or sound effects. Do not read timestamps, speaker names or instructions aloud.');
  return lines.join('\n');
}

const pronunciations=(plan:AudioPlan)=>{
  const seen=new Map<string,{word:string;say:string}>();
  for(const profile of plan.profiles)for(const item of profile.pronunciations)if(!seen.has(item.word.toLowerCase()))seen.set(item.word.toLowerCase(),item);
  return [...seen.values()];
};

function combined(plan:AudioPlan,scenes:PlanScene[],label:string,part?:{index:number;total:number}):BuiltPrompt{
  // Silence is measured from the previous cue in this prompt (or the start of the file), so a scene left out does not leave a false gap.
  let before:number|null=null;
  const localGap=new Map<string,number>();
  const first0=Math.min(...scenes.map(scene=>scene.start));
  for(const cue of scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues))){localGap.set(cue.id,cue.start-(before??first0));before=cue.end;}
  const cues=scenes.flatMap(scene=>scene.shots.flatMap(shot=>shot.cues.map(cue=>({...cue,gapBefore:localGap.get(cue.id)!}))));
  const first=Math.min(...scenes.map(scene=>scene.start)),last=Math.max(...scenes.map(scene=>scene.end));
  const profiles=new Map(plan.profiles.map(item=>[item.identity,item]));
  const used=plan.profiles.filter(item=>cues.some(cue=>cue.identity===item.identity));
  const covered=scenes.length===plan.scenes.length&&part===undefined;
  const genre=plan.project.genre.filter(item=>item&&item!=='AI decides').join(', ');
  const head=[label+(part?' — Part '+part.index+' of '+part.total:'')+' — Time-Synchronized Audio Generation','',
    'Project: '+plan.project.title,'Language: '+plan.project.language,...(genre?['Genre: '+genre]:[]),
    'Total approved video duration: '+secs(plan.seconds)+' ('+clock(plan.seconds)+')',
    'This file covers: '+range(first,last)+(first>0?'. File time 00:00.000 is project time '+clock(first)+'.':'.'),
    'Output: one continuous audio file'+(covered?' with a total duration of '+secs(plan.seconds):' of '+secs(last-first))+'. WAV preferred, 48 kHz. MP3 is also accepted.'];
  const out=[...head,'','Global generation rules',...globalRules.map(rule=>'* '+rule),'','Voice profiles'];
  for(const profile of used)out.push('',...profileLines(profile));
  if(cues.some(cue=>!cue.speaker))out.push('','Needs attention: '+cues.filter(cue=>!cue.speaker).map(number).map(n=>'Cue '+n).join(', ')+' has no identified speaker in the approved plan. Resolve it in Creative Studio before recording; do not guess a voice.');
  const dictionary=pronunciations({...plan,profiles:used});
  if(dictionary.length)out.push('','Pronunciation',...dictionary.map(item=>'* '+item.word+' — say it as "'+item.say+'"'));
  out.push('','Audio timeline');
  for(const scene of scenes){
    const sceneCues=scene.shots.flatMap(shot=>shot.cues);
    out.push('',`Scene — ${scene.title} (${range(scene.start,scene.end)})`);
    if(!sceneCues.length)out.push('No speech in this scene. Keep it silent.');
    for(const shot of scene.shots){
      if(!shot.cues.length){out.push('',`Shot — ${shot.title} (${range(shot.start,shot.end)}): silent`);continue;}
      out.push('',`Shot — ${shot.title} (${range(shot.start,shot.end)})`);
      for(const cue of cues.filter(item=>item.start>=shot.start-1e-6&&shot.cues.some(c=>c.id===item.id)))out.push('',cueBlock(cue,profiles));
    }
  }
  const lastCue=cues.at(-1);
  if(lastCue&&last-lastCue.end>=0.05)out.push('',`Silence after the last cue until ${clock(last)}: ${secs(last-lastCue.end)}`);
  out.push('','Final output','* One continuous audio file.','* Preserve every scheduled cue and every listed silence.','* Clean, isolated speech only.');
  return {title:label+(part?` (part ${part.index} of ${part.total})`:''),text:out.join('\n'),seconds:last-first,cues:cues.length};
}

/**
 * Prompts for the chosen scenes (all of them when `sceneIds` is empty). With `chunkSeconds`, long selections are split at scene
 * boundaries into parts of about that length; each part is a complete prompt with its own rules and profiles.
 */
export function audioPrompts(plan:AudioPlan,{sceneIds,chunkSeconds}:{sceneIds?:string[]|null;chunkSeconds?:number|null}={}):BuiltPrompt[]{
  const chosen=plan.scenes.filter(scene=>!sceneIds?.length||sceneIds.includes(scene.id));
  if(!chosen.length)return [];
  const label=!sceneIds?.length||chosen.length===plan.scenes.length?'Entire Project':chosen.length===1?'Scene — '+chosen[0]!.title:'Selected Scenes — '+chosen.map(scene=>scene.title).join(', ');
  if(!chunkSeconds||chunkSeconds<=0)return [combined(plan,chosen,label)];
  const groups:PlanScene[][]=[];
  for(const scene of chosen){
    const group=groups.at(-1);
    const length=group?scene.end-group[0]!.start:0;
    if(group&&length<=chunkSeconds)group.push(scene);else groups.push([scene]);
  }
  if(groups.length===1)return [combined(plan,chosen,label)];
  return groups.map((group,index)=>combined(plan,group,label,{index:index+1,total:groups.length}));
}
