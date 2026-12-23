/** 3D models of props and vehicles. A model with no entry here is drawn as a flat cut-out of its 2D picture, and reported. */
import {THREE,part,sph,cap,box,cyl,flat,V}from './kit.mjs';
function kariton(){
  const g=new THREE.Group(),wood='#b9824a',woodL='#cf9a5e',dark='#7a512f',iron='#4b4a55';
  g.add(part(box(2.4,.14,1.3),wood,{p:[0,.9,0],edge:.02}));
  for(const sz of [-.62,.62]){g.add(part(box(2.4,.5,.07),wood,{p:[0,1.15,sz],edge:.025}));for(let i=-2;i<=2;i++)g.add(part(box(.02,.5,.075),dark,{p:[i*.48,1.15,sz],edge:0,shadow:false}));g.add(part(box(2.42,.06,.1),dark,{p:[0,1.42,sz],edge:.04}));}
  for(const sx of [-1.2,1.2])g.add(part(box(.07,.5,1.3),wood,{p:[sx,1.15,0],edge:.025}),part(box(.1,.06,1.3),dark,{p:[sx,1.42,0],edge:.04}));
  for(const sx of [-.9,.9])g.add(part(box(.08,.04,1.34),iron,{p:[sx,.97,0],edge:.05,shadow:false}));
  for(const sz of [-.75,.75]){g.add(part(new THREE.TorusGeometry(.52,.06,14,40),dark,{p:[0,.54,sz],edge:.04}));g.add(part(new THREE.TorusGeometry(.46,.018,8,40),iron,{p:[0,.54,sz+.0],edge:0}));
    g.add(part(cyl(.09,.09,.14,16),iron,{p:[0,.54,sz],r:[Math.PI/2,0,0],edge:.05}));
    for(let i=0;i<8;i++)g.add(part(box(.045,.98,.045),dark,{p:[0,.54,sz],r:[0,0,i*Math.PI/8],edge:.06}));}
  g.add(part(cyl(.04,.04,2.2,12),iron,{p:[0,.54,0],r:[Math.PI/2,0,0],edge:.06}));
  g.add(part(cap(.05,1.7),dark,{p:[1.95,.98,0],r:[0,0,Math.PI/2-.1],edge:.05}));
  for(const sx of [-1.12,1.12])for(const sz of [-.58,.58])g.add(part(cyl(.035,.035,2.0,10),dark,{p:[sx,2.4,sz],edge:.06}));
  // scalloped awning
  g.add(part(box(2.7,.07,1.7),'#df534c',{p:[0,3.4,0],r:[0,0,.04],edge:.03}));
  for(let i=0;i<5;i++)g.add(part(box(.27,.075,1.72),'#fff3dc',{p:[-1.08+i*.54,3.405,0],r:[0,0,.04],edge:0,shadow:false}));
  for(let i=0;i<9;i++)g.add(part(new THREE.CylinderGeometry(.15,.15,.07,16,1,false,0,Math.PI),i%2?'#fff3dc':'#df534c',{p:[-1.2+i*.3,3.27,.85],r:[Math.PI/2,0,Math.PI/2],edge:.04}));
  // goods: fruit, bananas, crate
  const fruit=[['#f0a53e',-.85,.25],['#f0a53e',-.5,.3],['#e04b47',-.15,.28],['#7dbb5e',.2,.3],['#f0a53e',-.7,-.15],['#e04b47',-.3,-.2],['#7dbb5e',.05,-.2],['#e04b47',.4,-.1]];
  for(const [c,x,z] of fruit){g.add(part(sph(.19),c,{p:[x,1.12,z],edge:.05}),part(cyl(.012,.012,.07,6),'#5a3c24',{p:[x,1.3,z],edge:0}),part(sph(.05),'#5fa04e',{p:[x+.05,1.3,z],s:[1.4,.4,.8],edge:.06}));}
  const bc=new THREE.CatmullRomCurve3([V(0,0,0),V(.12,-.2,.03),V(.2,-.45,.02),V(.18,-.7,0)]);
  for(let i=0;i<5;i++){const b=part(new THREE.TubeGeometry(bc,16,.045,10),'#f1d24b',{p:[.8+i*.035,1.55,.05+i*.05],r:[0,.2*i,.05*i],edge:.08});g.add(b);}
  g.add(part(box(.55,.38,.5),woodL,{p:[.9,1.16,-.28],r:[0,.3,0],edge:.04}));
  // hanging lantern bulb and scale
  g.add(part(cyl(.006,.006,.4,6),iron,{p:[0,3.2,.4],edge:0}),part(sph(.09),'#fff0b8',{p:[0,2.98,.4],edge:.06,mat:new THREE.MeshBasicMaterial({color:'#fff0b8'})}));
  g.add(part(cyl(.006,.006,.5,6),iron,{p:[-.7,3.1,.45],edge:0}),part(new THREE.TorusGeometry(.18,.02,8,24),iron,{p:[-.7,2.78,.45],r:[Math.PI/2,0,0],edge:.05}));
  g.add(flat(3.2,1.7,'#2a2118',.3,[.2,.012,0],[-Math.PI/2,0,0]));
  return g;
}

export const solidProps={cart:kariton,kariton};
export const solidFor=id=>{const key=Object.keys(solidProps).find(k=>String(id).toLowerCase().includes(k));return key?solidProps[key]:null;};
