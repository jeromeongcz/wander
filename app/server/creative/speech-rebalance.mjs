// Move whole seconds from scenes with spare time to scenes whose speech is longer than their length.
// Deterministic: no model requests. The total video length never changes, and every change is validated before it is offered.
import {minimum} from '../../shared/stick/stage.mjs';
import {readingSeconds} from '../../shared/stick/inserts.mjs';
import {sceneSpeechSeconds} from '../../shared/speech-duration.ts';
import {CreativeError} from './providers.mjs';
import {estimateSeconds} from '../../shared/speech-timing.ts';

const sum=values=>values.reduce((total,value)=>total+value,0);
const round3=value=>Math.round(value*1000)/1000;
const clamp=(value,max)=>Math.min(max,Math.max(0,value));

/** How long a card has to stay up to be read. One that is shorter already stays as short as it is. */
const cardLeast=o=>Math.min(o.duration,Math.ceil(readingSeconds(o)*100)/100);
/** Whole seconds a shot cannot give away: its cards are read one after the other. */
export const cardSeconds=shot=>Math.min(shot.seconds,Math.max(1,Math.ceil(sum((shot.stage?.inserts??[]).map(cardLeast))-1e-6)));

/** Whole-second split of a total, proportional to the old lengths (largest remainder). Each part keeps at least one second, and what it cannot give away when there is room for that. */
export function splitSeconds(olds,total,least=[]){
  if(total<olds.length)throw new CreativeError(409,'Each shot needs at least one second.','validation');
  const raw=olds.map(value=>value*total/sum(olds)),parts=raw.map(Math.floor);
  let left=total-sum(parts);
  raw.map((value,index)=>[value-Math.floor(value),index]).sort((a,b)=>b[0]-a[0]).slice(0,left).forEach(([,index])=>parts[index]++);
  // A part rounded up to one second must take that second from another, or the shots outgrow the scene.
  const keep=sum(least)<=total?olds.map((_,i)=>least[i]??1):olds.map(()=>1),whole=parts.map((part,i)=>Math.max(keep[i],part));
  while(sum(whole)>total){const spare=whole.map((part,i)=>part-keep[i]);whole[spare.indexOf(Math.max(...spare))]--;}
  return whole;
}

/** Plan the transfers. Returns the new scene lengths and what could not be covered. */
/** Move whole seconds from items with spare time to items whose speech is longer. The total never changes. */
export function transferSeconds(items){
  const rows=items.map((item,index)=>({index,seconds:item.seconds,speech:item.speech,need:Math.max(0,item.speech-item.seconds),spare:Math.max(0,item.seconds-Math.max(item.min??1,item.speech))}));  // every item keeps its minimum, at least one second
  const seconds=rows.map(row=>row.seconds),transfers=[];
  const donors=rows.filter(row=>row.spare>0).sort((a,b)=>b.spare-a.spare||a.index-b.index).map(row=>({...row,left:row.spare}));
  for(const receiver of rows.filter(row=>row.need>0)){
    let needed=receiver.need;
    for(const donor of donors){
      if(needed<=0)break;
      const amount=Math.min(needed,donor.left);
      if(amount<=0)continue;
      donor.left-=amount;needed-=amount;
      seconds[donor.index]-=amount;seconds[receiver.index]+=amount;
      transfers.push({from:donor.index,to:receiver.index,seconds:amount});
    }
    receiver.unresolved=needed;
  }
  return {seconds,transfers,unresolved:rows.filter(row=>row.need>0&&row.unresolved>0).map(row=>({index:row.index,missing:row.unresolved})),rows};
}

export function planTransfers(scenes){
  return transferSeconds(scenes.map(scene=>({seconds:scene.seconds,speech:sceneSpeechSeconds(scene),min:sum((scene.production?.shots??[]).map(cardSeconds))||1})));
}

