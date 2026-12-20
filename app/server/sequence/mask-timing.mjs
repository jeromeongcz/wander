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


/** Longest continuous interval where one still mask matches the displayed frame without a blend. */
export function visibleMaskRange(shot,assetId,fps=30){
  if(!assetId||!Number.isInteger(fps)||fps<=0||!Number.isFinite(shot?.seconds)||shot.seconds<=0)return null;
  const layers=(shot.layers??[]).filter(layer=>layer.frames?.some(frame=>frame.src===assetId)||
    layer.actionSchedule?.states?.some(state=>state.frame.src===assetId));
  let best=null,run=null;
  for(let i=0;i<Math.ceil(shot.seconds*fps);i++){
    const at=i/fps;
    const visible=layers.some(layer=>{
      const frames=sequenceFramesAt(layer,at,fps);
      return frames.length===1&&frames[0].frame.src===assetId&&frames[0].alpha===1;
    });
    if(visible){
      if(!run)run={start:at,end:at};
      run.end=Math.min(shot.seconds,(i+1)/fps);
      if(!best||run.end-run.start>best.end-best.start+1e-8)best={...run};
    }else run=null;
  }
  return best;
}
