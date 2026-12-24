// Turns a music schedule (Phase 2) into timed audio segments for the native composition (Phase 3 wiring comes later).
// HyperFrames mixes each audio element at a fixed volume, so the smooth fades and ducking are built from short segments,
// each with the volume the schedule gives at its midpoint. Adjacent segments with the same volume are joined.
import type {MusicSchedule} from './music-schedule.ts';

export type MusicSegment={src:string;start:number;duration:number;mediaStart:number;volume:number};

const round=(n:number)=>+n.toFixed(4);
const VOLUME_STEP=0.005;

function gainAt(points:readonly {t:number;gain:number}[],t:number):number{
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(!a||!b)continue;
    if(t>=a.t&&t<=b.t){const u=b.t===a.t?0:(t-a.t)/(b.t-a.t);return a.gain+(b.gain-a.gain)*u;}
  }
  return points.at(-1)?.gain??0;
}

export function musicSegments(schedule:MusicSchedule,src:string,offset=0):MusicSegment[]{
  const raw:MusicSegment[]=[];
  for(const clip of schedule.clips){
    const cuts=new Set<number>([clip.start,clip.end]);
    for(const point of schedule.envelope)if(point.t>clip.start&&point.t<clip.end)cuts.add(round(point.t));
    const times=[...cuts].sort((a,b)=>a-b);
    for(let i=1;i<times.length;i++){
      const a=times[i-1]!,b=times[i]!;
      if(b-a<1e-4)continue;
      const volume=Math.min(1,Math.max(0,gainAt(schedule.envelope,(a+b)/2)));
      if(volume<=0)continue;
      raw.push({src,start:round(offset+a),duration:round(b-a),mediaStart:round(clip.mediaStart+a-clip.start),volume:round(Math.round(volume/VOLUME_STEP)*VOLUME_STEP)});
    }
  }
  // Join neighbours that touch and have the same volume, so flat stretches are one element.
  const joined:MusicSegment[]=[];
  for(const segment of raw){
    const last=joined.at(-1);
    if(last&&last.volume===segment.volume&&Math.abs(last.start+last.duration-segment.start)<1e-4&&Math.abs(last.mediaStart+last.duration-segment.mediaStart)<1e-4){
      last.duration=round(last.duration+segment.duration);
    }else joined.push({...segment});
  }
  return joined;
}

/** The same music for a player that can change its volume: pieces that follow on from each other in the file are one sound. */
export function joinMusic<T extends Omit<MusicSegment,'src'>>(segments:readonly T[]):(T&{volumeAt:(t:number)=>number})[]{
  const beds:{first:T;end:number;steps:T[]}[]=[];
  for(const s of segments){
    const bed=beds.at(-1),follows=bed&&Math.abs(bed.end-s.start)<.01&&Math.abs(bed.first.mediaStart+s.start-bed.first.start-s.mediaStart)<.01;
    if(follows){bed.end=s.start+s.duration;bed.steps.push(s);}else beds.push({first:s,end:s.start+s.duration,steps:[s]});
  }
  return beds.map(({first,end,steps})=>({...first,duration:end-first.start,volumeAt:t=>(steps.filter(s=>s.start<=t).at(-1)??first).volume}));
}

const escape=(value:string)=>value.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');

/** The audio elements for the segments. `trackIndex` is the mixer track the music uses. */
export function musicAudioMarkup(segments:readonly MusicSegment[],idPrefix:string,trackIndex:number):string{
  return segments.map((s,i)=>`<audio class="clip" id="${escape(idPrefix)}-${i}" src="${escape(s.src)}" data-start="${s.start.toFixed(4)}" data-media-start="${s.mediaStart.toFixed(4)}" data-duration="${s.duration.toFixed(4)}" data-track-index="${trackIndex}" data-volume="${s.volume}"></audio>`).join('');
}
