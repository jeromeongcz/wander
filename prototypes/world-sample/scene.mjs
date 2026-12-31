/** Plays one scene of the story inside the world: the app's own acting and saved voices, filmed by a camera in the 3D kitchen. */
import * as THREE from 'three';
import {paintNodes} from '../../app/shared/stick/paint.mjs';
import {cutoutsFor} from '../../app/shared/stick3d/world.mjs';
import data from './scene.json';

// Where the stage's middle (between the people) sits in the kitchen, from the house's middle. The table stands in front of them.
const MID=-.2,BEHIND=-.45,ACROSS=.75,DEEP=.45,TABLE=.17,SIZE=1.05,FLOOR=.24;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=p=>{p=clamp(p,0,1);return p*p*(3-2*p);};
// Quick close-ups, as seconds into each of the four shots: [from, to, how much of the distance is left]. They snap in on a feeling or a line.
const PUNCHES=[[[5.4,8,.78]],[[.6,2.4,.76]],[[.5,1.7,.72],[2.6,5,.8]],[[2.4,3.6,.74],[7.2,8.5,.74]]];
const SWING=.32,DIVE=3;
// The flat drawing lifts holding hands above a table in front. That suits the two shots at the table; in the last two
// he stands beside it with the bag, so there the drawing's table is left out and his arm hangs.
for(const s of data.shots.slice(2))s.stick={...s.stick,stage:{...s.stick.stage,environment:'village',place:undefined,matchView:undefined}};
const total=data.shots.reduce((a,s)=>a+s.seconds,0);

