// Model scripts are compiled from bounded parameters. Story text never becomes executable code.
export const scultaTemplates={
  phone:{label:'Cellphone',size:[0.074,0.15,0.009],color:'#303b4c'},
  cup:{label:'Cup',size:[0.085,0.085,0.095],color:'#4795b3'},
  chair:{label:'Chair',size:[0.46,0.46,0.9],color:'#986039'},
  table:{label:'Table',size:[1.2,0.75,0.75],color:'#986039'},
  shoebox:{label:'Shoe box',size:[0.34,0.2,0.13],color:'#a77b4c'},
  book:{label:'Book',size:[0.16,0.23,0.035],color:'#a74b42'},
};
export function suggestedTemplate(name){
  const n=String(name).toLowerCase();
  if(/\b(shoe ?box|sapatos na kahon)\b/.test(n))return 'shoebox';
  if(/\b(cell ?phone|smart ?phone|mobile phone|phone|selpon)\b/.test(n))return 'phone';
  if(/\b(cup|mug|tasa)\b/.test(n))return 'cup';
  if(/\b(chair|upuan)\b/.test(n))return 'chair';
  if(/\b(table|mesa)\b/.test(n))return 'table';
  if(/\b(book|notebook|libro)\b/.test(n))return 'book';
  return null;
}
export function objectSettings(input){
  const template=input?.template,base=scultaTemplates[template];
  if(!Object.hasOwn(scultaTemplates,template??''))throw Object.assign(new Error('Choose a supported object template.'),{status:400});
  const scale=input.scale??1,color=input.color??base.color;
  if(typeof scale!=='number'||!Number.isFinite(scale)||scale<0.25||scale>4||typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))
    throw Object.assign(new Error('Choose a valid color and scale (0.25–4).'),{status:400});
  return {template,scale,color:color.toLowerCase()};
}
export function compileObject(input){
  const {template,scale,color}=objectSettings(input),lines=[];
  const rgb=hex=>[1,3,5].map(i=>+(parseInt(hex.slice(i,i+2),16)/255).toFixed(4)).join(',');
  const part=(name,shape,paint=color,move=null)=>{
    const shift=move?' | move('+move.join(',')+')':'';
    lines.push(name+' = '+shape+shift+' | scale('+[scale,scale,scale].join(',')+') | mat("'+name+'", color=('+rgb(paint)+'))');
  };
  const box=(x,y,z,z0=0)=>'box('+[x,y,z].join(',')+', z0='+z0+')';
  switch(template){
    case 'phone':
      part('case','box(0.074,0.15,0.009,z0=0) | bevel(vertical,0.003)');
      part('screen','box(0.066,0.134,0.001,z0=0.009) | bevel(vertical,0.002)','#24536b');
      part('camera','cyl(0.002,0.001,z0=0.01,segs=16)','#101820',[0,0.069,0]);
      break;
    case 'cup':
      part('ceramic','cyl(0.04,0.095,z0=0,segs=40) | cut(cyl(0.033,0.09,z0=0.008,segs=40))');
      part('handle','torus(0.023,0.006,segs=32,rings=12) | rot(90,0,0)',color,[0.047,0,0.052]);
      break;
    case 'chair':
      part('seat',box(0.46,0.46,0.045,0.43));
      part('back',box(0.46,0.035,0.37,0.52),color,[0,0.21,0]);
      for(const [i,[x,y]] of [[-0.18,-0.18],[0.18,-0.18],[-0.18,0.18],[0.18,0.18]].entries())
        part('leg'+i,box(0.04,0.04,0.43),color,[x,y,0]);
      break;
    case 'table':
      part('top',box(1.2,0.75,0.055,0.695));
      for(const [i,[x,y]] of [[-0.5,-0.29],[0.5,-0.29],[-0.5,0.29],[0.5,0.29]].entries())
        part('leg'+i,box(0.065,0.065,0.695),color,[x,y,0]);
      break;
    case 'shoebox':
      part('base',box(0.34,0.2,0.115,0));
      part('lid',box(0.35,0.21,0.025,0.115));
      part('label',box(0.09,0.002,0.045,0.035),'#e6d9ba',[0,-0.101,0]);
      break;
    case 'book':
      part('bottom',box(0.16,0.23,0.003,0));
      part('pages',box(0.153,0.223,0.028,0.003),'#eee1c1');
      part('cover',box(0.16,0.23,0.004,0.031));
      break;
  }
  return lines.join('\n');
}