/** Shot-level estimate: the shot's narration field and dialogue lines. */
export const shotSpeechSeconds=shot=>estimateSeconds([shot.fields?.Narration??'',...(shot.dialogue??[]).map(x=>x.line)].join(' '));

/**
 * Redistribute seconds between the shots of one scene. The scene length is unchanged, so its planning receipt stays valid.
 * Shots that receive time are listed with the shots that give it up.
 */
export function planShotRebalance(draft,sceneIndex,validate){
  const scene=draft.scenes[sceneIndex];
  const shots=scene?.production?.shots??[];
  if(shots.length<2)return {draft,changes:[],unresolved:[],transfers:[]};
  const plan=transferSeconds(shots.map(q=>({seconds:q.seconds,speech:shotSpeechSeconds(q),min:cardSeconds(q)})));
  if(!plan.transfers.length)return {draft,changes:[],unresolved:plan.unresolved.map(x=>({sceneIndex,shot:shots[x.index].title,missing:x.missing})),transfers:[]};
  const next=structuredClone(draft);
  next.scenes[sceneIndex].production.shots=next.scenes[sceneIndex].production.shots.map((q,i)=>resize(q,plan.seconds[i]));
  validate(structuredClone(next));
  const changes=shots.flatMap((q,i)=>plan.seconds[i]===q.seconds?[]:[{sceneIndex,shotId:q.id,title:q.title,from:q.seconds,to:plan.seconds[i],speech:shotSpeechSeconds(q)}]);
  return {draft:next,changes,unresolved:plan.unresolved.map(x=>({sceneIndex,shot:shots[x.index].title,missing:x.missing})),transfers:plan.transfers.map(t=>({sceneIndex,from:shots[t.from].title,to:shots[t.to].title,seconds:t.seconds}))};
}

/** Shot rebalance for every scene in the draft. */
export function planShotRebalanceAll(draft,validate){
  let current=draft,changes=[],unresolved=[],transfers=[];
  draft.scenes.forEach((_,i)=>{const r=planShotRebalance(current,i,validate);current=r.draft;changes=changes.concat(r.changes);unresolved=unresolved.concat(r.unresolved);transfers=transfers.concat(r.transfers);});
  return {draft:current,changes,unresolved,transfers};
}

/** Manual shot lengths for one scene. They must add up to the scene length, which does not change. */
export function manualShotRetime(draft,sceneIndex,targets,validate){
  const scene=draft.scenes[sceneIndex];
  const shots=scene?.production?.shots??[];
  if(!shots.length)throw new CreativeError(409,'This scene has no shots to time.','validation');
  if(!Array.isArray(targets)||targets.length!==shots.length)throw new CreativeError(400,'Enter a length for every shot in this scene.','validation');
  if(targets.some(v=>!Number.isSafeInteger(v)||v<1||v>600))throw new CreativeError(400,'Each shot needs a whole number of seconds from 1 to 600.','validation');
  if(sum(targets)!==scene.seconds)throw new CreativeError(400,`Shot lengths must add up to the scene length of ${scene.seconds}s, not ${sum(targets)}s.`,'validation');
  const next=structuredClone(draft);
  next.scenes[sceneIndex].production.shots=next.scenes[sceneIndex].production.shots.map((q,i)=>resize(q,targets[i]));
  validate(structuredClone(next));
  const changes=shots.flatMap((q,i)=>targets[i]===q.seconds?[]:[{sceneIndex,shotId:q.id,title:q.title,from:q.seconds,to:targets[i],speech:shotSpeechSeconds(q)}]);
  return {draft:next,changes,unresolved:[],transfers:[]};
}

