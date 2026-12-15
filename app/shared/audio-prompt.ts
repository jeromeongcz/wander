// A prompt for an outside audio tool. The wording is the approved line, never rewritten; the recording is uploaded back.
export function audioPrompt({kind,words,language,speaker,direction,seconds}:{kind:string;words:string;language:string;speaker?:string;direction?:string;seconds:number}){
  const speech=kind==='narration'||kind==='dialogue',length=`Target duration: ${seconds.toFixed(1)} seconds`;
  if(!speech)return [`Create this sound:\n${words.trim()}`,length,'Deliver only this sound, with no speech or music.'].join('\n');
  return [`Say exactly these words:\n${words.trim()}`,`Language: ${language}`,`Voice: ${speaker?.trim()||'Narrator'}`,
    direction?.trim()?`Delivery: ${direction.trim()}`:'',length,'Deliver only the spoken words, with no music or sound effects.'].filter(Boolean).join('\n');
}
