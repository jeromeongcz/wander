// Instrumental music the app plays itself: a beat, plucked strings, a soft pad and bells, worked out from a mood and a seed. No recording, sample or known song is used.
const RATE=44100;
const hz=midi=>440*2**((midi-69)/12);
function random(seed){let s=seed>>>0||1;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const major=[0,2,4,5,7,9,11],minor=[0,2,3,5,7,8,10];
// degrees are scale steps from 0; root is the MIDI note of the home chord.
const styles={
  happy:{bpm:112,beats:4,scale:major,root:55,chords:[0,3,4,0,5,3,4,4],bells:.12,busy:.75,beat:1},
  calm:{bpm:72,beats:4,scale:major,root:53,chords:[0,5,3,4,0,2,3,4],bells:0,busy:.35,beat:.55},
  sad:{bpm:64,beats:4,scale:minor,root:52,chords:[0,5,2,6,0,3,4,4],bells:0,busy:.3,beat:.3},
  tense:{bpm:88,beats:4,scale:minor,root:50,chords:[0,0,5,4,0,0,3,4],bells:0,busy:.2,beat:.7},
  hopeful:{bpm:84,beats:4,scale:major,root:55,chords:[0,4,5,3,0,4,3,4],bells:.06,busy:.5,beat:.7},
  christmas:{bpm:92,beats:3,scale:major,root:55,chords:[0,3,4,0,5,1,4,0],bells:.5,busy:.55,beat:.45},
};
/** Harana: a guitar in three, bass then two strums, with a bandurria-like tremolo tune over it. */
const harana={bpm:96,beats:3};

/** `seconds` of music as 16-bit mono samples. The same mood, style and seed always give the same music. */
export function composeMusic({mood='calm',filipino=false,seed=1,seconds=64}={}){
  const style={...styles[mood]??styles.calm,...(filipino?{...harana,bpm:mood==='sad'||mood==='calm'?78:mood==='happy'?112:harana.bpm}:{})},next=random(seed);
  const beat=60/style.bpm,bar=beat*style.beats,bars=Math.max(4,Math.round(seconds/bar/4)*4),length=Math.ceil((bars*bar+2.5)*RATE),mix=new Float32Array(length);
  const note=(degree,octave=0)=>{const n=style.scale.length;return style.root+12*(octave+Math.floor(degree/n))+style.scale[((degree%n)+n)%n];};
  // A plucked string: a burst of noise going round a loop that dulls it a little each time.
  const pluck=(at,midi,level,decay=.996,bright=.5)=>{
    const period=Math.max(2,Math.round(RATE/hz(midi))),loop=new Float32Array(period),start=Math.floor(at*RATE),end=Math.min(length,start+RATE*2.4);
    let last=0;for(let i=0;i<period;i++){const v=next()*2-1;last=last+(v-last)*bright;loop[i]=last;}
    for(let i=start,k=0;i<end;i++,k=(k+1)%period){const v=loop[k];mix[i]+=v*level;loop[k]=decay*.5*(v+loop[(k+1)%period]);}
  };
  const tone=(at,long,midi,level,{attack=.6,bell=false}={})=>{
    const f=hz(midi),start=Math.floor(at*RATE),size=Math.floor(long*RATE);
    for(let i=0;i<size&&start+i<length;i++){const t=i/RATE,left=long-t;
      const env=bell?Math.exp(-t*3.2):Math.min(1,t/attack)*Math.min(1,left/.8);
      mix[start+i]+=level*env*(bell?Math.sin(2*Math.PI*f*t)+.35*Math.sin(2*Math.PI*f*2.76*t)*Math.exp(-t*5):Math.sin(2*Math.PI*f*t)+.3*Math.sin(4*Math.PI*f*t)+.12*Math.sin(2*Math.PI*f*1.003*t));}
  };
  // The beat: a kick that drops in pitch, a snare of noise over a short tone, and a shaker. `grain` keeps its noise apart from the tune's.
  const grain=random(seed^0x5bd1e995);
  const drum=(at,kind,level)=>{
    const start=Math.floor(at*RATE),size=Math.floor(RATE*(kind==='kick'?.28:kind==='snare'?.18:.05));let phase=0,low=0;
    for(let i=0;i<size&&start+i<length;i++){const t=i/RATE,v=grain()*2-1;
      if(kind==='kick'){phase+=2*Math.PI*(48+95*Math.exp(-t*32))/RATE;mix[start+i]+=level*Math.exp(-t*13)*Math.sin(phase);}
      else if(kind==='snare')mix[start+i]+=level*Math.exp(-t*24)*(v*.7+.45*Math.sin(2*Math.PI*185*t));
      else{low+=(v-low)*.35;mix[start+i]+=level*Math.exp(-t*70)*(v-low);}}
  };
  const swing=mood==='calm'||mood==='hopeful'?.12:0;
  const drums=(at,b)=>{
    // The first bars and the last leave room, so it comes in and goes out gently.
    if(b<2||b>=bars-1)return;const l=style.beat;
    if(style.beats===3){drum(at,'kick',.42*l);drum(at+beat,'shaker',.3*l);drum(at+2*beat,b%2?'snare':'shaker',(b%2?.16:.3)*l);if(b%4===3)drum(at+2.5*beat,'shaker',.2*l);return;}
    drum(at,'kick',.5*l);drum(at+(b%2?2.5:2)*beat,'kick',.36*l);if(mood!=='sad'){drum(at+beat,'snare',.3*l);drum(at+3*beat,'snare',.3*l);}
    for(let k=0;k<8;k++)if(mood!=='sad'||k%2)drum(at+(k/2+(k%2?swing:0))*beat,'shaker',(k%2?.13:.2)*l);
  };
  let tune=4;
  for(let b=0;b<bars;b++){
    const at=b*bar,root=style.chords[b%style.chords.length],chord=[root,root+2,root+4];
    for(const d of chord)tone(at,bar+.8,note(d),filipino?.012:mood==='tense'?.05:.032);
    drums(at,b);
    if(filipino){
      pluck(at,note(root,-1),.34,.997,.35);
      for(let k=1;k<style.beats;k++)chord.forEach((d,i)=>pluck(at+k*beat+i*.014,note(d),.13));
    }else{
      pluck(at,note(root,-1),mood==='tense'?.36:.28,.997,.3);
      const steps=style.beats*2;for(let k=1;k<steps;k++)if(next()<style.busy+(k%2?0:.25))pluck(at+k*beat/2,note(chord[k%3]+(k%4===3?7:0)),.14);
    }
    // The tune walks to a nearby note and rests at the end of each phrase.
    if(b%4!==3||next()<.3)for(let k=0;k<style.beats;k++){
      if(next()>(filipino?.7:style.busy*.7))continue;
      tune=Math.max(2,Math.min(11,tune+Math.round((next()-.5)*4)));const degree=k===0?root+[0,2,4][Math.floor(next()*3)]+7:root%7+tune,when=at+k*beat;
      if(filipino)for(let r=0;r<Math.round(beat/.085)-1;r++)pluck(when+r*.085,note(degree),.075*(1-r*.05),.99,.7);
      else pluck(when,note(degree),.17,.997,.6);
    }
    if(style.bells&&next()<style.bells+.2)tone(at+beat*Math.floor(next()*style.beats),1.6,note(chord[Math.floor(next()*3)],2),.05,{bell:true});
  }
  let peak=0;for(const v of mix)peak=Math.max(peak,Math.abs(v));
  const scale=.7/Math.max(.001,peak),out=new Int16Array(length);
  for(let i=0;i<length;i++)out[i]=Math.round(Math.max(-1,Math.min(1,mix[i]*scale*Math.min(1,i/2000,(length-i)/20000)))*32767);
  return {samples:out,rate:RATE,seconds:length/RATE};
}
/** The same music as a WAV file. */
export function musicFile(options){
  const {samples,rate}=composeMusic(options),head=Buffer.alloc(44),data=Buffer.from(samples.buffer,samples.byteOffset,samples.byteLength);
  head.write('RIFF',0);head.writeUInt32LE(36+data.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(1,22);
  head.writeUInt32LE(rate,24);head.writeUInt32LE(rate*2,28);head.writeUInt16LE(2,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(data.length,40);
  return Buffer.concat([head,data]);
}
