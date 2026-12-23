/** Building blocks shared by every 3D set and prop: shaded solids with a dark outline, in the current look. */
import * as THREE from 'three';
const INK='#3a2922';
const grad=(()=>{const d=new Uint8Array([105,105,105,255,185,185,185,255,255,255,255,255]);const t=new THREE.DataTexture(d,3,1,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t;})();
let LOOK={edgeScale:1,shade:'toon'};
const seg=(n,m=1)=>LOOK.geometry?Math.max(3,Math.round(LOOK.geometry.segments*m)):n;
/** Sets and props are built with the current look: it scales the dark outline (0 removes it) and picks the shading. */
export const useLook=look=>{LOOK=look;};
const toon=(c,o={})=>LOOK.shade!=='toon'&&LOOK.shade!=='twoband'?new THREE.MeshLambertMaterial({color:c,...o}):new THREE.MeshToonMaterial({color:c,gradientMap:grad,...o});
const hulls=new Map();
const hullFor=()=>{const c=LOOK.edgeColor??INK;if(!hulls.has(c))hulls.set(c,new THREE.MeshBasicMaterial({color:c,side:THREE.BackSide}));return hulls.get(c);};
const V=(...a)=>new THREE.Vector3(...a);
function part(geo,color,{p=[0,0,0],r=[0,0,0],s=[1,1,1],edge=.03,shadow=true,mat}={}){
  const g=new THREE.Group();g.position.set(...p);g.rotation.set(...r);g.scale.set(...s);
  const m=new THREE.Mesh(geo,mat??toon(color));m.castShadow=shadow;m.receiveShadow=true;g.add(m);
  if(edge&&LOOK.edgeScale>0){const h=new THREE.Mesh(geo,hullFor());h.scale.setScalar(1+edge*LOOK.edgeScale);g.add(h);}
  return g;
}
const sph=(r=1)=>new THREE.SphereGeometry(r,seg(24),seg(16,.7));
const cap=(r,l)=>new THREE.CapsuleGeometry(r,l,seg(6,.6),seg(14));
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const cyl=(a,b,h,n=20)=>new THREE.CylinderGeometry(a,b,h,seg(n));
function limb(a,b,r,color,edge=.07){
  const A=V(...a),B=V(...b),len=A.distanceTo(B);
  const g=part(cap(r,Math.max(.001,len-2*r)),color,{edge});
  g.position.copy(A.clone().add(B).multiplyScalar(.5));
  g.quaternion.setFromUnitVectors(V(0,1,0),B.clone().sub(A).normalize());return g;
}
const flat=(w,h,color,opacity=1,p=[0,0,0],r=[0,0,0])=>{const m=new THREE.Mesh(new THREE.CircleGeometry(.5,40),new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}));m.scale.set(w,h,1);m.position.set(...p);m.rotation.set(...r);m.renderOrder=.1;return m;};

export {THREE,part,sph,cap,box,cyl,limb,flat,V,toon};
