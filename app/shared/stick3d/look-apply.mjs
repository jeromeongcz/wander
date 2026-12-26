/** Turns a built set into a look: colours are graded, shading is replaced, grain and layers are applied. Deterministic: no random or fetched data. */
import * as THREE from 'three';

const lum=(r,g,b)=>.299*r+.587*g+.114*b;
const mixc=(a,b,t)=>a+(b-a)*t;
const hex=h=>{const c=new THREE.Color(h);return c.getRGB({r:0,g:0,b:0},THREE.SRGBColorSpace);};
/** Grades one colour in place, in sRGB so a grade means what it looks like. */
export function gradeColor(color,grade={}){
  if(!Object.keys(grade).length)return color;
  let {r,g,b}=color.getRGB({r:0,g:0,b:0},THREE.SRGBColorSpace);
  const l=lum(r,g,b);
  if(grade.gray){r=mixc(r,l,grade.gray);g=mixc(g,l,grade.gray);b=mixc(b,l,grade.gray);}
  if(grade.sat!==undefined){const k=lum(r,g,b);r=mixc(k,r,grade.sat);g=mixc(k,g,grade.sat);b=mixc(k,b,grade.sat);}
  if(grade.contrast){r=(r-.5)*grade.contrast+.5;g=(g-.5)*grade.contrast+.5;b=(b-.5)*grade.contrast+.5;}
  if(grade.tint){r*=grade.tint[0];g*=grade.tint[1];b*=grade.tint[2];}
  if(grade.duo){const k=Math.max(0,Math.min(1,lum(r,g,b))),A=hex(grade.duo[0]),B=hex(grade.duo[1]);r=mixc(A.r,B.r,k);g=mixc(A.g,B.g,k);b=mixc(A.b,B.b,k);}
  if(grade.mul){r*=grade.mul;g*=grade.mul;b*=grade.mul;}
  return color.setRGB(Math.max(0,Math.min(1,r)),Math.max(0,Math.min(1,g)),Math.max(0,Math.min(1,b)),THREE.SRGBColorSpace);
}

/** A repeating grain tile from a fixed seed: the same pixels every time, so frames next to each other never shimmer. */
let grainTile=null;const repeated=new Map();
export function grainTexture(kind='wood',repeat=1){
  if(!grainTile)makeGrain();
  if(repeat<=1)return grainTile;
  const n=Math.min(40,Math.round(repeat));
  if(!repeated.has(n)){const t=grainTile.clone();t.repeat.set(n,n);t.needsUpdate=true;repeated.set(n,t);}
  return repeated.get(n);
}
function makeGrain(){
  const n=128,data=new Uint8Array(n*n*4);let seed=20260101;
  const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const noise=new Float32Array(n*n);for(let i=0;i<noise.length;i++)noise[i]=next();
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const ring=Math.sin((y*.35+noise[(x%16)*n+(y%n)]*3)*1)*.5+.5,fleck=noise[y*n+x]>.97?-.35:0,v=Math.max(0,Math.min(1,.78+ring*.18+fleck));
    const o=(y*n+x)*4;data[o]=data[o+1]=data[o+2]=Math.round(v*255);data[o+3]=255;
  }
  grainTile=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);grainTile.wrapS=grainTile.wrapT=THREE.RepeatWrapping;grainTile.colorSpace=THREE.SRGBColorSpace;grainTile.needsUpdate=true;
}
export const releaseGrain=()=>{grainTile?.dispose();for(const t of repeated.values())t.dispose();repeated.clear();grainTile=null;};

const bands=n=>{const d=new Uint8Array(n*4);for(let i=0;i<n;i++){const v=Math.round(255*(.4+.6*i/(n-1)));d.set([v,v,v,255],i*4);}const t=new THREE.DataTexture(d,n,1,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t;};
let twoBand=null;

export function applyLook(root,look,scene=null){
  const done=new Map();
  const convert=m=>{
    if(done.has(m))return done.get(m);
    let out=m;
    if(m.side===THREE.BackSide&&m.isMeshBasicMaterial&&!m.vertexColors){out=m;m.color.set(look.edgeColor);}
    else if(m.isMeshToonMaterial||m.isMeshLambertMaterial){
      const color=gradeColor(m.color.clone(),look.grade);
      if(look.shade==='toon')out=Object.assign(m,{color});
      else if(look.shade==='twoband'){twoBand??=bands(2);out=Object.assign(m,{color,gradientMap:twoBand});}
      else{out=new THREE.MeshLambertMaterial({color,flatShading:look.shade==='flat',map:m.map??null,depthWrite:m.depthWrite});out.userData.keep=m.userData.keep;m.dispose?.();}
    }else if(m.color&&!m.vertexColors)gradeColor(m.color,look.grade);
    done.set(m,out);return out;
  };
  root.traverse(o=>{
    if(!o.isMesh||Array.isArray(o.material))return;
    o.material=convert(o.material);
    if(look.surface?.grain&&o.material.isMeshLambertMaterial&&!o.material.userData.keep){
      o.geometry.computeBoundingBox();const size=o.geometry.boundingBox.getSize(new THREE.Vector3());
      const map=grainTexture(look.surface.grain,Math.max(size.x*o.scale.x,size.y*o.scale.y,size.z*o.scale.z)/1.5);
      if(o.material.map!==map){o.material=o.material.clone();o.material.map=map;o.material.needsUpdate=true;}
    }
    const colors=o.geometry.getAttribute('color');
    if(colors&&o.material.vertexColors&&!o.geometry.userData.graded){
      const c=new THREE.Color();for(let i=0;i<colors.count;i++){c.setRGB(colors.getX(i),colors.getY(i),colors.getZ(i),THREE.SRGBColorSpace);gradeColor(c,look.grade);colors.setXYZ(i,c.r,c.g,c.b);}
      o.geometry.userData.graded=true;colors.needsUpdate=true;
    }
  });
  if(scene){
    if(scene.background?.isColor)gradeColor(scene.background,look.grade);
    if(scene.fog)gradeColor(scene.fog.color,look.grade);
  }
  return root;
}

/** Paper: the scenery is cut into flat layers at fixed depths, so what is in front of what never changes as the camera moves. */
export function applyLayers(root,look){
  if(!look.layers)return root;
  for(const child of root.children){
    // The floor, back wall and ground are the stage itself, not scenery: they stay whole.
    const size=new THREE.Box3().setFromObject(child).getSize(new THREE.Vector3());
    if(size.z>8||size.x>30)continue;
    child.position.z=Math.ceil(child.position.z/look.layers.gap-1e-9)*look.layers.gap;child.scale.z*=.35;
  }
  return root;
}
