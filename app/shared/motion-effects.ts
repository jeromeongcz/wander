import type {SubjectMotionOptions} from './subject-motion.ts';
/** Allowlisted, deterministic effects supported by the shared preview and HyperFrames renderer. */
export const motionEffectCatalog = [
  {id:'subject.swing',name:'Swing',kind:'motion-swing',description:'Rotate around a hanging pivot.',category:'Subject Motion',directional:false},
  {id:'subject.sway',name:'Sway',kind:'motion-sway',description:'A gentle side-to-side rotation.',category:'Subject Motion',directional:false},
  {id:'subject.rotate',name:'Rotate',kind:'motion-rotate',description:'Turn around the selected pivot.',category:'Subject Motion',directional:false},
  {id:'subject.float',name:'Float',kind:'motion-float',description:'Drift gently up and down.',category:'Subject Motion',directional:false},
  {id:'subject.bounce',name:'Bounce',kind:'motion-bounce',description:'Bounce upward and settle back.',category:'Subject Motion',directional:false},
  {id:'subject.shake',name:'Shake',kind:'motion-shake',description:'Small rapid movements.',category:'Subject Motion',directional:false},
  {id:'subject.pulse',name:'Pulse',kind:'motion-pulse',description:'Expand and contract around the pivot.',category:'Subject Motion',directional:false},

  {id:'subject.glow',name:'Soft subject glow',kind:'subject-glow',description:'A pulsing halo around the approved subject mask.',category:'Subject',directional:false},
  {id:'subject.outline',name:'Subject outline',kind:'subject-outline',description:'A crisp golden outline around the selected silhouette.',category:'Subject',directional:false},
  {id:'subject.warm-light',name:'Warm subject light',kind:'subject-warm',description:'A warm light pulse confined to the selected subject.',category:'Subject',directional:false},
  {id:'subject.focus',name:'Dim background',kind:'subject-focus',description:'Darkens the surroundings while leaving the selected subject clear.',category:'Subject',directional:false},
  {id:'atmosphere.fog',name:'Drifting fog',kind:'fog',description:'Soft ground-level fog drifting across the frame.',category:'Atmosphere',directional:false},
  {id:'atmosphere.smoke',name:'Smoke',kind:'smoke',description:'Rising, drifting wisps of smoke across the frame.',category:'Atmosphere',directional:false},
  {id:'atmosphere.clouds',name:'Moving clouds',kind:'clouds',description:'Slow cloud bands moving across the sky.',category:'Atmosphere',directional:true},
  {id:'precipitation.rain',name:'Rain',kind:'rain',description:'Falling rain streaks.',category:'Weather',directional:true},
  {id:'precipitation.snow',name:'Snow',kind:'snow',description:'Floating snow particles.',category:'Weather',directional:false},
  {id:'water.ripples',name:'Water ripples',kind:'water',description:'Gentle, repeating surface ripples.',category:'Water',directional:false},
  {id:'water.flow',name:'Directional water flow',kind:'water-flow',description:'Screen-space water streaks moving in a chosen direction.',category:'Water',directional:true},
  {id:'fire.flame',name:'Firelight',kind:'fire',description:'A warm, softly pulsing firelight overlay.',category:'Light',directional:false},
  {id:'particles.embers',name:'Floating embers',kind:'embers',description:'Small ember particles drifting upward.',category:'Particles',directional:false},
  {id:'wind.foliage',name:'Wind',kind:'wind',description:'Fine directional wind streaks.',category:'Environment',directional:true},
  {id:'light.cinematic',name:'Cinematic light',kind:'light',description:'A soft moving light wash.',category:'Light',directional:false},
  {id:'shadow.drift',name:'Drifting shadows',kind:'shadow',description:'A slow, subtle shadow wash.',category:'Light',directional:false},
] as const;

export const isSubjectMotionPreset=(id:string)=>id.startsWith('subject.')&&['swing','sway','rotate','float','bounce','shake','pulse'].includes(id.slice(8));
export type MotionEffectPreset=typeof motionEffectCatalog[number];
export type MotionEffectConfig={id:string;presetId:MotionEffectPreset['id'];start:number;end:number;intensity:number;direction:number;speed:number};
export type MotionEffectInstance=MotionEffectConfig&{shotId:string;name:string;motionOptions?:SubjectMotionOptions;sourceJob?:string;request?:string};
export const isSubjectEffect=(id:string)=>id.startsWith('subject.');
export const motionEffectById=new Map(motionEffectCatalog.map(item=>[item.id,item]));

export function validateMotionEffect(value:unknown,seconds:number):MotionEffectConfig {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Choose one supported motion effect.');
  const v=value as Record<string,unknown>,preset=motionEffectById.get(v.presetId as MotionEffectPreset['id']);
  if(!preset)throw new Error('The effect is not in the supported effect catalog.');
  if(typeof v.start!=='number'||!Number.isFinite(v.start)||v.start<0||typeof v.end!=='number'||!Number.isFinite(v.end)||v.end<=v.start||v.end>seconds)
    throw new Error('Effect timing must stay inside the shot.');
  if(typeof v.intensity!=='number'||!Number.isFinite(v.intensity)||v.intensity<0||v.intensity>1)
    throw new Error('Effect intensity must be between 0 and 1.');
  if(typeof v.direction!=='number'||!Number.isFinite(v.direction)||v.direction<0||v.direction>=360)
    throw new Error('Effect direction must be between 0 and 359 degrees.');
  if(typeof v.speed!=='number'||!Number.isFinite(v.speed)||v.speed<0.25||v.speed>2)
    throw new Error('Effect speed must be between 0.25 and 2.');
  return {id:typeof v.id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v.id)?v.id:'',presetId:preset.id,start:v.start,end:v.end,intensity:v.intensity,direction:v.direction,speed:v.speed};
}
