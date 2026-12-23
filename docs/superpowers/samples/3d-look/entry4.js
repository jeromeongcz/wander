import * as THREE from 'three';
import {environment,kariton} from './entry2.js';
const INK='#34231d';
// 2D stickman drawn on a canvas, then stood up in the 3D world as a flat cut-out
function stickCanvas(){
  const W=512,H=1024,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  x.lineCap='round';x.lineJoin='round';
  const line=(pts,w,col)=>{x.strokeStyle=col;x.lineWidth=w;x.beginPath();x.moveTo(...pts[0]);for(const p of pts.slice(1))x.lineTo(...p);x.stroke();};
  const limb=(pts,w,col)=>{line(pts,w+16,INK);line(pts,w,col);};
  const skin='#f6cfa6',shirt='#3fa092',pants='#34446a';
  limb([[250,560],[236,720],[226,880]],34,pants);limb([[270,560],[300,720],[330,880]],34,pants);
  for(const [fx,fy,dx] of [[226,880,-36],[330,880,40]]){x.fillStyle='#e48f3e';x.strokeStyle=INK;x.lineWidth=10;x.beginPath();x.ellipse(fx+dx/2,fy+22,48,22,0,0,7);x.fill();x.stroke();}
  limb([[258,350],[258,560]],96,shirt);
  limb([[215,380],[150,470],[165,560]],30,skin);
  limb([[300,380],[380,330],[395,215]],30,skin);
  for(const [hx,hy] of [[165,575],[398,198]]){x.fillStyle=skin;x.strokeStyle=INK;x.lineWidth=9;x.beginPath();x.arc(hx,hy,24,0,7);x.fill();x.stroke();}
  // head
  x.fillStyle=skin;x.strokeStyle=INK;x.lineWidth=11;x.beginPath();x.arc(256,215,112,0,7);x.fill();x.stroke();
  // cap
  x.fillStyle='#efb740';x.beginPath();x.arc(256,205,112,Math.PI*1.06,Math.PI*1.94);x.closePath();x.fill();x.stroke();
  x.beginPath();x.ellipse(300,198,86,16,.06,0,7);x.fill();x.stroke();
  // face: dot eyes, small smile
  x.fillStyle=INK;for(const ex of [216,296]){x.beginPath();x.arc(ex,232,10,0,7);x.fill();}
  x.strokeStyle=INK;x.lineWidth=8;x.beginPath();x.arc(256,252,30,.2,Math.PI-.2);x.stroke();
  x.fillStyle='rgba(240,120,110,.45)';for(const bx of [190,322]){x.beginPath();x.ellipse(bx,262,17,10,0,0,7);x.fill();}
  return c;
}
function cutout(h=2.9){
  const tex=new THREE.CanvasTexture(stickCanvas());tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const w=h*.5,g=new THREE.Group();
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.4,side:THREE.DoubleSide}));
  m.position.y=h/2;m.castShadow=true;
  m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tex,alphaTest:.4});
  g.add(m);
  const sh=new THREE.Mesh(new THREE.CircleGeometry(.5,40),new THREE.MeshBasicMaterial({color:'#2a2118',transparent:true,opacity:.3,depthWrite:false}));
  sh.scale.set(1.0,.45,1);sh.rotation.x=-Math.PI/2;sh.position.y=.012;g.add(sh);
  return g;
}
export function shoot4(which,w,h){
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(2);renderer.setSize(w,h);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
  document.body.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color('#bfe0ea');
  scene.fog=new THREE.Fog('#d9ecee',34,95);
  scene.add(new THREE.HemisphereLight('#fff1d6','#86a8a0',.95));
  const key=new THREE.DirectionalLight('#fff0cf',2.2);key.position.set(7,11,9);key.castShadow=true;key.shadow.mapSize.set(4096,4096);Object.assign(key.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:50});key.shadow.radius=5;key.shadow.bias=-.0003;key.shadow.normalBias=.03;scene.add(key);
  const rim=new THREE.DirectionalLight('#bfe0ff',1.2);rim.position.set(-7,6,-9);scene.add(rim);
  scene.add(environment());
  const cam=new THREE.PerspectiveCamera(40,w/h,.1,300);
  const o=kariton();o.position.set(4.4,0,2.2);o.rotation.y=-.45;o.scale.setScalar(.9);scene.add(o);
  const c=cutout(2.9);c.position.set(-.5,0,3.4);scene.add(c);
  if(which==='scene'){cam.position.set(1.3,2.0,10.4);cam.lookAt(.9,1.7,0);}
  if(which==='angled'){cam.position.set(-5,2.3,9.5);cam.lookAt(1.5,1.6,1);}
  renderer.render(scene,cam);return renderer.domElement.toDataURL('image/png');
}
window.shoot=shoot4;
