// Scene Editor's camera presets, expressed in the camera adjustment the server already validates and both renderers draw.
export type Camera={pan:number;tilt:number;zoom:number;shake:number;easing:'smooth'|'linear'|'ease-in'|'ease-out'|'ease-in-out'};
export type PresetId='planned'|'static'|'zoom-in'|'zoom-out'|'pan-left'|'pan-right'|'tilt-up'|'tilt-down'|'handheld';
type Amounts=Pick<Camera,'pan'|'tilt'|'zoom'|'shake'>;

const still:Amounts={pan:0,tilt:0,zoom:0,shake:0};
// The amounts match what the same authored directions produce, so 100% looks like a planned move.
export const cameraPresets:{id:PresetId;label:string;amounts?:Amounts}[]=[
  {id:'planned',label:'As planned'},
  {id:'static',label:'Static',amounts:still},
  {id:'zoom-in',label:'Slow zoom in',amounts:{...still,zoom:.12}},
  {id:'zoom-out',label:'Slow zoom out',amounts:{...still,zoom:-.08}},
  {id:'pan-left',label:'Pan left',amounts:{...still,pan:-.09}},
  {id:'pan-right',label:'Pan right',amounts:{...still,pan:.09}},
  {id:'tilt-up',label:'Tilt up',amounts:{...still,tilt:-.065}},
  {id:'tilt-down',label:'Tilt down',amounts:{...still,tilt:.065}},
  {id:'handheld',label:'Subtle handheld',amounts:{...still,shake:.005}},
];

export function presetCamera(id:PresetId,intensity:number):Camera|null{
  const amounts=cameraPresets.find(preset=>preset.id===id)?.amounts;
  return amounts?{pan:amounts.pan*intensity,tilt:amounts.tilt*intensity,zoom:amounts.zoom*intensity,shake:amounts.shake*intensity,easing:'smooth'}:null;
}

export function savedCameraChoice(saved?:{intensity?:number;camera?:Camera}):{preset:PresetId|'custom';intensity:number}{
  const intensity=saved?.intensity??1,camera=saved?.camera;
  if(!camera)return {preset:'planned',intensity};
  const same=(a:number,b:number)=>Math.abs(a-b)<1e-6;
  const found=cameraPresets.find(({id})=>{const made=presetCamera(id,intensity);
    return made&&camera.easing===made.easing&&same(camera.pan,made.pan)&&same(camera.tilt,made.tilt)&&same(camera.zoom,made.zoom)&&same(camera.shake,made.shake);});
  return {preset:found?.id??'custom',intensity};
}
