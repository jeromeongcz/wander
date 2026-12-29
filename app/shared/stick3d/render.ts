/** Draws a 3D world with flat characters standing in it as cut-outs, then copies the frame onto the 2D canvas preview and export share. */
import * as THREE from 'three';
import {figureScene,disposeFigureScene,inOrder,releaseSharedShapes,type Node} from '../stick/render.ts';
import {needsPaint,paintNodes} from '../stick/paint.mjs';
import {defocus} from '../stick/cinema-look.mjs';
import {figureEntry,peekFigure,trimFigures,onRelease,releaseCaches,stats} from './cache.mjs';

/** A flat figure standing in the world: `position` is where its feet are; `foot` is how far the picture extends below the feet. */
type Cutout3d={id:string;position:[number,number,number];width:number;height:number;foot:number;key:string;picture:Picture;/** How far out of focus it is, 0 to 1. */blur?:number};
/** What is drawn on a figure's own texture: the flat shapes seen through a fixed window of `w` by `h` pixels around x=0, centred at height `centerY`. `exact`: made for the size it is shown at, so it needs no smaller copies. */
export type Picture={w:number;h:number;zoom:number;centerY:number;exact?:boolean;nodes:()=>Node[]};
export type Figure3d={mul?:number;contrast?:number;tint?:string;mix?:number;duo?:[string,string];posterize?:number;grain?:number;rims?:{color:string;dx:number;scale:number}[]};
export type World3d={/** How far out of focus the set is, 0 to 1. */blur?:number;figure?:Figure3d;light?:string;key:string;setup:(scene:THREE.Scene)=>void;camera:{position:number[];target:number[];fov:number};shadows?:boolean;cutouts:Cutout3d[];particles?:Particles|null;time?:number};
type Particles={key:string;count:number;color:string;size:number;positions:(t:number,out:Float32Array)=>void};
type Slot={mesh:THREE.Mesh;material:THREE.MeshBasicMaterial;depth:THREE.MeshDepthMaterial;rims:{mesh:THREE.Mesh;material:THREE.MeshBasicMaterial}[]};
type State={renderer:THREE.WebGLRenderer;scene:THREE.Scene;key:string;points:THREE.Points|null;slots:Map<string,Slot>;plane:THREE.PlaneGeometry};

let state:State|null=null,lost=false,restored=false,unregister:(()=>void)|null=null;

function dispose(scene:THREE.Scene){
  scene.traverse(object=>{
    const mesh=object as THREE.Mesh;if(!mesh.isMesh&&!(object as THREE.Points).isPoints)return;
    mesh.geometry.dispose();
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){(material as unknown as {gradientMap?:THREE.Texture}).gradientMap?.dispose();if(material.userData.keep)(material as THREE.MeshLambertMaterial).map?.dispose();material.dispose();}
  });
}
function teardown(){
  if(!state)return;
  unregister?.();unregister=null;
  dispose(state.scene);state.plane.dispose();
  for(const {material,depth,rims} of state.slots.values()){material.dispose();depth.dispose();for(const r of rims)r.material.dispose();}
  releaseSharedShapes();state.renderer.dispose();state=null;
}
function create():State{
  const canvas=document.createElement('canvas');
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;restored=false;});
  canvas.addEventListener('webglcontextrestored',()=>{restored=true;});
  let renderer:THREE.WebGLRenderer;
  try{renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});}
  catch{throw new Error('WebGL is unavailable, so the 3D picture cannot be drawn.');}
  renderer.setClearColor(0x000000,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;
  state={renderer,scene:new THREE.Scene(),key:'',points:null,slots:new Map(),plane:new THREE.PlaneGeometry(1,1)};
  unregister=onRelease(teardown);
  return state;
}

/** Draws one figure pose into its own render target on the GPU, so it is never copied through the CPU. */
function paint(renderer:THREE.WebGLRenderer,p:Picture){
  const nodes=p.nodes();
  if(needsPaint(nodes)){
    // Softly shaded figures are painted on a canvas and handed over as a picture.
    const canvas=document.createElement('canvas');canvas.width=p.w;canvas.height=p.h;
    paintNodes(canvas.getContext('2d')!,p.w,p.h,{x:0,y:p.centerY,zoom:p.zoom},nodes);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.premultiplyAlpha=true;
    if(p.exact){texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;}
    return {texture,dispose:()=>texture.dispose()};
  }
  const target=new THREE.WebGLRenderTarget(p.w,p.h,{samples:4});
  if(!p.exact){target.texture.generateMipmaps=true;target.texture.minFilter=THREE.LinearMipmapLinearFilter;}
  const scene=figureScene(nodes),camera=new THREE.OrthographicCamera(-p.w/2/p.zoom,p.w/2/p.zoom,p.h/2/p.zoom,-p.h/2/p.zoom,.1,200);
  camera.position.set(0,p.centerY,100);
  renderer.setOpaqueSort(inOrder);renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);renderer.setRenderTarget(null);
  renderer.setOpaqueSort(null as unknown as Parameters<typeof renderer.setOpaqueSort>[0]);
  disposeFigureScene(scene);
  return {texture:target.texture,target,dispose:()=>target.dispose()};
}