// Only timing numbers move; authored wording and cue text stay exactly as written.
function retimePose(line,factor,max){
  const match=/^(\s*)(\d+(?:\.\d+)?)s(\s*:\s*)/.exec(line);
  if(!match)return line;
  return match[1]+round3(clamp(Number(match[2])*factor,max))+'s'+match[3]+line.slice(match[0].length);
}
const times=(value,factor)=>typeof value==='number'?round3(value*factor):value;
// Action times are relative to their sequence or action, so they scale by the same factor as the shot.
function retimeAction(action,factor){
  const at=row=>({...row,at:times(row.at,factor)}),timing=action.timing;
  return {...action,
    ...(timing?{timing:timing.type==='interval'?{...timing,start:times(timing.start,factor),end:times(timing.end,factor)}:at(timing)}:{}),
    ...(Array.isArray(action.progression)?{progression:action.progression.map(at)}:{}),
    ...(Array.isArray(action.visualStates)?{visualStates:action.visualStates.map(at)}:{}),
    ...(action.transition?{transition:{...action.transition,duration:times(action.transition.duration,factor)}}:{})};
}
// An unchanged shot stays exactly as authored. Cues are laid out again only when scaling left one too short.
function resize(shot,seconds){
  if(seconds===shot.seconds)return shot;
  const next=retimeShot(shot,seconds);
  const short=(next.sequences??[]).some(x=>x.method==='audio'&&(x.kind==='narration'||x.kind==='dialogue')&&x.end-x.start+.001<estimateSeconds(String(x.description??'')));
  return short?allocateCueTiming(next).shot:next;
}
export function retimeShot(shot,seconds){
  const factor=seconds/shot.seconds;
  const scale=value=>typeof value==='number'?round3(clamp(value*factor,seconds)):value;
  const sequences=(shot.sequences??[]).map(sequence=>{
    const next={...sequence};
    if(sequence.fullFrame&&sequence.kind==='background'){next.start=0;next.end=seconds;}
    else{if(typeof sequence.start==='number')next.start=scale(sequence.start);if(typeof sequence.end==='number')next.end=Math.min(seconds,scale(sequence.end));}
    if(Array.isArray(sequence.poses))next.poses=sequence.poses.map(pose=>retimePose(pose,factor,seconds));
    if(Array.isArray(sequence.actions))next.actions=sequence.actions.map(action=>retimeAction(action,factor));
    if(sequence.actionCycle)next.actionCycle={...sequence.actionCycle,duration:times(sequence.actionCycle.duration,factor),phase:times(sequence.actionCycle.phase,factor)};
    return next;
  });
  const motionIntents=(shot.motionIntents??[]).map(intent=>({...intent,start:scale(intent.start),end:Math.min(seconds,scale(intent.end))}));
  const motions=(shot.motions??[]).map(motion=>({...motion,start:scale(motion.start),end:Math.min(seconds,scale(motion.end)),entranceSeconds:scale(motion.entranceSeconds),exitSeconds:scale(motion.exitSeconds)}));
  return {...shot,seconds,sequences,motionIntents,motions,...(shot.stage?{stage:retimeStage(shot.stage,factor,seconds)}:{})};
}
/** What a drawn shot does keeps its place in the shot: movements, cards and marks get shorter or longer with it, never too short to be seen or read. */
export function retimeStage(stage,factor,seconds){
  const fit=(item,least=0)=>{const duration=round3(Math.min(seconds,Math.max(least,item.duration*factor)));return {...item,duration,start:round3(Math.max(0,Math.min(seconds-duration,item.start*factor)))};};
  return {...stage,...(stage.refocus?{refocus:{...stage.refocus,start:round3(stage.refocus.start*factor)}}:{}),...(stage.actions?{actions:stage.actions.map(a=>fit(a,minimum[a.kind]??0))}:{}),...(stage.comic?{comic:stage.comic.map(c=>fit(c))}:{}),...(stage.inserts?{inserts:apart(stage.inserts,stage.inserts.map(o=>fit(o,cardLeast(o))))}:{})};
}
/** Cards that came one after the other still do: one that kept its reading time starts earlier. */
function apart(before,after){
  const order=before.map((_,i)=>i).sort((a,b)=>before[a].start-before[b].start),out=[...after];
  for(let n=order.length-2;n>=0;n--){
    const i=order[n],j=order[n+1];
    if(before[i].start+before[i].duration<=before[j].start+1e-6&&out[i].start+out[i].duration>out[j].start)out[i]={...out[i],start:round3(Math.max(0,out[j].start-out[i].duration))};
  }
  return out;
}

