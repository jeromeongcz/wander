/** A character as a solid 3D figure, made from the same look data the drawn one uses. */
import * as THREE from 'three';

export function makePerson(look){
  const owned=[],keep=x=>{owned.push(x);return x;};
  const steps=keep(new THREE.DataTexture(new Uint8Array([150,205,255]),3,1,THREE.RedFormat));steps.needsUpdate=true;
  const materials=new Map(),toon=color=>{if(!materials.has(color))materials.set(color,keep(new THREE.MeshToonMaterial({color,gradientMap:steps,emissive:color,emissiveIntensity:.22})));return materials.get(color);};
  const ink=keep(new THREE.MeshBasicMaterial({color:'#3a2218',side:THREE.BackSide}));
  /** A part with its drawn outline: the same shape a little larger, seen from inside. */
  function part(to,geometry,color,x=0,y=0,z=0,line=.014){
    keep(geometry);const m=new THREE.Mesh(geometry,toon(color));m.position.set(x,y,z);m.castShadow=true;to.add(m);
    if(line){geometry.computeBoundingSphere();const o=new THREE.Mesh(geometry,ink);o.scale.setScalar(1+line/geometry.boundingSphere.radius);m.add(o);}
    return m;
  }
  const capsule=(r,l)=>new THREE.CapsuleGeometry(r,l,6,16),ball=(r,a,b,c,d)=>new THREE.SphereGeometry(r,32,24,a,b,c,d);
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const skin='#'+new THREE.Color(look.skin??'#cf9768').lerp(new THREE.Color('#ffe0c0'),.35).getHexString(),hair=look.hair??'#1d1a22',top=look.topColor??'#e8b33a',lower=look.lowerColor??'#3f5f8a',shoe=look.shoe??'#80552f',skirt=look.lower==='skirt';
  const limb=(parent,x,y)=>{const g=new THREE.Group();g.position.set(x,y,0);parent.add(g);return g;};
  const legs=[-1,1].map(s=>{const hip=limb(body,s*.11,.86);
    part(hip,capsule(.062,.64),look.lower==='pants'||look.lower==='trousers'?lower:skin,0,-.39,0);
    const foot=part(hip,capsule(.072,.1),shoe,0,-.8,.05);foot.rotation.x=Math.PI/2;
    if(!skirt)part(hip,capsule(.092,.2),lower,0,-.12,0);return hip;});
  const upper=new THREE.Group();upper.position.y=.15;body.add(upper);
  if(skirt)part(body,new THREE.CylinderGeometry(.2,.34,.46,24),lower,0,.8,0);
  else part(body,new THREE.CylinderGeometry(.21,.22,.18,24),lower,0,.9,0);
  // The torso, turned from its side outline.
  part(upper,new THREE.LatheGeometry([[0,.8],[.228,.8],[.228,.95],[.24,1.14],[.2,1.24],[.1,1.3],[0,1.31]].map(p=>new THREE.Vector2(...p)),32),top);
  part(upper,new THREE.CylinderGeometry(.07,.075,.12,16),skin,0,1.33,0,0);
  const arms=[-1,1].map(s=>{const shoulder=limb(upper,s*.25,1.19);shoulder.rotation.z=s*.16;
    part(shoulder,capsule(.072,.12),top,0,-.07,0);part(shoulder,capsule(.05,.28),skin,0,-.3,0);part(shoulder,ball(.072),skin,0,-.5,0);return shoulder;});
  if(look.pattern==='flower')for(let i=0;i<14;i++){const a=i*2.4,y=.86+(i%5)*.075,r=.236;part(upper,ball(.026),'#f6e6d2',Math.sin(a)*r,y,Math.cos(a)*r,0);}

  const head=new THREE.Group();head.position.y=1.7;head.scale.setScalar(.93);upper.add(head);
  const R=.43,face=part(head,ball(R),skin,0,0,0);face.scale.set(1,.95,.92);
  for(const s of [-1,1]){part(head,ball(.085),skin,s*R*.98,-.04,0);}
  // The face is features set just off the head, so it can blink and talk.
  const on=(x,y,lift=.012)=>Math.sqrt(Math.max(0,1-(x/R)**2-(y/(R*.95))**2))*R*.92+lift;
  const eyes=[-1,1].map(s=>{const e=new THREE.Group();e.position.set(s*.145,-.02,on(.145,-.02,0));e.rotation.y=s*.3;head.add(e);
    const eye=part(e,ball(.05),'#24150f',0,0,0,0);eye.scale.set(.9,1.2,.45);part(e,ball(.016),'#ffffff',-.012,.022,.028,0);return e;});
  for(const s of [-1,1]){const brow=part(head,capsule(.011,.09),hair,s*.15,.1,on(.15,.1),0);brow.rotation.set(0,s*.35,Math.PI/2-s*.08);
    const blush=part(head,ball(.055),'#e8866a',s*.24,-.13,on(.24,-.13,-.004),0);blush.scale.set(1,.55,.25);blush.rotation.y=s*.55;}
  part(head,ball(.026),skin,0,-.085,on(0,-.085,0),0);
  const mouth=part(head,new THREE.TorusGeometry(.06,.011,8,20,Math.PI*.7),'#7a2f28',0,-.13,on(0,-.17,.006),0);mouth.rotation.z=Math.PI*1.15;
  // Hair: a cap over the crown and back, and a fringe.
  const cap=part(head,ball(R*1.09,0,Math.PI*2,0,Math.PI*.36),hair,0,.015,-.015);cap.rotation.x=-.12;
  const long=look.cut==='bob'||look.cut==='long';
  part(head,ball(R*1.085,Math.PI*.83,Math.PI*1.34,Math.PI*.3,Math.PI*(long?.45:.3)),hair,0,0,-.01,0).material=keep(new THREE.MeshToonMaterial({color:hair,gradientMap:steps,side:THREE.DoubleSide}));
  for(const [x,y,tilt] of [[-.2,.27,.5],[-.04,.31,.2],[.14,.29,-.35],[.27,.22,-.65]]){const lock=part(head,ball(.11),hair,x,y,on(x,y,-.015),.008);lock.scale.set(1.35,.62,.45);lock.rotation.z=tilt;}
  if(long)for(const side of [-1,1]){const lock=part(head,capsule(.13,.3),hair,side*R*.96,-.1,-.04);lock.scale.set(.75,1,1.25);lock.rotation.z=side*.1;}
  if(look.cut==='bun')part(head,ball(.17),hair,0,.34,-.28);

  return {
    object:root,
    /** `walking` swings the legs and arms; standing only breathes and blinks. */
    update(t,walking){
      const swing=walking?Math.sin(t*7):0;
      legs[0].rotation.x=swing*.55;legs[1].rotation.x=-swing*.55;arms[0].rotation.x=-swing*.5;arms[1].rotation.x=swing*.5;
      body.position.y=walking?Math.abs(Math.cos(t*7))*.035:Math.sin(t*1.6)*.006;
      head.rotation.z=walking?Math.sin(t*3.5)*.03:Math.sin(t*.8)*.02;
      const blink=t%3.4<.12?.12:1;for(const e of eyes)e.scale.y=blink;
    },
    dispose(){for(const x of owned)x.dispose();},
  };
}