/** A look's treatment of the flat cut-out: tint, two-colour, posterise, grain. It works on the colour inside the alpha, so soft edges stay soft. */
function treat(material:THREE.MeshBasicMaterial,f:Figure3d,solid?:THREE.Color){
  const duoA=new THREE.Color(f.duo?.[0]??'#000000'),duoB=new THREE.Color(f.duo?.[1]??'#ffffff'),tint=solid??new THREE.Color(f.tint??'#000000');
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{uMul:{value:f.mul??1},uContrast:{value:f.contrast??1},uTint:{value:tint},uMix:{value:solid?1:(f.mix??0)},uDuo:{value:f.duo?1:0},uA:{value:duoA},uB:{value:duoB},uPost:{value:f.posterize??0},uGrain:{value:f.grain??0}});
    shader.fragmentShader=shader.fragmentShader.replace('void main() {','uniform float uMul,uContrast,uMix,uDuo,uPost,uGrain;uniform vec3 uTint,uA,uB;\nvoid main() {')
      .replace('#include <map_fragment>',`#include <map_fragment>
      {float a=max(diffuseColor.a,1e-4);vec3 c=diffuseColor.rgb/a;float l=dot(c,vec3(.299,.587,.114));
       c=(c-.5)*uContrast+.5;
       if(uDuo>.5)c=mix(uA,uB,clamp(l,0.,1.));
       if(uPost>.5)c=floor(c*uPost+.5)/uPost;
       c=mix(c,uTint,uMix);c*=uMul;
       if(uGrain>0.){float g=fract(sin(dot(floor(gl_FragCoord.xy/3.),vec2(12.9898,78.233)))*43758.5453);c*=1.-uGrain*.5*g;}
       diffuseColor.rgb=clamp(c,0.,1.)*diffuseColor.a;}`);
  };
}

