import {sequenceFramesAt} from '../../shared/sequence-frame.ts';

/** Find the first displayed output frame for each selected artwork asset. */
export function resolveMaskFrameTimes(shot, assetIds, fps=30){
  if(!Number.isInteger(fps)||fps<=0||!Number.isFinite(shot?.seconds)||shot.seconds<=0)throw new Error('Invalid shot timing.');
  const first=new Map(),wanted=new Set(assetIds);
  for(let frame=0;frame<Math.ceil(shot.seconds*fps);frame++){
    const time=frame/fps;
    for(const layer of shot.layers)for(const display of sequenceFramesAt(layer,time,fps)){
      const id=display.frame.src;
      if(wanted.has(id)&&!first.has(id))first.set(id,time);
    }
    if(first.size===wanted.size)break;
  }
  const times=assetIds.map(id=>first.get(id));
  if(times.some((t,i)=>t===undefined||(i>0&&t<=times[i-1])))throw new Error('Choose distinct visible states in their actual timeline order.');
  return times;
}