/** Retime a draft to the given scene lengths. Shots are split proportionally; only timing numbers move. Validated before it is returned. */
export function retimeDraft(draft,targets,validate){
  const next=structuredClone(draft);
  next.scenes.forEach((scene,index)=>{
    const target=targets[index];
    if(target===scene.seconds)return;
    const shots=scene.production?.shots??[];
    if(shots.length){
      const parts=splitSeconds(shots.map(shot=>shot.seconds),target,shots.map(cardSeconds));
      scene.production.shots=shots.map((shot,i)=>resize(shot,parts[i]));
    }
    scene.seconds=target;
  });
  validate(structuredClone(next));
  return next;
}

/**
 * The rebalanced draft and a readable list of changes. Throws if the result would not validate.
 * `validate` is the same validation the draft save uses, so a proposal is only offered when it can be saved.
 */
export function planSpeechRebalance(draft,validate){
  const plan=planTransfers(draft.scenes);
  if(!plan.transfers.length)return {draft,changes:[],unresolved:plan.unresolved,transfers:[]};
  const next=retimeDraft(draft,plan.seconds,validate);
  const changes=draft.scenes.flatMap((scene,index)=>plan.seconds[index]===scene.seconds?[]:[{index,title:scene.title,from:scene.seconds,to:plan.seconds[index],speech:plan.rows[index].speech}]);
  return {draft:next,changes,unresolved:plan.unresolved,transfers:plan.transfers};
}

/**
 * Deterministic cue allocation inside one shot. Speech cues (narration and dialogue, audio method) are laid out in their
 * existing order across the shot, each with at least its estimated speaking time, and the surplus is shared in proportion
 * to those estimates. Wording, speakers and order never change. A shot whose speech cannot fit is returned unchanged.
 */
export function allocateCueTiming(shot){
  const cues=(shot.sequences??[]).filter(x=>x.method==='audio'&&(x.kind==='narration'||x.kind==='dialogue')).sort((a,b)=>a.start-b.start);
  if(!cues.length)return {shot,fits:true,deficit:0};
  const needs=cues.map(cue=>Math.max(1,estimateSeconds(String(cue.description??''))));
  const total=sum(needs);
  if(total>shot.seconds)return {shot,fits:false,deficit:round3(total-shot.seconds)};
  const surplus=shot.seconds-total;
  const timings=new Map();
  let at=0;
  cues.forEach((cue,i)=>{
    const length=needs[i]+surplus*needs[i]/total;
    timings.set(cue,{start:round3(at),end:round3(i===cues.length-1?shot.seconds:at+length)});
    at+=length;
  });
  const sequences=shot.sequences.map(x=>timings.has(x)?{...x,...timings.get(x)}:x);
  return {shot:{...shot,sequences},fits:true,deficit:0};
}

/** Shorter shots, by id, in a video that becomes that much shorter. No words change. `check` gets the whole draft with its new length;
 * a shot that cannot be cut without breaking its plan keeps its length. */