type Layer={blur:number;ids:Set<string>};
/** What is equally sharp and stands together, from back to front. The first layer has the set in it. */
function layersOf(world:World3d):Layer[]{
  const layers:Layer[]=[{blur:world.blur??0,ids:new Set()}];
  for(const c of [...world.cutouts].sort((a,b)=>a.position[2]-b.position[2])){
    if(Math.abs(layers.at(-1)!.blur-(c.blur??0))>.01)layers.push({blur:c.blur??0,ids:new Set()});
    layers.at(-1)!.ids.add(c.id);
  }
  return layers;
}
/** Draws every layer by itself and lays it down as sharp as it should be. In the layers after the first the set is there but not seen, so it still hides what stands behind it; everybody casts their shadow in the first. */
function drawLayers(ctx:CanvasRenderingContext2D,w:number,h:number,s:State,camera:THREE.Camera,layers:Layer[]){
  const people=new Set<THREE.Object3D>(),set:THREE.Material[]=[],{scene,renderer}=s,background=scene.background;
  for(const slot of s.slots.values()){people.add(slot.mesh);for(const r of slot.rims)people.add(r.mesh);}
  scene.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh&&!people.has(m))for(const material of Array.isArray(m.material)?m.material:[m.material])if(material.colorWrite)set.push(material);});
  try{
    layers.forEach((layer,i)=>{
      for(const [id,slot] of s.slots){const shown=layer.ids.has(id);slot.material.colorWrite=shown;for(const r of slot.rims)r.material.colorWrite=shown;}
      if(i===1){for(const m of set)m.colorWrite=false;scene.background=null;if(s.points)s.points.visible=false;renderer.shadowMap.autoUpdate=false;}
      renderer.render(scene,camera);
      defocus(ctx,renderer.domElement,w,h,layer.blur);
    });
  }finally{
    for(const m of set)m.colorWrite=true;scene.background=background;if(s.points)s.points.visible=true;renderer.shadowMap.autoUpdate=true;
    for(const slot of s.slots.values()){slot.material.colorWrite=true;for(const r of slot.rims)r.material.colorWrite=true;}
  }
}
export function renderWorld3d(ctx:CanvasRenderingContext2D,w:number,h:number,world:World3d):void{
  if(state?.renderer.getContext().isContextLost())lost=true;
  if(lost){
    // A lost context is never drawn as a black or flat frame: it fails loudly until the browser gives the context back, then everything is rebuilt.
    if(!restored)throw new Error('WebGL was lost, so the 3D picture cannot be drawn.');
    releaseCaches();lost=false;restored=false;
  }
  const s=state??create();
  if(s.key!==world.key){
    dispose(s.scene);for(const {material,depth,rims} of s.slots.values()){material.dispose();depth.dispose();for(const r of rims)r.material.dispose();}
    s.scene=new THREE.Scene();s.slots.clear();s.points=null;world.setup(s.scene);s.key=world.key;
    if(world.particles){
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(world.particles.count*3),3));
      s.points=new THREE.Points(geo,new THREE.PointsMaterial({color:world.particles.color,size:world.particles.size,transparent:true,opacity:.75,depthWrite:false}));s.points.frustumCulled=false;s.scene.add(s.points);
    }
  }
  if(s.points&&world.particles){const attribute=s.points.geometry.getAttribute('position') as THREE.BufferAttribute;world.particles.positions(world.time??0,attribute.array as Float32Array);attribute.needsUpdate=true;}
  const camera=new THREE.PerspectiveCamera(world.camera.fov,w/h,.1,300);
  camera.position.set(...(world.camera.position as [number,number,number]));camera.lookAt(...(world.camera.target as [number,number,number]));
  const used=new Set<string>();
  for(const c of world.cutouts){
    used.add(c.id);
    let slot=s.slots.get(c.id);
    if(!slot){
      const material=new THREE.MeshBasicMaterial({transparent:true,premultipliedAlpha:true,depthWrite:false,side:THREE.DoubleSide});
      const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
      // Three.js resets alphaTest on a shadow material from the visible one, so the outline is cut here instead.
      depth.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>','if(diffuseColor.a<.5)discard;');};
      const mesh=new THREE.Mesh(s.plane,material);mesh.customDepthMaterial=depth;mesh.renderOrder=1;
      if(world.figure)treat(material,world.figure);
      const rims=(world.figure?.rims??[]).map(r=>{const rm=new THREE.MeshBasicMaterial({transparent:true,premultipliedAlpha:true,depthWrite:false,side:THREE.DoubleSide});treat(rm,{},new THREE.Color(r.color));const rmesh=new THREE.Mesh(s.plane,rm);rmesh.renderOrder=.5;s.scene.add(rmesh);return {mesh:rmesh,material:rm};});
      s.scene.add(mesh);slot={mesh,material,depth,rims};s.slots.set(c.id,slot);
    }
    const map=figureEntry(c.key,()=>paint(s.renderer,c.picture),c.picture.w*c.picture.h).texture;
    if(slot.material.map!==map){slot.material.map=map;slot.depth.map=map;slot.material.needsUpdate=true;slot.depth.needsUpdate=true;for(const r of slot.rims){r.material.map=map;r.material.needsUpdate=true;}}
    const {mesh}=slot;
    slot.material.color.set(world.light??'#ffffff');
    mesh.visible=true;mesh.castShadow=world.shadows!==false;
    // What stands nearer is drawn later. By itself Three.js goes by the middle of each picture, so a wide bench could cover whoever sits on it.
    mesh.renderOrder=1+(c.position[2]+100)/1000;
    mesh.scale.set(c.width,c.height,1);
    mesh.position.set(c.position[0],c.position[1]+c.height/2-c.foot,c.position[2]);
    mesh.rotation.y=Math.atan2(camera.position.x-c.position[0],camera.position.z-c.position[2]);
    (world.figure?.rims??[]).forEach((r,i)=>{const rm=slot!.rims[i]!.mesh;rm.visible=true;rm.rotation.y=mesh.rotation.y;rm.scale.set(c.width*r.scale,c.height*r.scale,1);
      const cos=Math.cos(mesh.rotation.y),sin=Math.sin(mesh.rotation.y);rm.position.set(mesh.position.x+cos*c.width*r.dx,mesh.position.y,mesh.position.z-sin*c.width*r.dx-.02);});
  }
  for(const [id,slot] of s.slots)if(!used.has(id)){slot.mesh.visible=false;for(const r of slot.rims)r.mesh.visible=false;}
  s.renderer.setSize(w,h,false);
  const layers=layersOf(world);
  if(layers.length===1&&!layers[0]!.blur){s.renderer.render(s.scene,camera);ctx.drawImage(s.renderer.domElement,0,0,w,h);}
  else drawLayers(ctx,w,h,s,camera,layers);
  trimFigures(world.cutouts.length);
}

/** For the gate test and the speed measurements. */
export function worldStats(){
  const info=state?.renderer.info;
  return {figures:stats.figures,textures:info?.memory.textures??0,geometries:info?.memory.geometries??0,calls:info?.render.calls??0,triangles:info?.render.triangles??0};
}
/** Test hooks: lose and give back the WebGL context, as a phone does when the page is in the background. */
let loser:WEBGL_lose_context|null=null;
export function loseContext(){loser=state?.renderer.getContext().getExtension('WEBGL_lose_context')??null;loser?.loseContext();}
export function restoreContext(){loser?.restoreContext();}
export {releaseCaches};
/** Test hook: the stored pixels of a figure picture, premultiplied by alpha, as RGBA bytes. */
export function readFigure(key:string){
  const entry=peekFigure(key) as {target:THREE.WebGLRenderTarget}|undefined;if(!entry||!state)return null;
  const {width,height}=entry.target,data=new Uint8Array(width*height*4);
  state.renderer.readRenderTargetPixels(entry.target,0,0,width,height,data);
  return {width,height,data};
}
