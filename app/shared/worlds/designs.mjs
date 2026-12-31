/** A saved place drawing (Assets) shown on a building: its named parts painted onto walls and roofs. */
import * as THREE from 'three';

const pointsOf=s=>s.type==='ellipse'?[[s.points[0]-Math.abs(s.points[2]),s.points[1]-Math.abs(s.points[3])],[s.points[0]+Math.abs(s.points[2]),s.points[1]+Math.abs(s.points[3])]]
  :Array.from({length:s.points.length/2},(_,i)=>[s.points[i*2],s.points[i*2+1]]);
export function boundsOf(items){
  const p=items.flatMap(i=>i.shapes.flatMap(pointsOf)),xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);
  return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
}
export const partsOf=(view,...words)=>(view?.items??[]).filter(i=>words.some(w=>i.name.toLowerCase().startsWith(w.toLowerCase())));
/** The parts seen through the window [x1,y1,x2,y2] of the drawing, as a texture. Clear where nothing is drawn, unless `back` fills it. */
export function textureOf(items,window=boundsOf(items),back,ink){
  const [x1,y1,x2,y2]=window,k=Math.min(1024/(x2-x1),1024/(y2-y1)),c=document.createElement('canvas');
  c.width=Math.max(2,Math.round((x2-x1)*k));c.height=Math.max(2,Math.round((y2-y1)*k));
  const g=c.getContext('2d');if(back){g.fillStyle=back;g.fillRect(0,0,c.width,c.height);}
  // The drawing counts upwards, the canvas downwards.
  g.setTransform(k,0,0,-k,-x1*k,y2*k);g.lineCap=g.lineJoin='round';
  for(const item of items)for(const s of item.shapes){
    const p=s.points;g.globalAlpha=s.opacity??1;g.fillStyle=g.strokeStyle=s.color;g.beginPath();
    if(s.type==='rect')g.rect(Math.min(p[0],p[2]),Math.min(p[1],p[3]),Math.abs(p[2]-p[0]),Math.abs(p[3]-p[1]));
    else if(s.type==='ellipse')g.ellipse(p[0],p[1],Math.abs(p[2]),Math.abs(p[3]),0,0,Math.PI*2);
    else{g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);if(s.type==='polygon')g.closePath();}
    if(s.type==='line'){g.lineWidth=s.width||.03;g.stroke();}else{g.fill();if(ink&&!s.plain){g.strokeStyle=ink;g.lineWidth=.035;g.stroke();}else if(s.width){g.lineWidth=s.width;g.stroke();}}
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
