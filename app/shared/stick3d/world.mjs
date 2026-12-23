/** Turns a shot's stage into what the 3D world draws: one flat cut-out per character, in the shot's character style, standing at its depth. */
import {buildStage} from '../stick/build.mjs';
import {layout3d,depthAt,WORLD_SCALE} from './layout.mjs';

/** A figure's picture: a fixed window around one figure standing at x=0, 3.6 by 5.2 flat-stage units, feet 0.4 above the bottom. */
export const CUT={w:288,h:416,zoom:80,width:3.6,height:5.2,foot:.4,centerY:2.2};
/** The crowd behind the cast is one wide picture, 15 units across (it stands in x from -7 to 7). */
export const CROWD={width:15,height:3.8,foot:.2,centerY:1.7,depth:4};
/** Accepted at the Task 1 gate: a figure's pose is redrawn this many times a second (animation on twos), staggered across frames. Its place still moves every frame. */
export const FIGURE_FPS=15;

/** The cut-outs of one frame. `h` is the frame's pixel height: a picture needs only about as many pixels as it covers on screen. */
export function cutoutsFor(stick,seconds,time,h,{figureFps=FIGURE_FPS}={}){
  const {stage,designs,style}=stick,speech=stick.speech??[],layout=layout3d(stage,{seconds});
  const live=buildStage(stage,designs,style,time,seconds,speech,16,9,true);
  const at=new Map(),n=live.figures.length;
  const posed=live.figures.map((f,i)=>{
    if(!figureFps)return f;
    const tf=Math.max(0,Math.floor(time*figureFps-i/n))/figureFps;
    if(!at.has(tf))at.set(tf,buildStage(stage,designs,style,tf,seconds,speech,16,9,true).figures);
    return at.get(tf)[i];
  });
  const q=Math.min(1,Math.max(.4,h/720)),S=WORLD_SCALE;
  const cutouts=live.figures.map((f,i)=>({
    id:f.id,position:[f.x*S,0,layout.streetZ-depthAt(layout,f.id,time)],
    width:CUT.width*S,height:CUT.height*S,foot:CUT.foot*S,
    key:[style,Math.round(CUT.w*q),f.id,posed[i].key].join('|'),
    picture:{w:Math.round(CUT.w*q),h:Math.round(CUT.h*q),zoom:CUT.zoom*q,centerY:CUT.centerY,nodes:posed[i].nodes},
  }));
  if(live.crowd){
    const tf=figureFps?Math.floor(time*figureFps)/figureFps:time,crowd=figureFps?buildStage(stage,designs,style,tf,seconds,speech,16,9,true).crowd:live.crowd;
    const zoom=CUT.zoom*q*.5;
    cutouts.unshift({
      id:'crowd',position:[0,0,layout.streetZ-CROWD.depth],width:CROWD.width*S,height:CROWD.height*S,foot:CROWD.foot*S,
      key:[style,'crowd',Math.round(CROWD.width*zoom),crowd.key].join('|'),
      picture:{w:Math.round(CROWD.width*zoom),h:Math.round(CROWD.height*zoom),zoom,centerY:CROWD.centerY,nodes:crowd.nodes},
    });
  }
  return {layout,cutouts};
}
