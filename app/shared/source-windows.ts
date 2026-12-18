// Source windows (external audio Phase 2): one uploaded recording, many cues, each cue a window of the same file.
// Pure rules shared by the server and the editor. Nothing here claims a boundary is right: a boundary inside a detected
// silence is "verified" as a place where no word is cut; anywhere else the person must confirm it by listening.
export type Silence={start:number;end:number};
export type Boundary='file-edge'|'silence'|'speech';
export type WindowRow={sequenceId:string;start:number;end:number;confirmed?:boolean};
export type CueSpan={id:string;number:number;start:number;end:number;continuesFromPrevious?:boolean;continuesNext?:boolean};

export const MIN_WINDOW=0.25;
const EDGE=0.03;
const round=(value:number)=>Math.round(value*1000)/1000;

/** Where a cut would fall: at the very start or end of the file, inside a detected silence, or in the middle of speech. */
export function boundaryKind(at:number,silences:Silence[],duration:number):Boundary{
  if(at<=EDGE||at>=duration-EDGE)return 'file-edge';
  return silences.some(s=>at>=s.start-1e-6&&at<=s.end+1e-6)?'silence':'speech';
}

/** A window is verified when both cuts fall in silence or at the file edge. Otherwise it needs the person's confirmation. */
export function windowState(row:WindowRow,silences:Silence[],duration:number):'verified'|'confirmed'|'needs-check'{
  const kinds=[boundaryKind(row.start,silences,duration),boundaryKind(row.end,silences,duration)];
  if(kinds.every(kind=>kind!=='speech'))return 'verified';
  return row.confirmed?'confirmed':'needs-check';
}

/** The middle of the nearest silence within `radius` seconds, a safe place to cut. Null when there is none close enough. */
export function snapToSilence(at:number,silences:Silence[],radius=0.6):number|null{
  let best:number|null=null,distance=radius;
  for(const silence of silences){
    const middle=(silence.start+silence.end)/2,reach=at>=silence.start&&at<=silence.end?0:Math.min(Math.abs(at-silence.start),Math.abs(at-silence.end));
    if(reach<=distance){distance=reach;best=at>=silence.start&&at<=silence.end?at:middle;}
  }
  return best===null?null:round(best);
}

/**
 * Starting points taken from the planned cue times (shifted so file time 0 is `fileStart`). A cut snaps to a nearby silence;
 * where a sentence runs on between two cues there is no silence to find, so that cut stays at the planned time and is marked as needing a check.
 * These are suggestions to review, never verified timing.
 */
export function suggestWindows(cues:CueSpan[],fileStart:number,silences:Silence[],duration:number):WindowRow[]{
  return cues.map(cue=>{
    const plannedStart=cue.start-fileStart,plannedEnd=cue.end-fileStart;
    const start=cue.continuesFromPrevious?plannedStart:snapToSilence(plannedStart,silences)??plannedStart;
    const end=cue.continuesNext?plannedEnd:snapToSilence(plannedEnd,silences)??plannedEnd;
    const clamp=(value:number)=>round(Math.min(duration,Math.max(0,value)));
    return {sequenceId:cue.id,start:clamp(start),end:clamp(end)};
  }).filter(row=>row.end-row.start>=MIN_WINDOW);
}

/** Problems that stop windows being saved or used. Overlapping windows play the same audio twice, so they are refused unless the plan itself overlaps those cues. */
export function windowProblems(rows:WindowRow[],cues:CueSpan[],duration:number):string[]{
  const problems:string[]=[],byId=new Map(cues.map(cue=>[cue.id,cue]));
  const name=(row:WindowRow)=>'Cue '+String(byId.get(row.sequenceId)?.number??'?').padStart(2,'0');
  for(const row of rows){
    if(!byId.has(row.sequenceId)){problems.push('A window belongs to a cue that is no longer in the plan.');continue;}
    if(!(Number.isFinite(row.start)&&Number.isFinite(row.end)&&row.start>=0&&row.end>row.start))problems.push(name(row)+' must end after it starts.');
    else if(row.end-row.start<MIN_WINDOW)problems.push(name(row)+' is shorter than '+MIN_WINDOW+' seconds.');
    else if(row.end>duration+1e-6)problems.push(name(row)+' ends after the recording ('+duration.toFixed(2)+'s).');
  }
  const sorted=[...rows].sort((a,b)=>a.start-b.start);
  for(let i=1;i<sorted.length;i++){
    const a=sorted[i-1]!,b=sorted[i]!;
    if(b.start<a.end-1e-3){
      const planA=byId.get(a.sequenceId),planB=byId.get(b.sequenceId);
      const plannedOverlap=!!planA&&!!planB&&planB.start<planA.end-1e-3&&planA.start<planB.end-1e-3;
      if(!plannedOverlap)problems.push(name(a)+' and '+name(b)+' overlap in the recording, so the same audio would play twice.');
    }
  }
  return problems;
}

export type SourceAnalysis={silences:Silence[];meanDb:number|null;peakDb:number|null;clipping:boolean;peaks:number[];silenceDb:number;silenceSeconds:number};
export type SourceWindow={sequenceId:string;start:number;end:number;confirmed:boolean;applied:boolean;method?:'manual'|'auto';confidence?:number|null};
export type SourceHeard={engine:string;model:string;modelVersion?:string;language:string;words:{text:string;start:number;end:number}[];correctedWords?:{text:string;start:number;end:number}[]|null;correctionCreated?:number|null;transcriptHash?:string;created:number};
export type AudioSource={id:string;scope:'project'|'scenes';sceneIds:string[];fileStart:number;name:string;mime:string;bytes:number;duration:number;sampleRate:number|null;channels:number|null;
  status:'analysing'|'ready'|'failed';detail:string|null;analysis:SourceAnalysis|null;windows:SourceWindow[];heard?:SourceHeard|null;created:number;libraryId?:string|null};