export function planTrim(draft,targets,check){
  const cut=ids=>{
    const next=structuredClone(draft);
    for(const scene of next.scenes){
      const shots=scene.production?.shots;if(!shots?.length)continue;
      scene.production.shots=shots.map(q=>ids.has(q.id)?resize(q,targets[q.id]):q);scene.seconds=sum(scene.production.shots.map(q=>q.seconds));
    }
    return next;
  };
  const fits=ids=>{const next=cut(ids);try{check(structuredClone(next),sum(next.scenes.map(s=>s.seconds)));return true;}catch(e){if(!e?.status)throw e;return false;}};
  const shots=draft.scenes.flatMap((scene,sceneIndex)=>(scene.production?.shots??[]).map(q=>({q,sceneIndex,title:scene.title+' · '+q.title})));
  const wanted=shots.filter(({q})=>Number.isSafeInteger(targets[q.id])&&targets[q.id]>=1&&targets[q.id]<q.seconds);
  let ids=new Set(wanted.map(({q})=>q.id));
  if(ids.size&&!fits(ids)){const kept=new Set();for(const id of ids){kept.add(id);if(!fits(kept))kept.delete(id);}ids=kept;}
  const next=cut(ids);
  return {draft:next,changes:wanted.filter(({q})=>ids.has(q.id)).map(({q,sceneIndex,title})=>({sceneIndex,shotId:q.id,title,from:q.seconds,to:targets[q.id],speech:shotSpeechSeconds(q)})),unresolved:[],transfers:[],duration:sum(next.scenes.map(s=>s.seconds))};
}

/** Manual scene lengths entered by the user. The total must equal the video duration; each scene keeps at least one second. */
export function manualRetime(draft,targets,validate,total){
  if(!Array.isArray(targets)||targets.length!==draft.scenes.length)throw new CreativeError(400,'Enter a length for every scene.','validation');
  if(targets.some(v=>!Number.isSafeInteger(v)||v<1||v>600))throw new CreativeError(400,'Each scene needs a whole number of seconds from 1 to 600.','validation');
  if(sum(targets)!==total)throw new CreativeError(400,`Scene lengths must add up to ${total}s, not ${sum(targets)}s.`,'validation');
  const next=retimeDraft(draft,targets,validate);
  const changes=draft.scenes.flatMap((scene,index)=>targets[index]===scene.seconds?[]:[{index,title:scene.title,from:scene.seconds,to:targets[index],speech:estimateSeconds([scene.narration,...scene.dialogue.map(x=>x.line)].join(' '))}]);
  return {draft:next,changes,unresolved:[],transfers:[]};
}

/** Give every scene and shot enough seconds for its speech by making the video longer. No wording changes and nothing is cut.
 * A scene's own speech counts, even when its shots carry no speech of their own. Each changed shot is listed once. */
export function planLengthen(draft){
  const next=structuredClone(draft),changes=[];
  next.scenes.forEach((scene,sceneIndex)=>{
    const shots=scene.production?.shots??[];
    const sceneSpeech=Math.ceil(sceneSpeechSeconds(scene));
    if(!shots.length){
      if(sceneSpeech>scene.seconds)changes.push({sceneIndex,title:scene.title,from:scene.seconds,to:sceneSpeech,speech:sceneSpeech});
      scene.seconds=Math.max(scene.seconds,sceneSpeech);
      return;
    }
    const rows=new Map();
    let current=shots.map(q=>{
      const speech=shotSpeechSeconds(q);
      if(speech<=q.seconds)return q;
      rows.set(q.id,{sceneIndex,shotId:q.id,title:scene.title+' · '+q.title,from:q.seconds,to:speech,speech});
      return resize(q,speech);
    });
    // The scene's speech is spoken across its shots, so the shots together must be at least as long as the scene's speech.
    const total=sum(current.map(q=>q.seconds)),target=Math.max(total,sceneSpeech);
    if(target>total){
      const parts=splitSeconds(current.map(q=>q.seconds),target);
      current=current.map((q,i)=>{
        if(parts[i]===q.seconds)return q;
        const row=rows.get(q.id)??{sceneIndex,shotId:q.id,title:scene.title+' · '+q.title,from:q.seconds,speech:sceneSpeech};
        rows.set(q.id,{...row,to:parts[i],speech:sceneSpeech});
        return resize(q,parts[i]);
      });
    }
    scene.production.shots=current;
    changes.push(...rows.values());
    scene.seconds=sum(current.map(q=>q.seconds));
  });
  return {draft:next,changes,unresolved:[],transfers:[],duration:sum(next.scenes.map(s=>s.seconds))};
}
