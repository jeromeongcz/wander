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
export type View={x:number;y:number;zoom:number;background:string};

let renderer:THREE.WebGLRenderer|null=null;

function add(parent:THREE.Object3D,node:Node){
  if(node.kind==='group'){
    const group=new THREE.Group();
    group.position.set(node.x,node.y,node.z);group.rotation.z=node.rot;group.scale.set(node.scale,node.sy??node.scale,1);
    node.children.forEach(child=>add(group,child));parent.add(group);return;
  }
  if(node.kind==='text'){
    const sign=document.createElement('canvas');sign.width=960;sign.height=Math.round(960*node.h/node.w);
    const ctx=sign.getContext('2d')!;ctx.fillStyle=node.background;ctx.fillRect(0,0,sign.width,sign.height);
    ctx.fillStyle=node.color;ctx.font=`bold ${Math.round(sign.height*.39)}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(node.text,sign.width/2,sign.height/2);
    const map=new THREE.CanvasTexture(sign);map.colorSpace=THREE.SRGBColorSpace;
    const label=new THREE.Mesh(new THREE.PlaneGeometry(node.w,node.h),new THREE.MeshBasicMaterial({map}));label.position.set(node.x,node.y,node.z);parent.add(label);return;
  }
  const opacity=node.kind==='capsule'?1:node.opacity??1;
  const material=new THREE.MeshBasicMaterial({color:node.color,side:THREE.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1});
  const mesh=(geometry:THREE.BufferGeometry,x:number,y:number,rot=0,sx=1,sy=1)=>{
    const m=new THREE.Mesh(geometry,material);m.position.set(x,y,node.z);m.rotation.z=rot;m.scale.set(sx,sy,1);parent.add(m);
  };
  if(node.kind==='oval')mesh(new THREE.CircleGeometry(1,48),node.x,node.y,node.rot,node.rx,node.ry);
  else if(node.kind==='poly')mesh(new THREE.ShapeGeometry(new THREE.Shape(node.points.map(([x,y])=>new THREE.Vector2(x,y)))),0,0);
  else{
    const [ax,ay]=node.a,[bx,by]=node.b,radius=node.width/2;
    mesh(new THREE.PlaneGeometry(Math.hypot(bx-ax,by-ay),node.width),(ax+bx)/2,(ay+by)/2,Math.atan2(by-ay,bx-ax));
    for(const [x,y] of [node.a,node.b])mesh(new THREE.CircleGeometry(radius,24),x,y);
  }
}

export function renderNodes(ctx:CanvasRenderingContext2D,w:number,h:number,view:View,nodes:Node[]):void{
  if(!renderer||renderer.getContext().isContextLost()){
    renderer?.dispose();
    try{renderer=new THREE.WebGLRenderer({canvas:document.createElement('canvas'),antialias:true,preserveDrawingBuffer:true});}
    catch{renderer=null;throw new Error('WebGL is unavailable, so the stickman picture cannot be drawn.');}
  }
  renderer.setSize(w,h,false);
  const scene=new THREE.Scene();scene.background=new THREE.Color(view.background);
  nodes.forEach(node=>add(scene,node));
  const camera=new THREE.OrthographicCamera(-w/2/view.zoom,w/2/view.zoom,h/2/view.zoom,-h/2/view.zoom,.1,200);
  camera.position.set(view.x,view.y,100);
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,0,0,w,h);
  scene.traverse(object=>{if(object instanceof THREE.Mesh){object.geometry.dispose();const material=object.material as THREE.MeshBasicMaterial;material.map?.dispose();material.dispose();}});
}
