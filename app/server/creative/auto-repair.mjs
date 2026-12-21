import {visualStateTimingProblem,creativeExportRates} from '../../shared/visual-state-timing.ts';
import {concreteVisualDescription} from '../../shared/artwork-planning.ts';

/**
 * Deterministic, lossless repairs for an AI shot plan, applied before the strict checks.
 * A repair only runs where the answer would otherwise be rejected, never changes story
 * content (descriptions, narration, dialogue), and leaves a plain note saying what changed.
 * Anything that would mean inventing content stays an error for the checks to report.
 */
const round=(n,places=2)=>Math.round(n*10**places)/10**places;
const clipWords=(text,max)=>{if(text.length<=max)return text;const cut=text.slice(0,max+1),at=cut.lastIndexOf(' ');return (at>max/2?cut.slice(0,at):text.slice(0,max)).trim();};
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);

/** Titles and shot directions that are only too long, missing or written twice. */
function tidyText(shot,index,notes){
  if(typeof shot.title==='string'){
    const title=shot.title.trim();
    if(!title){shot.title='Shot '+(index+1);notes.push(`${shot.title}: the shot had no title, so it was numbered.`);}
    else if(title.length>100){shot.title=clipWords(title,100);notes.push(`${shot.title}: shortened the shot title to 100 characters.`);}
  }
  if(!Array.isArray(shot.fields)||!shot.fields.every(f=>record(f)&&typeof f.value==='string'))return;
  const fields=[];
  for(const field of shot.fields){
    const same=fields.find(f=>f.key===field.key);
    if(!same)fields.push({...field});
    else if(same.value.trim()!==field.value.trim())same.value=[same.value.trim(),field.value.trim()].filter(Boolean).join('; ');
  }
  for(const field of fields)if(field.value.trim().length>800){field.value=clipWords(field.value.trim(),800);notes.push(`${shot.title}: shortened the ${field.key} direction to 800 characters.`);}
  shot.fields=fields;
}

/** A frame that only says "unchanged", or that repeats the one frame's description, is not another picture. */
function tidyFrames(shot,notes){
  if(!Array.isArray(shot.states)||shot.states.length<2||!shot.states.every(s=>record(s)&&typeof s.description==='string'))return;
  const described=shot.states.filter(s=>concreteVisualDescription(s.description));
  if(!described.length)return;
  if(described.length<shot.states.length){
    notes.push(`${shot.title}: left out ${shot.states.length-described.length} visual state(s) that did not describe a picture.`);
    shot.states=described;
    shot.states[0]={...shot.states[0],at:0,change:'new-composition'};
  }
  if(shot.states.length>1&&new Set(shot.states.map(s=>s.description.trim())).size===1){
    notes.push(`${shot.title}: every visual state had the same description, so the shot is one still.`);
    const visible=[...new Set(shot.states.flatMap(s=>Array.isArray(s.visibleSubjectIds)?s.visibleSubjectIds:[]))];
    shot.states=[{...shot.states[0],visibleSubjectIds:visible}];
  }
}

/** Movements keep their subject and description; only their label and interval are made to fit. */
function tidyMovements(shot,notes){
  if(!Array.isArray(shot.movements)||!Number.isSafeInteger(shot.seconds)||shot.seconds<1)return;
  shot.movements=shot.movements.flatMap(movement=>{
    if(!record(movement))return [movement];
    let {type,visible,start,end}=movement;
    const blank=x=>typeof x==='string'&&!x.trim();
    if(blank(type)&&blank(visible)){notes.push(`${shot.title}: left out a movement that had no description.`);return [];}
    if(blank(type))type='movement';
    if(blank(visible))visible=type;
    if(Number.isFinite(start)&&Number.isFinite(end)){
      start=Math.max(0,start);
      if(start>=shot.seconds)start=0;
      end=Math.min(end,shot.seconds);
      if(end<=start)end=shot.seconds;
    }
    if(start!==movement.start||end!==movement.end)notes.push(`${shot.title}: fitted a movement inside the shot (${start}s to ${end}s).`);
    return [{...movement,type,visible,start,end}];
  });
}

