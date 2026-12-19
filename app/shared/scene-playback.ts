import type {Effect} from './sequence-frame.ts';
/** A scene's shots joined into one timeline for the preview player. */
export type Still={at:number;src?:string};
export type ScenePart<S>={id:string;title:string;seconds:number;
  /** The shot's own native preview, when it can be compiled. */
  shot?:S;
  /** Its keyframes' pictures, shown in their place when it cannot. */
  stills:Still[];effects?:Effect[]};

export function stillAt(stills:readonly Still[],seconds:number){
  return stills.reduce<Still|undefined>((latest,still)=>still.at<=seconds+1e-7?still:latest,stills[0]);
}

export function scenePlayback<S extends {seconds:number}>(parts:readonly ScenePart<S>[]){
  let seconds=0;
  const shots=parts.map(part=>{
    const playStart=seconds;
    seconds+=part.shot?.seconds??part.seconds;
    const body=part.shot??{id:part.id,title:part.title,seconds:part.seconds,start:playStart,end:playStart+part.seconds,layers:[],audio:[],cues:[],effects:part.effects??[],stills:part.stills};
    return {...body,playStart,playEnd:seconds};
  });
  return {seconds,shots};
}
