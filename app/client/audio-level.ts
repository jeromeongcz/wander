/** Sets how loud a sound plays. An iPhone ignores the volume of a sound on a page, so there it goes through a gain of our own; everywhere else the plain volume is used. */
let context:AudioContext|undefined;
const gains=new WeakMap<HTMLMediaElement,GainNode>();
// Since iOS 15 the volume reads as changed at first and goes back a moment later, so it is looked at twice.
const probe=new Audio();probe.volume=.5;
let obeys=probe.volume===.5;
setTimeout(()=>{obeys&&=probe.volume===.5;},50);
const audio=()=>context??=new AudioContext();
/** Call this from the tap that starts playing: an iPhone lets a page make sound only from a tap. */
export function wakeAudio(){
  if(obeys)return;
  // Without this the phone's silent switch would mute the preview, which it does not do to an ordinary sound.
  const session=(navigator as {audioSession?:{type:string}}).audioSession;if(session)try{session.type='playback';}catch{/* not offered here */}
  void audio().resume();
}
export function setLevel(element:HTMLMediaElement,volume:number){
  const level=Math.max(0,Math.min(1,volume));
  if(obeys){element.volume=level;return;}
  let gain=gains.get(element);
  // A sound can be led through a gain only once, for as long as it lives.
  if(!gain){gain=audio().createGain();audio().createMediaElementSource(element).connect(gain);gain.connect(audio().destination);gains.set(element,gain);}
  gain.gain.value=level;
}
/** Lets go of a sound that is not used any more. */
export function dropLevel(element:HTMLMediaElement){gains.get(element)?.disconnect();}