/** Whole-second durations that sum exactly to `total`, keeping the proportions and at least 1 second each. */
export function rebalanceSeconds(seconds,total){
  if(!seconds.length||seconds.some(s=>!Number.isSafeInteger(s)||s<1)||!Number.isSafeInteger(total)||total<seconds.length)return null;
  const sum=seconds.reduce((n,s)=>n+s,0);
  const exact=seconds.map(s=>s*total/sum),next=exact.map(x=>Math.max(1,Math.floor(x)));
  let left=total-next.reduce((n,s)=>n+s,0);
  // Hand out the remaining seconds by largest remainder; take back by smallest remainder, never below 1 second.
  const order=exact.map((x,i)=>[x-Math.floor(x),i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]);
  for(let guard=0;left>0&&guard<1000;guard++){next[order[guard%order.length][1]]++;left--;}
  const reverse=[...order].reverse();
  for(let guard=0;left<0&&guard<1000;guard++){const i=reverse[guard%reverse.length][1];if(next[i]>1){next[i]--;left++;}}
  return left===0?next:null;
}

/** State start times that are valid for a shot of `seconds`: the original if it already is, else the same order spread evenly. */
export function fitStateTimes(times,seconds,rates=creativeExportRates){
  if(!Array.isArray(times)||!times.length||!times.every(Number.isFinite))return null;
  if(!visualStateTimingProblem(times,0,seconds,rates))return times;
  const spread=times.map((_,i)=>round(i*seconds/times.length,1));
  return visualStateTimingProblem(spread,0,seconds,rates)?null:spread;
}

/** Two entries for one identity become one when they agree wherever both say something. Entries that disagree stay, for the checks to report. */
function mergeSubjectStates(subjects){
  const out=[];
  for(const subject of subjects){
    const same=subject&&typeof subject==='object'?out.find(x=>x?.identityId===subject.identityId):undefined;
    const given=Object.entries(same?subject:{}).filter(([,value])=>value!==null&&value!==undefined);
    if(same&&given.every(([key,value])=>same[key]===null||same[key]===undefined||same[key]===value))Object.assign(same,Object.fromEntries(given));
    else out.push(subject);
  }
  return out;
}

/**
 * @param shots   decoded shot records from the AI answer
 * @param ctx     {sceneSeconds, characterIds, propIds, environmentId, nameOf(id)} for the scene being planned
 * @returns {{shots:object[],notes:string[]}} a repaired copy and what was changed
 */
