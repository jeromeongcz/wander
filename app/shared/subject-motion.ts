export const subjectMotionKinds=['motion-swing','motion-sway','motion-rotate','motion-float','motion-bounce','motion-shake','motion-pulse'] as const;
export type SubjectMotionKind=typeof subjectMotionKinds[number];
export type SubjectMotionOptions={pivotX:number;pivotY:number;amount:number;rate:number;loop:boolean;damping:number};
export const defaultSubjectMotion:SubjectMotionOptions={pivotX:.5,pivotY:.15,amount:.5,rate:1,loop:true,damping:0};
export const isSubjectMotion=(kind:string):kind is SubjectMotionKind=>(subjectMotionKinds as readonly string[]).includes(kind);
export function validateSubjectMotion(value:unknown):SubjectMotionOptions{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Choose subject motion settings.');
  const v=value as Record<string,unknown>;
  for(const key of ['pivotX','pivotY','amount','damping'] as const)
    if(typeof v[key]!=='number'||!Number.isFinite(v[key])||v[key]<0||v[key]>1)throw new Error('Motion '+key+' must be between 0 and 1.');
  if(typeof v.rate!=='number'||!Number.isFinite(v.rate)||v.rate<.25||v.rate>2||typeof v.loop!=='boolean')throw new Error('Choose a motion rate between 0.25 and 2 and a loop setting.');
  return {pivotX:v.pivotX as number,pivotY:v.pivotY as number,amount:v.amount as number,damping:v.damping as number,rate:v.rate,loop:v.loop};
}
/** Source-space transforms keep the pivot attached to the original artwork. */
export function subjectMotionTransform(kind:SubjectMotionKind,o:SubjectMotionOptions,seconds:number,duration:number,w:number,h:number){
  if(seconds<=0||seconds>=duration)return {angle:0,dx:0,dy:0,scale:1};
  const t=Math.max(0,Math.min(seconds,duration)),cycle=t*o.rate,phase=cycle*Math.PI*2;
  const edge=Math.min(1,t/.08,(duration-t)/.08);
  const envelope=Math.exp(-o.damping*t*2)*(o.loop?Math.max(0,edge):Math.sin(Math.PI*Math.min(1,t/Math.max(.001,duration))));
  const wave=Math.sin(phase)*o.amount*envelope;
  let angle=0,dx=0,dy=0,scale=1;
  if(kind==='motion-swing'||kind==='motion-sway')angle=wave*(kind==='motion-swing'?Math.PI/4:Math.PI/8);
  if(kind==='motion-rotate'){
    if(o.loop&&o.amount>0){
      const turns=Math.max(1,Math.round(duration*o.rate*o.amount)),k=o.damping*2;
      const progress=k>0?(1-Math.exp(-k*t))/(1-Math.exp(-k*duration)):t/duration;
      angle=turns*Math.PI*2*progress;
    }else if(!o.loop)angle=envelope*Math.PI*2*o.amount;
  }
  if(kind==='motion-float')dy=wave*h*.06;
  if(kind==='motion-bounce')dy=-Math.abs(wave)*h*.07;
  if(kind==='motion-shake'){dx=wave*w*.012;dy=Math.sin(phase*1.7)*o.amount*envelope*h*.008;}
  if(kind==='motion-pulse')scale=1+wave*.12;
  return {angle,dx,dy,scale};
}
