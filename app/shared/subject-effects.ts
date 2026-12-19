import type {Crop} from './sequence-frame.ts';

export type SubjectEffectKind='subject-glow'|'subject-outline'|'subject-warm'|'subject-focus';
export const isSubjectRenderKind=(kind:string):kind is SubjectEffectKind=>
  ['subject-glow','subject-outline','subject-warm','subject-focus'].includes(kind);
type Placement={x:number;y:number;width:number;height:number;crop:Crop};

/** Draw only from the reviewed mask. The source artwork remains untouched. */
export function drawSubjectEffect(ctx:CanvasRenderingContext2D,w:number,h:number,kind:SubjectEffectKind,
  intensity:number,elapsed:number,mask:CanvasImageSource,placement?:Placement){
  const makeSurface=()=>{
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const context=canvas.getContext('2d');if(!context)throw new Error('Canvas rendering is unavailable.');
    return {canvas,context};
  };
  const silhouette=makeSurface(),layer=makeSurface(),s=silhouette.context,l=layer.context;
  if(placement){
    const g=placement.crop;s.drawImage(mask,g.x,g.y,g.width,g.height,placement.x,placement.y,placement.width,placement.height);
  }else s.drawImage(mask,0,0,w,h);
  const amount=Math.max(0,Math.min(1,intensity));
  if(kind==='subject-focus'){
    l.fillStyle='rgba(0,0,0,'+(.72*amount)+')';l.fillRect(0,0,w,h);
    l.globalCompositeOperation='destination-out';l.drawImage(silhouette.canvas,0,0);
  }else if(kind==='subject-warm'){
    const pulse=.8+.2*Math.sin(elapsed*3);
    l.fillStyle='rgba(255,166,75,'+(.62*amount*pulse)+')';l.fillRect(0,0,w,h);
    l.globalCompositeOperation='destination-in';l.drawImage(silhouette.canvas,0,0);
  }else{
    if(kind==='subject-glow'){
      l.shadowColor='#ffd891';l.shadowBlur=Math.max(2,w*(.008+.014*amount))*(.85+.15*Math.sin(elapsed*3));
      l.drawImage(silhouette.canvas,0,0);l.shadowBlur=0;l.shadowColor='transparent';
    }else{
      const radius=Math.max(1,w*(.0015+.004*amount));
      for(let i=0;i<8;i++){const a=i*Math.PI/4;l.drawImage(silhouette.canvas,Math.cos(a)*radius,Math.sin(a)*radius);}
    }
    l.globalCompositeOperation='destination-out';l.drawImage(silhouette.canvas,0,0);
    l.globalCompositeOperation='source-in';
    l.fillStyle='rgba(255,206,112,'+(kind==='subject-outline'?amount:.9*amount)+')';l.fillRect(0,0,w,h);
  }
  ctx.save();
  if(kind==='subject-glow'||kind==='subject-warm')ctx.globalCompositeOperation='screen';
  ctx.drawImage(layer.canvas,0,0);ctx.restore();
}