export function repairShotPlan(shots,{sceneSeconds,characterIds=[],propIds=[],environmentId,nameOf=id=>id}){
  const notes=[];
  if(!Array.isArray(shots)||shots.some(s=>!s||typeof s!=='object'||Array.isArray(s)))return {shots,notes};
  let plan=shots.map(s=>structuredClone(s));
  for(const [index,shot] of plan.entries()){tidyText(shot,index,notes);tidyFrames(shot,notes);}

  // 1. A visual state names the same people and things in three places: its visible list, its main reference and its
  // per-subject directions. The AI often fills in one and forgets another. Every registered identity the state uses is shown.
  const registered=new Set([...characterIds,...propIds,...(environmentId?[environmentId]:[])]);
  for(const shot of plan){
    if(!Array.isArray(shot.states))continue;
    for(const [index,state] of shot.states.entries()){
      if(!state||typeof state!=='object'||!Array.isArray(state.visibleSubjectIds))continue;
      state.visibleSubjectIds=[...new Set(state.visibleSubjectIds)];
      if(Array.isArray(state.subjectStates))state.subjectStates=mergeSubjectStates(state.subjectStates);
      const show=(id,why)=>{
        if(!registered.has(id)||state.visibleSubjectIds.includes(id))return;
        state.visibleSubjectIds.push(id);
        notes.push(`${shot.title}: added ${nameOf(id)} to the visible subjects of visual state ${index+1} because ${why}.`);
      };
      show(state.primaryConditioningId,"it is this state's main reference");
      for(const subject of Array.isArray(state.subjectStates)?state.subjectStates:[])show(subject?.identityId,'the state directs how they appear');
    }
  }

  // Someone or something that moves in the shot belongs to the shot.
  for(const shot of plan){
    if(!Array.isArray(shot.movements)||!Array.isArray(shot.characterIds)||!Array.isArray(shot.objectIds))continue;
    for(const movement of shot.movements){
      const id=movement?.subjectId;
      if(record(movement)&&!String(movement.type??'').trim()&&!String(movement.visible??'').trim())continue;
      if(characterIds.includes(id)&&!shot.characterIds.includes(id)&&shot.characterIds.length<12){shot.characterIds.push(id);notes.push(`${shot.title}: added ${nameOf(id)} to the cast because they move in this shot.`);}
      else if(propIds.includes(id)&&!shot.objectIds.includes(id)&&shot.objectIds.length<24){shot.objectIds.push(id);notes.push(`${shot.title}: added ${nameOf(id)} to the shot's props because it moves in this shot.`);}
    }
  }

  // Someone or something a visual state shows belongs in that shot's cast.
  for(const shot of plan){
    if(!Array.isArray(shot.states)||!Array.isArray(shot.characterIds)||!Array.isArray(shot.objectIds))continue;
    const shown=[...new Set(shot.states.flatMap(s=>Array.isArray(s?.visibleSubjectIds)?s.visibleSubjectIds:[]))];
    for(const id of shown){
      if(characterIds.includes(id)&&!shot.characterIds.includes(id)&&shot.characterIds.length<12){shot.characterIds.push(id);notes.push(`${shot.title}: added ${nameOf(id)} to the cast because a visual state shows them.`);}
      else if(propIds.includes(id)&&!shot.objectIds.includes(id)&&shot.objectIds.length<24){shot.objectIds.push(id);notes.push(`${shot.title}: added ${nameOf(id)} to the shot's props because a visual state shows it.`);}
    }
  }

  // 2. Shot lengths must add up to the scene. Rebalance a modest miss in proportion, then refit state times.
  const seconds=plan.map(s=>s.seconds),sum=Array.isArray(seconds)?seconds.reduce((n,s)=>n+s,0):NaN;
  if(Number.isSafeInteger(sceneSeconds)&&Number.isFinite(sum)&&sum!==sceneSeconds){
    const tolerance=Math.max(2,Math.ceil(sceneSeconds*0.2));
    const balanced=Math.abs(sum-sceneSeconds)<=tolerance?rebalanceSeconds(seconds,sceneSeconds):null;
    if(balanced){
      const refit=plan.map((shot,i)=>{
        const times=fitStateTimes((shot.states??[]).map(s=>s?.at),balanced[i]);
        return times?{...shot,seconds:balanced[i],...(shot.states?{states:shot.states.map((s,k)=>({...s,at:times[k]}))}:{}),
          movements:Array.isArray(shot.movements)?shot.movements.map(m=>({...m,start:Math.min(round(m.start*balanced[i]/shot.seconds),balanced[i]),end:Math.min(round(m.end*balanced[i]/shot.seconds),balanced[i])})):shot.movements}:null;
      });
      if(refit.every(Boolean)){
        notes.push(`Shot lengths added up to ${sum}s, not the scene's ${sceneSeconds}s. Rebalanced in proportion: ${plan.flatMap((s,i)=>s.seconds===balanced[i]?[]:[`${s.title} ${s.seconds}→${balanced[i]}s`]).join(', ')}.`);
        plan=refit;
      }
    }
  }

  // 3. A state time that is out of order, or that leaves the last state no screen time: keep the order, spread evenly.
  for(const shot of plan){
    if(!Number.isSafeInteger(shot.seconds)||shot.seconds<1||!Array.isArray(shot.states)||!shot.states.length)continue;
    const times=shot.states.map(s=>s?.at);
    const fitted=fitStateTimes(times,shot.seconds);
    if(fitted&&fitted!==times){
      shot.states=shot.states.map((s,i)=>({...s,at:fitted[i]}));
      notes.push(`${shot.title}: visual state times were out of order or left no screen time for the last state, so they were spread evenly through the shot.`);
    }
  }
  for(const shot of plan)tidyMovements(shot,notes);
  return {shots:plan,notes};
}
