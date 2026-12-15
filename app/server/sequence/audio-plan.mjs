// The spoken-audio plan for external prompts (Scene Editor audio, Phase 1). Pure: production.mjs gathers the data, this file
// places every speech cue on the project timeline and works out silence, overlap and sentence continuity.
// Project time comes from the shots' planned lengths in timeline order (the order and trims the preview and export use),
// never from adding up recording lengths. Nothing here invents word or phrase times.

const SPEECH=new Set(['narration','dialogue']);
export const narratorKey='@narrator';
const round=value=>Math.round(value*1000)/1000;
const clean=(value,max,name)=>{
  if(value===undefined||value===null)return '';
  if(typeof value!=='string'||value.length>max*4||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))throw Object.assign(new Error('Use plain text for '+name+'.'),{status:400});
  const text=value.replace(/\s+/g,' ').trim();
  if(text.length>max)throw Object.assign(new Error('Keep '+name+' to '+max+' characters or fewer.'),{status:400});
  return text;
};

/** The saved text parts of a voice profile (the voice itself, pace and pauses are saved elsewhere). */
export function normalizeProfile(body){
  const pronunciations=body?.pronunciations??[];
  if(!Array.isArray(pronunciations)||pronunciations.length>30)throw Object.assign(new Error('Add up to 30 pronunciations.'),{status:400});
  const seen=new Set();
  const list=pronunciations.map(item=>{
    const word=clean(item?.word,40,'a pronunciation word'),say=clean(item?.say,60,'a pronunciation');
    if(!word||!say)throw Object.assign(new Error('Each pronunciation needs the word and how to say it.'),{status:400});
    if(seen.has(word.toLowerCase()))throw Object.assign(new Error('"'+word+'" is listed twice.'),{status:400});
    seen.add(word.toLowerCase());
    return {word,say};
  });
  return {description:clean(body?.description,300,'the voice description'),style:clean(body?.style,120,'the speaking style'),emotion:clean(body?.emotion,80,'the default emotion'),pronunciations:list};
}

/** Direction for one cue. It is advice for an outside tool; it never changes the approved words or a saved recording. */
export function normalizeDirection(body){
  return {emotion:clean(body?.emotion,80,'the emotion'),emphasis:clean(body?.emphasis,200,'the emphasis'),delivery:clean(body?.delivery,300,'the delivery')};
}

/**
 * Shots in timeline order, with a composition's order and trims applied when it is valid for these shots.
 * Returns shots with project start/end and the trim offset, and says whether a custom timeline was used.
 */
export function timelineShots(shots,edits){
  let usable=null;
  if(Array.isArray(edits)&&edits.length===shots.length){
    const byId=new Map(shots.map(q=>[q.id,q])),seen=new Set();
    const ok=edits.every(row=>{const q=byId.get(row?.id);if(!q||seen.has(row.id))return false;seen.add(row.id);const start=row.start??0,end=row.end??q.seconds;return Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end<=q.seconds+1e-6&&end>start;});
    if(ok)usable=edits;
  }
  const order=usable?usable.map(row=>({shot:shots.find(q=>q.id===row.id),from:row.start??0,to:row.end??shots.find(q=>q.id===row.id).seconds})):shots.map(q=>({shot:q,from:0,to:q.seconds}));
  let at=0;
  const placed=order.map(({shot,from,to})=>{const start=at;at+=to-from;return {shot,from,start:round(start),end:round(at)};});
  return {shots:placed,seconds:round(at),custom:!!usable,outdated:Array.isArray(edits)&&!usable};
}

const sentenceEnd=text=>/[.!?…]["'”’)\]]*$/.test(text.trim());

/**
 * The plan: scenes, shots and speech cues with project time, allocated time, silence before each cue, and sentence continuity.
 * `speakerOf` returns the speaker's name for a dialogue cue, or null when the approved plan does not identify one.
 */
export function buildAudioPlan({shots,edits,speakerOf,directions=new Map()}){
  const timeline=timelineShots(shots,edits);
  const scenes=[],byScene=new Map(),cues=[];
  for(const {shot,from,start,end} of timeline.shots){
    let scene=byScene.get(shot.sceneId);
    if(!scene){scene={id:shot.sceneId,title:shot.sceneTitle,start,end,shots:[]};byScene.set(shot.sceneId,scene);scenes.push(scene);}
    scene.start=Math.min(scene.start,start);scene.end=Math.max(scene.end,end);
    const entry={id:shot.id,title:shot.title,start,end,cues:[]};
    for(const seq of shot.sequences){
      if(seq.method!=='audio'||!SPEECH.has(seq.kind))continue;
      const text=String(seq.description??'').trim();
      if(!text)continue;
      const cueStart=seq.start-from,cueEnd=seq.end-from;
      if(cueEnd<=0||cueStart>=end-start)continue;
      const cutByTrim=cueStart<-1e-6||cueEnd>end-start+1e-6;
      const a=Math.max(0,cueStart),b=Math.min(end-start,cueEnd);
      const identity=seq.kind==='narration'?narratorKey:seq.subjectId||null;
      const speaker=seq.kind==='narration'?'Narrator':(identity?speakerOf(identity):null);
      const direction=directions.get(seq.id)??{emotion:'',emphasis:'',delivery:''};
      const cue={id:seq.id,kind:seq.kind,identity,speaker:speaker??null,text,start:round(start+a),end:round(start+b),seconds:round(b-a),
        shotStart:round(a),emotion:direction.emotion,emphasis:direction.emphasis,deliveryNote:direction.delivery,delivery:[direction.delivery,String(seq.action??'').trim()].filter(Boolean).join(' · '),
        ...(cutByTrim?{cutByTrim:true}:{}),continuesFromPrevious:false,continuesNext:false,gapBefore:null};
      entry.cues.push(cue);cues.push(cue);
    }
    entry.cues.sort((x,y)=>x.start-y.start);
    scene.shots.push(entry);
  }
  cues.sort((x,y)=>x.start-y.start||x.end-y.end);
  cues.forEach((cue,i)=>{
    cue.number=i+1;
    const previous=cues[i-1];
    cue.gapBefore=round(cue.start-(previous?previous.end:0));
    // A sentence carries on when the cue does not finish one, the next cue is the same speaker, and nothing but a brief gap separates them.
    const next=cues[i+1];
    if(next&&!sentenceEnd(cue.text)&&next.identity===cue.identity){cue.continuesNext=true;next.continuesFromPrevious=true;}
  });
  const unresolved=cues.filter(cue=>cue.kind==='dialogue'&&!cue.speaker).map(cue=>({cueId:cue.id,number:cue.number}));
  return {seconds:timeline.seconds,scenes,timeline:{custom:timeline.custom,outdated:timeline.outdated},unresolved,count:cues.length};
}
