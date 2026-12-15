// A recording with known structure: tone, silence, tone, silence, tone (24 kHz, 16-bit mono).
export function wavOf(parts,rate=24000,amplitude=.5){
  const chunks=parts.map(([kind,seconds])=>{
    const n=Math.floor(rate*seconds),buf=Buffer.alloc(n*2);
    const hz=typeof kind==='number'?kind:kind==='tone'?220:0;
    if(hz)for(let i=0;i<n;i++)buf.writeInt16LE(Math.round(Math.sin(2*Math.PI*hz*i/rate)*amplitude*32767),i*2);
    return buf;
  });
  const data=Buffer.concat(chunks),head=Buffer.alloc(44);
  head.write('RIFF',0);head.writeUInt32LE(36+data.length,4);head.write('WAVEfmt ',8);head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(1,22);
  head.writeUInt32LE(rate,24);head.writeUInt32LE(rate*2,28);head.writeUInt16LE(2,32);head.writeUInt16LE(16,34);head.write('data',36);head.writeUInt32LE(data.length,40);
  return Buffer.concat([head,data]);
}


/** Several speakers: each cue is a tone of its own pitch, placed at its planned time, with silence between. */
export function multiSpeakerRecording(cues,total,pitchOf){
  const parts=[];let at=0;
  for(const cue of [...cues].sort((a,b)=>a.start-b.start)){
    // Speakers breathe: a quarter second of room at each end of the slot, so the planned cut lands in silence.
    const from=Math.min(cue.start+.25,cue.end-.1),to=Math.max(from+.1,cue.end-.25);
    if(from>at)parts.push(['quiet',from-at]);
    parts.push([pitchOf(cue),to-from]);at=to;
  }
  if(total>at)parts.push(['quiet',total-at]);
  return wavOf(parts);
}
