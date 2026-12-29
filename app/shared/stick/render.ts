/** Draws flat shapes with Three.js and copies the result onto the 2D canvas preview and export share. */
import * as THREE from 'three';

type Point=[number,number];
export type Node=
  |{kind:'oval';x:number;y:number;rx:number;ry:number;color:string;z:number;rot?:number;opacity?:number}
  |{kind:'poly';points:Point[];color:string;z:number;opacity?:number}
  |{kind:'capsule';a:Point;b:Point;width:number;color:string;z:number}
  |{kind:'text';x:number;y:number;w:number;h:number;z:number;text:string;color:string;background:string}
  |{kind:'group';x:number;y:number;rot:number;scale:number;sy?:number;z:number;children:Node[]};
/** World point at the centre of the frame, and pixels per world unit. */
export type View={x:number;y:number;zoom:number;background:string;/** The widest view of a camera that leans in: what stands still is painted once for it. */steady?:{x:number;y:number;zoom:number}};

let renderer:THREE.WebGLRenderer|null=null;

/** Shapes and materials shared between frames, so drawing the next one does not rebuild them. */
const shared={materials:new Map<string,THREE.MeshBasicMaterial>(),circle:null as THREE.CircleGeometry|null,plane:null as THREE.PlaneGeometry|null};
/** Shapes at the same depth are painted in the order they were made. Three.js would order them by colour once colours are shared. */
export const inOrder=(a:{id:number;renderOrder:number},b:{id:number;renderOrder:number})=>a.renderOrder-b.renderOrder||a.id-b.id;
export function releaseSharedShapes(){for(const m of shared.materials.values())m.dispose();shared.materials.clear();shared.circle?.dispose();shared.plane?.dispose();shared.circle=shared.plane=null;}
function sharedMaterial(color:string,opacity:number){
  const key=color+'|'+opacity;let m=shared.materials.get(key);
  if(!m){m=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1});shared.materials.set(key,m);}
  return m;
}
/** A plain rectangle: walls, floors, tiles and furniture, which one shared square can draw. */
const upright=(p:Point[])=>p.length===4&&(p[0]![1]===p[1]![1]&&p[1]![0]===p[2]![0]&&p[2]![1]===p[3]![1]&&p[3]![0]===p[0]![0]);
function add(parent:THREE.Object3D,node:Node,reuse=false){
  if(node.kind==='group'){
    const group=new THREE.Group();
    group.position.set(node.x,node.y,node.z);group.rotation.z=node.rot;group.scale.set(node.scale,node.sy??node.scale,1);
    node.children.forEach(child=>add(group,child,reuse));parent.add(group);return;
  }
  if(node.kind==='text'){
    const sign=document.createElement('canvas');sign.width=960;sign.height=Math.round(960*node.h/node.w);
    const ctx=sign.getContext('2d')!;if(node.background){ctx.fillStyle=node.background;ctx.fillRect(0,0,sign.width,sign.height);}
    ctx.fillStyle=node.color;ctx.font=`bold ${Math.round(sign.height*.39)}px Arial`;
    // Letters with no board of their own fill their box as far as its width allows.
    if(!node.background){const size=sign.height*.82;ctx.font=`bold ${size}px Arial, sans-serif`;ctx.font=`bold ${Math.max(1,Math.floor(size*Math.min(1,sign.width*.97/Math.max(1,ctx.measureText(node.text).width))))}px Arial, sans-serif`;}
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(node.text,sign.width/2,sign.height/2);
    const map=new THREE.CanvasTexture(sign);map.colorSpace=THREE.SRGBColorSpace;
    const label=new THREE.Mesh(new THREE.PlaneGeometry(node.w,node.h),new THREE.MeshBasicMaterial({map,transparent:!node.background,depthWrite:!!node.background,side:THREE.DoubleSide}));label.position.set(node.x,node.y,node.z);parent.add(label);return;
  }
  const opacity=node.kind==='capsule'?1:node.opacity??1;
  const material=reuse?sharedMaterial(node.color,opacity):new THREE.MeshBasicMaterial({color:node.color,side:THREE.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1});
  const circle=()=>reuse?(shared.circle??=new THREE.CircleGeometry(1,48)):new THREE.CircleGeometry(1,48),plane=()=>reuse?(shared.plane??=new THREE.PlaneGeometry(1,1)):null;
  const mesh=(geometry:THREE.BufferGeometry,x:number,y:number,rot=0,sx=1,sy=1)=>{
    const m=new THREE.Mesh(geometry,material);m.position.set(x,y,node.z);m.rotation.z=rot;m.scale.set(sx,sy,1);parent.add(m);
  };
  if(node.kind==='oval')mesh(circle(),node.x,node.y,node.rot,node.rx,node.ry);
  else if(node.kind==='poly'&&reuse&&upright(node.points)){const [[x1,y1],,[x2,y2]]=node.points as [Point,Point,Point,Point];mesh(plane()!,(x1+x2)/2,(y1+y2)/2,0,Math.abs(x2-x1),Math.abs(y2-y1));}
  else if(node.kind==='poly')mesh(new THREE.ShapeGeometry(new THREE.Shape(node.points.map(([x,y])=>new THREE.Vector2(x,y)))),0,0);
  else{
    const [ax,ay]=node.a,[bx,by]=node.b,radius=node.width/2;
    const length=Math.hypot(bx-ax,by-ay),angle=Math.atan2(by-ay,bx-ax);
    if(reuse){mesh(plane()!,(ax+bx)/2,(ay+by)/2,angle,length,node.width);for(const [x,y] of [node.a,node.b])mesh(circle(),x,y,0,radius,radius);}
    else{
      mesh(new THREE.PlaneGeometry(length,node.width),(ax+bx)/2,(ay+by)/2,angle);
      for(const [x,y] of [node.a,node.b])mesh(new THREE.CircleGeometry(radius,24),x,y);
    }
  }
}

export function renderNodes(ctx:CanvasRenderingContext2D,w:number,h:number,view:View,nodes:Node[]):void{
  if(!renderer||renderer.getContext().isContextLost()){
    renderer?.dispose();
    try{renderer=new THREE.WebGLRenderer({canvas:document.createElement('canvas'),antialias:true,preserveDrawingBuffer:true});renderer.setOpaqueSort(inOrder);}
    catch{renderer=null;throw new Error('WebGL is unavailable, so the stickman picture cannot be drawn.');}
  }
  renderer.setSize(w,h,false);
  const scene=new THREE.Scene();scene.background=new THREE.Color(view.background);
  if(shared.materials.size>400)releaseSharedShapes();
  nodes.forEach(node=>add(scene,node,true));
  const camera=new THREE.OrthographicCamera(-w/2/view.zoom,w/2/view.zoom,h/2/view.zoom,-h/2/view.zoom,.1,200);
  camera.position.set(view.x,view.y,100);
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,0,0,w,h);
  disposeFigureScene(scene);
}

/** The shapes as a scene of their own, for the 3D world to draw into a texture; free it with disposeFigureScene. */
export function figureScene(nodes:Node[]):THREE.Scene{
  const scene=new THREE.Scene();
  nodes.forEach(node=>add(scene,node,true));
  return scene;
}
export function disposeFigureScene(scene:THREE.Scene):void{
  // Shared shapes and colours stay for the next figure; only a shape drawn once (a polygon, a label) is freed.
  scene.traverse(object=>{if(object instanceof THREE.Mesh&&object.geometry!==shared.circle&&object.geometry!==shared.plane){object.geometry.dispose();const material=object.material as THREE.MeshBasicMaterial;if(material.map){material.map.dispose();material.dispose();}}});
}
