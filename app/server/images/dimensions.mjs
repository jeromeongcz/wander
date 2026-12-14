// SDXL and Animagine work best near 1024 pixels on the long side. All sizes are multiples of 8.
export const sizes={
  draft:{landscape:[1024,576],portrait:[576,1024],square:[768,768]},
  standard:{landscape:[1152,648],portrait:[648,1152],square:[896,896]},
  high:{landscape:[1344,768],portrait:[768,1344],square:[1024,1024]},
};
export const orientationOf=format=>format==='9:16'?'portrait':format==='1:1'?'square':'landscape';
/** Backgrounds follow the project's shape. Characters are portrait and objects square, since they become separate layers. */
export const shapes=['auto','landscape','portrait','square'];
export function dimensions(quality,format,kind='background',shape='auto'){
  const row=sizes[quality];
  if(!row)throw new Error('Choose Draft, Standard, or High quality.');
  if(!shapes.includes(shape))throw new Error('Choose a valid picture shape.');
  if(shape!=='auto')return row[shape];
  return row[kind==='character'?'portrait':kind==='object'?'square':orientationOf(format)];
}
