/** Sets how loud a sound plays. An iPhone ignores the volume of a sound on a page, so there it goes through a gain of our own; everywhere else the plain volume is used. */
let context:AudioContext|undefined;
const gains=new WeakMap<HTMLMediaElement,GainNode>();
// Since iOS 15 the volume reads as changed at first and goes back a moment later, so it is looked at twice.
const probe=new Audio();probe.volume=.5;
let obeys=probe.volume===.5;
setTimeout(()=>{obeys&&=probe.volume===.5;},50);
const audio=()=>context??=new AudioContext();
/** True on an iPhone: there the preview plays its sounds from memory, on the one sound path of the page. */
export const playsFromMemory=()=>!obeys;
export const soundPath=audio;
/** Call this from the tap that starts playing: an iPhone lets a page make sound only from a tap. `broken` replaces a path that says it works but was not heard. */
export function wakeAudio(broken=false){
  if(obeys)return;
  // Without this the phone's silent switch would mute the preview, which it does not do to an ordinary sound.
  const session=(navigator as {audioSession?:{type:string}}).audioSession;if(session)try{session.type='playback';}catch{/* not offered here */}
  // Leaving the browser can put the sound path to sleep, and it does not always wake: a new one made in the tap does play.
  if(context&&(broken||context.state!=='running')){void context.close().catch(()=>{});context=undefined;}
  void audio().resume();
}
/** Whether a sound is tied to a sound path that is gone. It stays silent, so it has to be made again. */
export function isStale(element:HTMLMediaElement){const gain=gains.get(element);return !!gain&&gain.context!==context;}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void context?.resume().catch(()=>{});});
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
