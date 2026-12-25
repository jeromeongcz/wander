import {sceneTiming} from './speech-timing.ts';

/** Estimated speech for one scene: narration and dialogue together, from the shared speech timing analysis. */
export function sceneSpeechSeconds(scene:{narration:string;dialogue:{line:string}[]}):number{
  return sceneTiming({seconds:0,narration:scene.narration,dialogue:scene.dialogue}).speech;
}

/** Scenes whose words fill too little of their time: in the video the rest is silence. A script without any words is meant to be silent. */
export function quietScenes(scenes:{title:string;seconds:number;narration:string;dialogue:{line:string}[]}[]){
  const rows=scenes.map((scene,index)=>({index,title:scene.title,seconds:scene.seconds,speech:sceneSpeechSeconds(scene)}));
  return rows.some(r=>r.speech)?rows.filter(r=>r.seconds>=6&&r.speech<r.seconds*.65):[];
}

export type SpeechWarning={index:number;title:string;seconds:number;speech:number;excess:number};

/** Scenes whose estimated speech is longer than their allocated duration. Warnings only: nothing here changes the script. */
export function speechWarnings(scenes:{title:string;seconds:number;narration:string;dialogue:{line:string}[]}[]):SpeechWarning[]{
  return scenes.flatMap((scene,index)=>{
    const t=sceneTiming(scene);
    return t.deficit>0?[{index,title:scene.title,seconds:scene.seconds,speech:t.speech,excess:t.deficit}]:[];
  });
}