export function makeScene(view,home,{onPlay,onStop}){
  const group=new THREE.Group();view.scene.add(group);group.visible=false;
  const planes=new Map(),caption=document.createElement('div');caption.id='caption';caption.setAttribute('aria-live','polite');document.body.append(caption);
  function plane(id){
    if(planes.has(id))return planes.get(id);
    const canvas=document.createElement('canvas'),texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.5,side:THREE.DoubleSide}));
    mesh.castShadow=true;mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:texture,alphaTest:.5});group.add(mesh);
    const p={mesh,canvas,texture,key:''};planes.set(id,p);return p;
  }
  /** Everyone and everything held, as they are at `time` of the shot. Returns where each person stands. */
  function pose(shot,time,camera){
    const {cutouts,layout}=cutoutsFor(shot.stick,shot.seconds,time,1440),names=new Map(shot.stick.designs.models?.map(m=>[m.id,m.name??'']));
    const at=c=>({x:home.x+clamp(MID+c.position[0]*(c.position[0]>0?1:ACROSS),-2.2,2.2),z:home.z+clamp(BEHIND+(c.position[2]-layout.streetZ)*DEEP,-1.3,BEHIND)});
    const people=new Map(cutouts.filter(c=>shot.stick.stage.actors.some(a=>a.id===c.id)).map(c=>[c.id,at(c)])),used=new Set();
    for(const c of cutouts){
      if(!c.of&&!c.id.startsWith('prop')&&!shot.stick.stage.actors.some(a=>a.id===c.id))continue;
      // The kitchen already has its plates and pot, so only those in somebody's hand are shown.
      if(c.thing&&!c.of&&/plate|chicken|pot/i.test(names.get(shot.stick.stage.props[+c.id.slice(4)]?.model)??''))continue;
      const holder=c.of&&people.get(c.of),grip=c.id.endsWith(':grip');
      const spot=grip?{x:holder?.x??home.x,z:(holder?.z??home.z)+.04}:holder?{x:holder.x+(c.position[0]-(cutouts.find(q=>q.id===c.of)?.position[0]??c.position[0]))*SIZE,z:holder.z+.02}:c.thing?{...at(c),z:home.z+TABLE+.05}:at(c);
      const p=plane(c.id),{w,h,zoom,centerY,nodes}=c.picture,key=c.key+'|'+w;used.add(c.id);
      if(p.key!==key){
        if(p.canvas.width!==w*2||p.canvas.height!==h*2){p.canvas.width=w*2;p.canvas.height=h*2;p.texture.dispose();}
        const g=p.canvas.getContext('2d');g.clearRect(0,0,p.canvas.width,p.canvas.height);paintNodes(g,p.canvas.width,p.canvas.height,{x:0,y:centerY,zoom:zoom*2},typeof nodes==='function'?nodes():nodes);p.texture.needsUpdate=true;p.key=key;
      }
      p.mesh.visible=true;p.mesh.scale.set(c.width*SIZE,c.height*SIZE,1);
      p.mesh.position.set(spot.x,(c.height/2-c.foot)*SIZE+FLOOR,spot.z);p.mesh.rotation.y=Math.atan2(camera.position.x-spot.x,camera.position.z-spot.z)*.6;
    }
    for(const [id,p] of planes)if(!used.has(id))p.mesh.visible=false;
    return people;
  }
  /** The camera for each of the four shots: fly in and push, close on her, stay with him, then follow from her to him. */
  function aim(i,time,shot,people,camera,target){
    const [first,second]=[shot.stick.stage.focus,shot.stick.stage.actors.find(a=>a.id!==shot.stick.stage.focus)?.id].map(id=>people.get(id)??{x:home.x+MID,z:home.z+BEHIND});
    const k=time/shot.seconds,look=(p,y=1.15)=>new THREE.Vector3(p.x,y,p.z),from=(p,x,y,z)=>new THREE.Vector3(p.x+x,y,p.z+z),wide=camera.aspect<.8?1.15:1;
    let at,to,zoom=1;
    /** The front wall stays, so the camera stands behind it; `by` is how much nearer that is, for the lens to make up. */
    function inside(p,q){const front=home.z+1.95;if(p.z<=front||q.z>=front)return [p,1];const far=p.distanceTo(q),held=q.clone().lerp(p,(front-q.z)/(p.z-q.z));return [held,far/held.distanceTo(q)];}
    if(i===0){
      // From high over the whole town, down to the street, then in through the open front of the house.
      const fall=ease(time/(DIVE*.55)),rush=ease((time-DIVE*.45)/(DIVE*.55)),mid={x:home.x+MID,z:home.z-.4};
      to=look(mid,1.1).lerp(look(first),ease((time-3.5)/4.5));
      to=new THREE.Vector3(-1,0,-6).lerp(to,fall);
      // Down to the kitchen window, through it, then on to her.
      const [near,by]=inside(from(first,.5,1.8,3.9*wide),to),reach=ease((time-3.5)/4.5);
      at=new THREE.Vector3(16,30,22).lerp(new THREE.Vector3(home.x-.9,2.4,home.z+9),fall).lerp(new THREE.Vector3(home.x-.9,2,home.z+1.95),rush).lerp(near,reach);zoom=1+(by-1)*rush;
    }else if(i===1){to=look(first,1.45);at=from(first,-.35+.2*k,1.55,(3.3-.8*ease(k))*wide);}
    else if(i===2){to=look(first,1.15);at=from(first,1-1.3*ease(k),1.7,3.5*wide);}
    else{const turn=ease((time-4)/2.2),p={x:first.x+(second.x-first.x)*turn,z:first.z+(second.z-first.z)*turn},both={x:(first.x+second.x)/2,z:(first.z+second.z)/2},back=ease((time-6.9)/.25),open=ease((time-8.8)/1.1),who={x:p.x+(first.x-p.x)*back,z:p.z+(first.z-p.z)*back},
      on={x:who.x+(both.x-who.x)*open,z:who.z+(both.z-who.z)*open};const half=Math.abs(first.x-second.x)/2+.65,fits=half/(Math.tan((camera.userData.fov??camera.fov)*Math.PI/360)*camera.aspect);
      to=look(on,1.15+.25*back*(1-open));at=from(on,.3,1.7,3.3*wide+(Math.max(4.9,fits)-3.3*wide)*open);}
    // A close-up arrives in a blink and lets go gently.
    for(const [a,b,near] of PUNCHES[i]??[])at.lerp(to,(1-near)*ease((time-a)/.12)*(1-ease((time-b)/.5)));
    // Each new shot swings in from the side, and settles.
    if(i){const left=(1-ease(time/SWING))*(i%2?1:-1);at.x+=left*1.1;to.x+=left*1.5;}
    if(i>1){const least=1.45/Math.tan((camera.userData.fov??camera.fov)*Math.PI/360),d=at.distanceTo(to);to.y=Math.min(to.y,1.3);if(d<least)at.sub(to).multiplyScalar(least/d).add(to);}
    if(i)[at,zoom]=inside(at,to);
    camera.fov=Math.min(100,2*Math.atan(Math.tan((camera.userData.fov??camera.fov)*Math.PI/360)*zoom)*180/Math.PI);camera.updateProjectionMatrix();
    camera.position.copy(at);target.copy(to);
  }
  /** The blur of a fast move, a warm flash as a feeling lands, and black at the two ends. */
  const veil=document.createElement('div');veil.id='veil';document.body.append(veil);
  const picture=()=>view.scene&&document.querySelector('#stage canvas');
  function effects(i,time,t){
    const swing=i?1-ease(time/SWING):0,rush=i===0?Math.max(0,1-Math.abs(time-DIVE*.7)/.5):0,blur=swing*9+rush*3;
    picture().style.filter=blur>.2?`blur(${blur.toFixed(1)}px)`:'';
    const dark=Math.max(1-ease(t/.6),ease((t-total+.8)/.8)),warm=i===1?Math.max(0,1-Math.abs(time-.72)/.22)*.45:0;
    veil.style.background=dark>warm?'#000':'#ffd9a0';veil.style.opacity=Math.max(dark,warm).toFixed(2);
  }
  function clear(){picture().style.filter='';veil.style.opacity=0;}
  /** The words being said, a few at a time as they are spoken. */
  function words(shot,time){
    const cue=shot.cues.find(c=>time>=c.start-.05&&time<c.end+.25);if(!cue)return '';
    const all=cue.words??[{text:cue.text,start:cue.start}],size=4;let i=0;while(i+size<all.length&&time>=all[i+size].start)i+=size;
    return all.slice(i,i+size).map(w=>w.text).join(' ');
  }
  function show(t,camera,target){
    let i=data.shots.findIndex((s,n)=>t<s.start-data.shots[0].start+s.seconds);if(i<0)i=data.shots.length-1;
    const shot=data.shots[i],time=clamp(t-(shot.start-data.shots[0].start),0,shot.seconds);
    // Twice, so the camera of this frame is known when the drawings turn to it.
    aim(i,time,shot,pose(shot,time,camera),camera,target);
    caption.textContent=words(shot,time);effects(i,time,t);
    camera.lookAt(target);
  }

  let sound=null,buffers=null,started=0,held=null,sources=[];
  const quiet=()=>{for(const s of sources)try{s.stop();}catch{/* already over */}sources=[];};
  function stop(){if(!group.visible)return;quiet();held=null;group.visible=false;caption.textContent='';clear();onStop();}
  function open(){group.visible=true;view.still();onPlay();}
  async function play(){
    // shortcut: an iPhone on silent still mutes this; audioSession is Safari's way past it, where it exists.
    if(navigator.audioSession)navigator.audioSession.type='playback';
    sound??=new AudioContext();await sound.resume();
    buffers??=new Map(await Promise.all(Object.entries(data.files).map(async([id,url])=>[id,await sound.decodeAudioData(Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),c=>c.charCodeAt(0)).buffer)])));
    quiet();open();held=null;started=sound.currentTime+.15;
    for(const shot of data.shots)for(const a of shot.audio){
      const node=sound.createBufferSource(),gain=sound.createGain();node.buffer=buffers.get(a.src);gain.gain.value=a.gain??1;node.connect(gain).connect(sound.destination);
      node.start(started+shot.start-data.shots[0].start+a.start,a.offset??0,a.duration);sources.push(node);
    }
  }
  return {
    play,stop,total,
    /** Holds the picture at `t` seconds, without sound. */
    seek(t){quiet();open();held=t;},
    tick(camera,target){
      if(!group.visible)return false;
      const t=held??Math.max(0,sound.currentTime-started);
      if(t>total+1.5){stop();return false;}
      show(Math.min(t,total-.01),camera,target);return true;
    },
  };
}
