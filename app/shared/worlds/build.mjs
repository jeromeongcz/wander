/** Builds the 3D scene of a world. Every building is solid on all sides; an inside is built only where the world asks for one. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {civics,footprints} from './civic.mjs';
import {curve} from './footprints.mjs';
import {storyHouse} from './story-house.mjs';
import {hasRooms,roomBounds,roomSize} from './room-layout.mjs';
import {boundsOf,partsOf,textureOf} from './designs.mjs';
import {bodyOf,recipeFor,startsAny,vehicles} from './places.mjs';

const skies={day:{top:'#3a86da',low:'#d4ecfa',hills:'#6f94b4',hemi:['#ffffff','#8d8260',2],sun:['#fffaf0',2.3],stars:false,glow:0},
  night:{top:'#081246',low:'#6f96d4',hills:'#132463',hemi:['#a8c0ff','#5a4632',1.25],sun:['#c8d6ff',1.6],stars:true,glow:1},
  afternoon:{top:'#4a86d0',low:'#f6c58a',hills:'#6a7aa8',hemi:['#fff0d8','#8a6a48',1.7],sun:['#ffdcaa',2.2],stars:false,glow:0},
  morning:{top:'#79b4e8',low:'#e8f2f6',hills:'#7f9ab8',hemi:['#ffffff','#8a7658',1.9],sun:['#fff4dc',2.4],stars:false,glow:0}};
/** The shot editor has six times; the town has four lighting palettes. */
export const worldLightTime=time=>time==='midday'?'day':time==='sunset'?'afternoon':Object.hasOwn(skies,time)?time:'day';

/** `designs` are the views of saved places, by name; a building without its design is plain. */
export function buildWorld(scene,world,designs={},options={}){
  // How far the world reaches, so the sky, the light and the grass fit it.
  const span=world.items.reduce((a,i)=>({x1:Math.min(a.x1,i.x),x2:Math.max(a.x2,i.x),z1:Math.min(a.z1,i.z),z2:Math.max(a.z2,i.z)}),{x1:-20,x2:20,z1:-30,z2:12});
  const middle={x:(span.x1+span.x2)/2,z:(span.z1+span.z2)/2},reach=Math.max(span.x2-span.x1,span.z2-span.z1)/2+12;
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const maps=new Map(),materials=new Map(),sky=skies[worldLightTime(world.time)],pick=list=>list[Math.floor(rnd()*list.length)];
  /** A blotchy hand-painted surface; `lines` adds boards or roof ribs. */
  function texture(color,repeat,lines){
    const key=[color,repeat,lines].join('|');if(maps.has(key))return maps.get(key);
    const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
    x.fillStyle=color;x.fillRect(0,0,256,256);
    for(let i=0;i<(['smooth','asphalt','leaves','tiles'].includes(lines)?0:lines==='dirt'?500:1100);i++){x.fillStyle=rnd()<.5?'rgba(255,255,255,.06)':'rgba(0,0,0,.07)';x.beginPath();x.ellipse(rnd()*256,rnd()*256,2+rnd()*16,1+rnd()*9,rnd()*3,0,7);x.fill();}
    const dot=(n,colors,rx,ry)=>{for(let i=0;i<n;i++){x.fillStyle=colors[i%colors.length];x.beginPath();x.ellipse(rnd()*256,rnd()*256,rx*(.6+rnd()*.8),ry*(.6+rnd()*.8),rnd()*3.2,0,7);x.fill();}};
    // Grain for tar, many small leaves for foliage, wheel tracks and pebbles for earth, joints for paving.
    if(lines==='asphalt'){dot(2600,['rgba(255,255,255,.09)','rgba(0,0,0,.14)'],1.6,1.3);dot(14,['rgba(0,0,0,.05)'],26,18);}
    if(lines==='leaves')dot(1500,['rgba(255,255,230,.2)','rgba(0,25,0,.24)','rgba(210,255,150,.16)','rgba(0,0,0,.12)'],7,3.5);
    if(lines==='dirt'){for(const u of [70,186]){x.fillStyle='rgba(90,55,25,.2)';x.fillRect(u-17,0,34,256);}x.fillStyle='rgba(95,120,50,.2)';x.fillRect(116,0,24,256);dot(420,['rgba(255,240,205,.45)','rgba(70,45,25,.35)'],2.4,1.8);}
    if(lines==='tiles'){dot(900,['rgba(255,255,255,.1)','rgba(0,0,0,.07)'],2,2);x.fillStyle='rgba(70,60,45,.28)';for(let i=0;i<256;i+=64){x.fillRect(i,0,2,256);x.fillRect(0,i,256,2);}}
    if(lines==='boards'||lines==='ribs'){const across=lines==='boards';for(let i=0;i<256;i+=across?32:22){x.fillStyle='rgba(0,0,0,.24)';x.fillRect(across?0:i,across?i:0,across?256:3,across?3:256);x.fillStyle='rgba(255,255,255,.14)';x.fillRect(across?0:i+4,across?i+4:0,across?256:3,across?2:256);}}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);maps.set(key,t);return t;
  }
  const paint=(color,repeat=1,lines='')=>{const key=[color,repeat,lines].join('|');if(!materials.has(key))materials.set(key,new THREE.MeshLambertMaterial({map:texture(color,repeat,lines),side:THREE.DoubleSide}));return materials.get(key);};
  const lit=color=>{const key='lit'+color;if(!materials.has(key))materials.set(key,new THREE.MeshBasicMaterial({color}));return materials.get(key);};
  function add(to,geometry,material,x,y,z){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;to.add(m);return m;}
  const box=(to,w,h,d,color,x,y,z,repeat,lines)=>add(to,new THREE.BoxGeometry(w,h,d),typeof color==='string'?paint(color,repeat,lines):color,x,y,z);
  const tube=(to,r1,r2,h,color,x,y,z,n=10)=>add(to,new THREE.CylinderGeometry(r1,r2,h,n),paint(color),x,y,z);
  const ball=(to,r,color,x,y,z,n=10)=>add(to,new THREE.SphereGeometry(r,n,Math.max(6,n-2)),typeof color==='string'?paint(color):color,x,y,z);
  const flat=(to,w,d,material,x,y,z)=>{const m=add(to,new THREE.PlaneGeometry(w,d),material,x,y,z);m.rotation.x=-Math.PI/2;m.castShadow=false;return m;};
  const rope=(to,points,color,r=.012)=>add(to,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,r,4),lit(color),0,0,0);
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const night=sky.glow>0,glass=night?lit('#ffd27a'):paint('#7fa8c8'),dim=night?lit('#2c3c74'):paint('#6f93b4');
  // Only so many real lights: each one costs on a phone.
  let lit_=0;
  const lamp=(to,x,y,z,power,range)=>{if(!night||lit_++>=12)return;const l=new THREE.PointLight('#ffbc66',power,range,1.6);l.position.set(x,y,z);to.add(l);};

  function window_(to,x,y,z,material,facing=0){
    const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=facing;to.add(g);
    box(g,1.06,.96,.06,'#5a3418',0,0,0);box(g,.9,.8,.08,material,0,0,0);box(g,.05,.8,.1,'#5a3418',0,0,0);box(g,.9,.05,.1,'#5a3418',0,0,0);
    box(g,1.2,.09,.2,'#7a4a24',0,-.52,.05);for(const s of [-1,1])box(g,.3,.96,.05,'#8c4a2c',s*.72,0,.02,1,'boards');
  }
  function roof(to,w,d,y,color,wall){
    const h=1.25,half=d/2+.45,slope=Math.hypot(half,h),angle=Math.atan2(h,half),parts=[];
    for(const s of [-1,1]){const m=box(to,w+.7,.1,slope,color,0,y+h/2,s*half/2,3,'ribs');m.rotation.x=s*angle;parts.push(m);
      parts.push(box(to,w+.72,.14,.1,'#4a2d18',0,y+.02,s*half));}
    parts.push(box(to,w+.75,.16,.22,'#4a2d18',0,y+h+.03,0));
    const tri=new THREE.Shape([new THREE.Vector2(-d/2,0),new THREE.Vector2(d/2,0),new THREE.Vector2(0,h*d/2/half)]);
    for(const s of [-1,1]){const m=add(to,new THREE.ShapeGeometry(tri),paint(wall,.4,'boards'),s*w/2,y,0);m.rotation.y=Math.PI/2;parts.push(m);}
    return parts;
  }
  function pot(to,x,z){tube(to,.16,.11,.28,'#a4522f',x,.14,z);for(let i=0;i<5;i++)ball(to,.1,pick(['#3f8a4c','#2f6e43','#d8567a']),x+rnd()*.2-.1,.34+rnd()*.14,z+rnd()*.2-.1,8);}
  const homes=[],drawn=[],rides=[];
  /** A wall or a flat part showing a drawing. */
  function picture(to,texture,w,h,x,y,z,facing=0){
    drawn.push(texture);const m=new THREE.MeshLambertMaterial({map:texture,alphaTest:.5,side:THREE.DoubleSide});drawn.push(m);
    const mesh=add(to,new THREE.PlaneGeometry(w,h),m,x,y,z);mesh.rotation.y=facing;mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:texture,alphaTest:.5});drawn.push(mesh.customDepthMaterial);return mesh;
  }
  /** The house drawn in Assets: its wall on the front, its roof on the roof, its porch standing before it, plain matching walls elsewhere. */
  function drawnFront(g,view,w,d,h,hide,overhead){
    const walls=partsOf(view,'House'),top=partsOf(view,'Rusty iron roof','Roof');if(!walls.length)return false;
    const [x1,,x2]=boundsOf(walls),foot=boundsOf(walls)[1],k=w/(x2-x1),eave=5.05,front=new THREE.Group();g.add(front);hide.push(front);
    picture(front,textureOf(walls,[x1,foot,x2,eave],'#e8d9a8'),w,h,0,h/2,d/2+.09);
    if(top.length){const half=d/2+.45,rise=1.25,slope=Math.hypot(half,rise),m=picture(g,textureOf(top,boundsOf(top),'#8c4a2c'),w+.72,slope,0,h+rise/2+.09,half/2);m.rotation.set(Math.atan2(rise,half)-Math.PI/2,0,0);overhead.push(m);}
    for(const [words,z] of [[['Porch with steps'],.95],[['Wooden bench'],.45],[['Porch roof'],1.05],[['Flowers','Bushes','Clay pots'],1.35]]){
      const items=partsOf(view,...words);if(!items.length)continue;const [a,b1,c,e]=boundsOf(items),mid=(x1+x2)/2;
      picture(front,textureOf(items),(c-a)*k,(e-b1)*k,((a+c)/2-mid)*k,((b1+e)/2-foot)*k,d/2+z);
    }
    return true;
  }
  /** The room drawn in Assets: its walls as they were designed, its furniture solid and where the drawing put it. */
  function drawnRoom(g,view,w,d,h){
    const back=view?.walls?.find(q=>q.side==='back');if(!back)return false;
    const color=back.color??'#f2cb9b',foot=back.foot[0],head=back.top[0],mid=(back.x1+back.x2)/2,k=w/(back.x2-back.x1);
    picture(g,textureOf(partsOf(view,'Back wall','Window over','Shelves'),[back.x1,foot,back.x2,head],color),w-.14,h,0,h/2,-d/2+.08);
    for(const s of [-1,1]){
      const side=view.walls.find(q=>q.side===(s<0?'left':'right'));if(!side)continue;
      const items=s<0?partsOf(view,'Left wall','Window with'):partsOf(view,'Right wall');
      picture(g,textureOf(items,[side.x1,foot-1,side.x2,head+.3],side.color??color),d-.14,h,s*(w/2-.08),h/2,0,-s*Math.PI/2);
    }
    /** Where a standing part of the drawing is in the room: nearer the bottom of the picture is nearer the front. */
    const spot=name=>{const [item]=partsOf(view,name);if(!item)return null;const [a,,c]=boundsOf([item]);return {x:Math.max(-w/2+.5,Math.min(w/2-.5,((a+c)/2-mid)*k*.9)),z:Math.max(-d/2+.4,Math.min(d/2-.7,-d/2+.4+(foot-item.base)*1.25)),w:(c-a)*k*.75};};
    for(const [name,sink] of [['Counter with the stove',false],['Counter with the sink',true]]){
      const at=spot(name);if(!at)continue;box(g,at.w,.86,.6,'#9a6a40',at.x,.43,-d/2+.42,1,'boards');box(g,at.w+.08,.07,.68,'#d8cdb8',at.x,.9,-d/2+.42);
      if(sink){box(g,.6,.04,.4,'#aab4bd',at.x,.95,-d/2+.42);tube(g,.03,.03,.3,'#aab4bd',at.x,1.1,-d/2+.22);}else{box(g,.6,.1,.42,'#4a4f5a',at.x,.98,-d/2+.42);tube(g,.2,.18,.24,'#6b707c',at.x,1.14,-d/2+.42,16);}
    }
    const table=spot('Small kitchen table')??{x:0,z:0,w:1.6},tw=Math.max(1.4,Math.min(2,table.w));
    box(g,tw,.1,.9,'#8a5a2e',table.x,.82,table.z,1,'boards');for(const a of [-1,1])for(const b1 of [-1,1])box(g,.1,.8,.1,'#5a3418',table.x+a*(tw/2-.1),.4,table.z+b1*.35);
    const plate=new THREE.CylinderGeometry(.16,.12,.035,20),white=paint('#f4f0e4');for(let i=0;i<4;i++)add(g,plate,white,table.x-tw*.36+i*tw*.24,.89,table.z);
    for(const [name,s] of [['Chair on the left',-1],['Chair on the right',1]]){
      if(!partsOf(view,name).length)continue;const x=table.x+s*(tw/2+.35),z=table.z;
      box(g,.45,.08,.45,'#7a4a24',x,.5,z);box(g,.08,.9,.45,'#7a4a24',x+s*.23,.75,z);for(const [a,b1] of [[-.18,-.18],[.18,-.18],[-.18,.18],[.18,.18]])box(g,.06,.5,.06,'#5a3418',x+a,.25,z+b1);
    }
    tube(g,.008,.008,.35,'#222222',0,h-.2,.3,4);ball(g,.1,lit('#fff0c0'),0,h-.4,.3);lamp(g,0,h-.55,.3,7,7);
    return true;
  }
  function house(it,store){
    const {w=4,d=3.4,wall='#c8a86a',roof:top='#7a62a8',inside}=it,outer=designs[it.front],inner=designs[it.room],h=outer||inner?3:it.tall?4.7:2.7,g=new THREE.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.turn??0;scene.add(g);
    // The story's house is drawn on its own.
    if(hasRooms(it)){const base=new THREE.Group();base.position.y=.18;g.add(base);const size=roomSize(it),{hide,overhead,rooms}=storyHouse({box,tube,ball,flat,paint,lit,add,lamp,roof,rnd},g,base,size.w,size.d,3,it.old,it.decor,it.id);homes.push({group:g,hide,overhead,eave:3.18,rooms});return;}
    box(g,w+.3,.18,d+.3,'#8d857a',0,.09,0,2);
    const base=new THREE.Group();base.position.y=.18;g.add(base);
    for(const a of [-1,1])for(const b of [-1,1])box(base,.18,h,.18,'#5a3418',a*w/2,h/2,b*d/2);
    let hide=[],overhead=[];
    if(!inside){
      box(base,w,h,d,wall,0,h/2,0,1.5,'boards');
      if(store){box(base,w*.7,1.1,.1,'#2a1d12',0,1.45,d/2+.02);box(base,w*.76,.12,.45,'#7a4a24',0,.9,d/2+.18);
        for(let i=0;i<14;i++)tube(base,.07,.07,.22+rnd()*.14,pick(['#d84a2b','#e9a62a','#4f8a63','#4a7fc0','#f2ead8']),-w*.3+i*w*.046,1.08,d/2+.2,8);
        for(let x=-w*.35;x<=w*.35;x+=.14)box(base,.025,1.1,.02,'#8c2f24',x,1.45,d/2+.4);lamp(base,0,2,d/2+.8,4,5);
      }else{box(base,.95,1.95,.08,'#5a3418',-w/4,.975,d/2+.03);box(base,.8,1.82,.1,'#8a5a32',-w/4,.93,d/2+.03,1,'boards');ball(base,.05,'#d8b04a',-w/4+.26,.95,d/2+.12);window_(base,w/5,1.55,d/2+.04,glass);}
      if(it.tall)for(const x of [-w/4,w/4]){window_(base,x,3.55,d/2+.04,rnd()<.5?glass:dim);window_(base,x,3.55,-d/2-.04,dim,Math.PI);}
      window_(base,-w/5,1.55,-d/2-.04,dim,Math.PI);for(const s of [-1,1])window_(base,s*(w/2+.04),1.55,0,rnd()<.5?glass:dim,s*Math.PI/2);
      const parts=roof(base,w,d,h,top,wall);
      // A porch roof over the front.
      const porch=box(base,w+.2,.08,1.3,top,0,2.28,d/2+.62,2,'ribs');porch.rotation.x=.22;
      for(const s of [-1,1])tube(base,.06,.07,2.15,'#5a3418',s*(w/2-.05),1.05,d/2+1.15);
      // A paved walk from the step to the street.
      if(it.walk>1)flat(g,1.1,it.walk,paint('#c9c2b2',2),-w/4,.03,d/2+it.walk/2);
      box(g,1.2,.1,.5,'#8d857a',-w/4,.05,d/2+.42);pot(g,w/2-.3,d/2+.55);pot(g,-w/2+.2,d/2+.55);
    }else{
      box(base,w,h,.14,wall,0,h/2,-d/2,1.5,'boards');for(const s of [-1,1])box(base,.14,h,d,wall,s*w/2,h/2,0,1.5,'boards');
      // The front wall and the roof step aside when the camera looks in.
      const front=new THREE.Group();base.add(front);if(!outer){
      box(front,w/2-1,h,.14,wall,-w/4-.5,h/2,d/2,1,'boards');box(front,w/2-.2,.9,.14,wall,w/4+.1,.45,d/2);box(front,w/2-.2,.75,.14,wall,w/4+.1,h-.375,d/2);
      box(front,.5,1.1,.14,wall,w/2-.25,1.45,d/2);window_(front,w/4-.1,1.45,d/2,glass);box(front,1.2,.65,.14,wall,-.4,h-.325,d/2);
      }
      overhead=roof(base,w,d,h,outer?'#8c4a2c':top,wall);hide=[front];
      // The ceiling and its beams, seen from inside; they go with the roof when the camera looks down into the room.
      const ceiling=flat(base,w-.1,d-.02,lit('#7a5638'),0,h-.04,0);ceiling.rotation.x=Math.PI/2;ceiling.castShadow=false;overhead.push(ceiling);
      for(let z=-d/2+.5;z<d/2;z+=.9){const beam=box(base,w-.1,.1,.12,'#4a2d18',0,h-.1,z);beam.castShadow=false;overhead.push(beam);}
      if(outer)drawnFront(base,outer,w,d,h,hide,overhead);
      flat(base,w-.1,d-.1,paint(inner?'#a9a39a':'#8a5a32',3,inner?'':'boards'),0,.02,0);if(!drawnRoom(base,inner,w,d,h))kitchen(base,w,d);
      box(g,1.4,.1,.5,'#8d857a',-.4,.05,d/2+.42);pot(g,w/2-.3,d/2+.5);
    }
    homes.push({group:g,hide,overhead,eave:h+.18});
  }
  function kitchen(g,w,d){
    const rug=add(g,new THREE.CircleGeometry(1.3,28),paint('#9a4a3a',2),0,.03,.15);rug.rotation.x=-Math.PI/2;
    box(g,1.6,.1,.9,'#7a4a24',0,.82,.1,1,'boards');for(const [a,b] of [[-.7,-.3],[.7,-.3],[-.7,.5],[.7,.5]])box(g,.1,.8,.1,'#5a3418',a,.4,b);
    // One plate, repeated four times.
    const plate=new THREE.CylinderGeometry(.16,.12,.035,20),white=paint('#f4f0e4');for(let i=0;i<4;i++)add(g,plate,white,-.54+i*.36,.89,.15);
    for(const s of [-1,1]){box(g,.45,.08,.45,'#6b3f1f',s*1.15,.5,.1);box(g,.08,.9,.45,'#6b3f1f',s*1.38,.75,.1);for(const [a,b] of [[-.18,-.08],[.18,-.08],[-.18,.28],[.18,.28]])box(g,.06,.5,.06,'#5a3418',s*1.15+a,.25,b);}
    for(const s of [-1,1]){box(g,1.6,.86,.6,'#8c6a46',s*(w/2-1),.43,-d/2+.4,1,'boards');box(g,1.68,.07,.68,'#d8cdb8',s*(w/2-1),.9,-d/2+.4);}
    tube(g,.22,.2,.26,'#4a4f5a',-w/2+.8,1.06,-d/2+.4,16);ball(g,.05,'#2b2f38',-w/2+.8,1.22,-d/2+.4);box(g,.6,.04,.4,'#aab4bd',w/2-1,.95,-d/2+.4);tube(g,.03,.03,.3,'#aab4bd',w/2-1,1.1,-d/2+.22);
    box(g,1.5,.07,.28,'#6b3f1f',-w/2+1.1,1.85,-d/2+.2);for(let i=0;i<5;i++)tube(g,.09,.09,.2+rnd()*.14,pick(['#d84a2b','#e9a62a','#f2ead8','#4a7fc0']),-w/2+.55+i*.27,2.02,-d/2+.2,10);
    box(g,.5,.66,.04,'#f2ead8',w/2-.9,1.9,-d/2+.1);box(g,.5,.16,.05,'#b23a2e',w/2-.9,2.15,-d/2+.11);
    window_(g,0,1.7,-d/2+.1,night?lit('#2b3f86'):paint('#9cc4e0'));
    tube(g,.008,.008,.35,'#222222',0,2.55,.3,4);ball(g,.1,lit('#fff0c0'),0,2.35,.3);lamp(g,0,2.2,.3,8,7);
  }
  function stall(it){
    const g=new THREE.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.turn??0;scene.add(g);const cloth=it.wall??'#c0392b';
    box(g,2.2,.85,1,'#8a5a32',0,.43,0,1,'boards');box(g,2.34,.07,1.12,'#c9a878',0,.9,0);
    for(const a of [-1,1])for(const b of [-.5,.5])tube(g,.05,.06,2.35,'#5a3418',a*1.12,1.18,b);
    for(let i=0;i<8;i++){const c=i%2?'#f2ead8':cloth,m=box(g,.31,.05,1.55,c,-1.085+i*.31,2.4,.05);m.rotation.x=.2;box(g,.3,.18,.03,c,-1.085+i*.31,2.17,.81);}
    for(let k=0;k<4;k++){const x=-.78+k*.52,c=pick(['#d84a2b','#e9a62a','#5f9a38','#8a3f7a','#f0d33a']);box(g,.46,.1,.7,'#7a4a24',x,.98,0);
      for(let i=0;i<16;i++)ball(g,.085,c,x-.16+(i%4)*.1+rnd()*.03,1.07+(i>11?.09:0),-.24+Math.floor(i%12/4)*.2,8);}
    box(g,.6,.45,.5,'#9a6a3a',1.55,.23,.3,1,'boards');ball(g,.3,'#c9b48a',-1.55,.28,.2);
    for(let i=0;i<7;i++)ball(g,.045,lit(night?'#ffe9a8':'#d8c890'),-.96+i*.32,2.12-Math.sin(i/6*Math.PI)*.12,.83,6);
    lamp(g,0,1.95,.7,4,5.5);
  }
  /** Lumpy clumps of leaves, a few shapes shared by every tree. */
  const clumps=[0,1,2].map(k=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;
    for(let v=0;v<p.count;v++){const x=p.getX(v),y=p.getY(v),z=p.getZ(v),n=1+Math.sin(x*5+k*2)*Math.sin(y*6+k)*.22+Math.sin(z*7-k*3)*.14;p.setXYZ(v,x*n,y*n,z*n);}
    g.computeVertexNormals();return g;});
  const clump=(to,r,color,x,y,z,flatten=.82)=>{const m=add(to,clumps[Math.floor(rnd()*3)],paint(color,2,'leaves'),x,y,z);m.scale.set(r,r*flatten,r);m.rotation.y=rnd()*6.28;return m;};
  /** A frond or a big leaf: a ribbon that rises, then hangs, its edge notched into leaflets. */
  function frond(to,length,width,color,x,y,z,turn,rise,notch){
    const geo=new THREE.PlaneGeometry(1,1,12,2),p=geo.attributes.position;
    for(let v=0;v<p.count;v++){const u=p.getX(v)+.5,side=p.getY(v)*2,w=width/2*Math.sin(Math.PI*(u*.92+.05))*(notch&&v%2?.5:1);p.setXYZ(v,u*length,Math.sin(u*2.4)*rise-u*u*rise*1.7-Math.abs(side)*w*.45,side*w);}
    geo.computeVertexNormals();add(to,geo,paint(color),x,y,z).rotation.y=turn;
  }
  function palm(it){
    const g=new THREE.Group();g.position.set(it.x,0,it.z);g.rotation.y=rnd()*6.28;scene.add(g);
    const h=4+rnd()*2.4,lean=rnd()*1.1,trunk=new THREE.CatmullRomCurve3([V(0,0,0),V(lean*.2,h*.45,0),V(lean,h,0)]);
    for(let i=0;i<8;i++){const a=trunk.getPoint(i/8),b=trunk.getPoint((i+1)/8),way=b.clone().sub(a),m=tube(g,.1-i*.003,.15-i*.005,way.length()*1.04,i%2?'#8a7350':'#9a835c',0,0,0,8);m.position.copy(a.add(b).multiplyScalar(.5));m.quaternion.setFromUnitVectors(V(0,1,0),way.normalize());}
    for(let i=0;i<13;i++){const low=i%2;frond(g,2.2+rnd()*.7,.85,['#2f7a3a','#43934a','#57a344'][i%3],lean,h+(low?-.05:.14),0,i*.487+rnd()*.25,low?.35:.95,true);}
    for(let i=0;i<5;i++)ball(g,.14,i%2?'#8a9a3a':'#7a5a2a',lean+Math.cos(i*1.3)*.19,h-.2,Math.sin(i*1.3)*.19);
  }
  function banana(it){
    const g=new THREE.Group();g.position.set(it.x,0,it.z);scene.add(g);
    for(const [x,z,h] of [[0,0,1.7],[.35,.2,1.2],[-.28,.25,.85]]){tube(g,.06,.11,h,'#7a9a48',x,h/2,z,8);
      for(let i=0;i<5;i++)frond(g,1.15+rnd()*.5,.62,['#4f9a44','#66ab48','#3d853c'][i%3],x,h,z,i*1.26+rnd()*.5,.75,false);}
    tube(g,.1,.03,.3,'#8a3a5a',.16,1.35,-.08,8);for(let i=0;i<7;i++)ball(g,.06,'#c8c040',.12+(i%3)*.06,1.55+Math.floor(i/3)*.07,-.1,7);
  }
  const bush=it=>{for(let i=0;i<5;i++)clump(scene,.25+rnd()*.2,pick(['#3a7a40','#4f9a46','#2f6a3a']),it.x+rnd()*.7-.35,.22+rnd()*.14,it.z+rnd()*.7-.35);
    for(let i=0;i<6;i++)ball(scene,.05,'#e05a7a',it.x+rnd()*.8-.4,.45+rnd()*.2,it.z+rnd()*.8-.4,6);};
  const rock=it=>{for(let i=0;i<3;i++){const m=add(scene,new THREE.DodecahedronGeometry(.12+rnd()*.22),paint('#8d8a86'),it.x+rnd()*.6-.3,.12,it.z+rnd()*.6-.3);m.rotation.set(rnd()*3,rnd()*3,0);}};
  const drum=it=>{tube(scene,.34,.34,.95,pick(['#2e6fb0','#3f8a4c','#b23a2e']),it.x,.48,it.z,16);for(const y of [.2,.76])tube(scene,.36,.36,.05,'#4a4f5a',it.x,y,it.z,16);};
  let lights=0;
  function streetLamp(it){tube(scene,.06,.09,3.2,'#3b3228',it.x,1.6,it.z);box(scene,.5,.05,.05,'#3b3228',it.x-.2,3.15,it.z);ball(scene,.15,lit(night?'#ffe2a0':'#e8e0c8'),it.x-.42,3.02,it.z);if(lights++<6)lamp(scene,it.x-.4,2.9,it.z,9,8);}
  let lastPole=null;
  function pole(it){
    tube(scene,.11,.14,5,'#7a6648',it.x,2.5,it.z);box(scene,1,.1,.1,'#5a4a32',it.x,4.75,it.z);
    if(lastPole)for(const s of [-.4,.4])rope(scene,[V(lastPole.x+s,4.8,lastPole.z),V((lastPole.x+it.x)/2+s,4.45,(lastPole.z+it.z)/2),V(it.x+s,4.8,it.z)],'#14141c');
    lastPole=it;
  }
  function bunting(it){
    const w=it.w??7,y=t=>3.5-Math.sin(t*Math.PI)*.4,colors=['#d84a2b','#e9c02a','#2e6fb0','#3f8a4c','#d8567a','#f2ead8'];
    for(const s of [-1,1])tube(scene,.04,.05,3.55,'#5a4a32',it.x+s*w/2,1.77,it.z,6);
    rope(scene,[0,.25,.5,.75,1].map(t=>V(it.x-w/2+t*w,y(t),it.z)),'#e8e0c8',.008);
    const flag=new THREE.BufferGeometry().setFromPoints([V(-.14,0,0),V(.14,0,0),V(0,-.34,0)]);flag.computeVertexNormals();
    for(let i=1,n=Math.floor(w/.4);i<n;i++)add(scene,flag,paint(colors[i%colors.length]),it.x-w/2+i*w/n,y(i/n)-.01,it.z);
  }
  function fence(it){
    const g=new THREE.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.turn??0;scene.add(g);const w=it.w??5;
    for(let x=-w/2;x<=w/2;x+=.28)tube(g,.045,.05,.9+rnd()*.08,'#a8823f',x,.45,0,6);for(const y of [.28,.68])box(g,w,.06,.05,'#7a5a2a',0,y,.05);
  }
  /** A flat strip along a line. */
  const ribbon=(points,width,color,y,repeat=6,lines='')=>{
    const line=curve(points,2),at=[],uv=[];let along=0;
    const side=i=>{const [ax,az]=line[Math.max(0,i-1)],[bx,bz]=line[Math.min(line.length-1,i+1)],l=Math.hypot(bx-ax,bz-az)||1,nx=-(bz-az)/l*width/2,nz=(bx-ax)/l*width/2,[x,z]=line[i];return [[x+nx,y,z+nz],[x-nx,y,z-nz]];};
    for(let i=0;i<line.length-1;i++){const [a,b]=side(i),[c,d]=side(i+1),next=along+Math.hypot(line[i+1][0]-line[i][0],line[i+1][1]-line[i][1])/10;at.push(...a,...c,...b,...b,...c,...d);uv.push(0,along,0,next,1,along,1,along,0,next,1,next);along=next;}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    // Turned to face up, whichever way the line runs.
    const n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);
    const m=add(scene,g,paint(color,repeat,lines),0,0,0);m.material.side=THREE.DoubleSide;m.castShadow=false;return line;
  };
  /** A flat piece of ground whose grain keeps its size however long the piece is. */
  const slab=(w,d,color,lines,x,y,z)=>{const m=flat(scene,w,d,paint(color,1,lines),x,y,z),uv=m.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/4,uv.getY(i)*d/4);return m;};
  const streets=world.items.filter(i=>i.type==='road'&&!i.points);
  const road=it=>{
    if(it.points){const w=it.w??3,line=ribbon(it.points,w+.9,'#8a7a48',.012,3);ribbon(it.points,w,'#bd9462',.026,1,'dirt');
      for(const [x,z] of line)if(rnd()<.5){const s=rnd()<.5?-1:1,m=add(scene,new THREE.DodecahedronGeometry(.07+rnd()*.14),paint('#a29a8a'),x+s*(w/2+.15+rnd()*.3),.07,z+rnd()-.5);m.rotation.set(rnd()*3,rnd()*3,0);}
      return;}
    const w=it.w??3,d=it.d??10,long=w>d,lift=it.z*.00001+(long?.002:0),len=long?w:d,across=long?d:w,main=!it.dirt&&across>4;
    slab(w+(long?0:main?3.4:.8),d+(long?main?3.4:.8:0),main?'#d8d2c4':'#b9b2a2','tiles',it.x,(main?.004:.008)+it.z*.00001+(long?.001:0),it.z);
    slab(w,d,it.dirt?'#bd9462':'#5d6068',it.dirt?'dirt':'asphalt',it.x,.016+lift,it.z);
    if(it.dirt)return;
    /** A strip along the road, `off` to one side of the middle. */
    const strip=(at,size,off,wide,color,y)=>flat(scene,long?size:wide,long?wide:size,lit(color),it.x+(long?at:off),y+lift,it.z+(long?off:at));
    // Where another road runs into or across this one, its curbs and edge lines stop.
    const gaps=streets.filter(o=>o!==it&&((o.w??3)>(o.d??10))!==long).flatMap(o=>{
      const at=long?o.x-it.x:o.z-it.z,reachOf=(long?o.d:o.w)/2,off=Math.abs(long?o.z-it.z:o.x-it.x),half=(long?o.w:o.d)/2;
      return off<=reachOf+across/2+.5&&Math.abs(at)<len/2+half?[[at-half-.25,at+half+.25,Math.sign(long?o.z-it.z:o.x-it.x),off+.2<reachOf]]:[];}).sort((a,b)=>a[0]-b[0]);
    for(const s of [-1,1]){
      let from=-len/2;
      for(const [a,b] of [...gaps.filter(g=>g[3]||g[2]===s),[len/2,len/2]]){
        const to=Math.min(a,len/2);
        if(to-from>.3){const mid=(from+to)/2,size=to-from;box(scene,long?size:.2,.13,long?.2:size,'#cfc8b8',it.x+(long?mid:s*(across/2+.1)),.065,it.z+(long?s*(across/2+.1):mid),1,'smooth');if(across>2.6)strip(mid,size,s*(across/2-.22),.09,'#d8d8d0',.021);}
        from=Math.max(from,b);
      }
    }
    if(main){for(const s of [-1,1])strip(0,len,s*.11,.09,'#e8b820',.022);
      for(let a=-len/2+2;a<len/2-1;a+=3.2)for(const s of [-1,1])strip(a,1.6,s*across/4,.09,'#e8e6da',.021);
      for(let a=-len/2+9;a<len/2-4;a+=17){const cover=add(scene,new THREE.CircleGeometry(.38,16),paint('#3f4248',1,'asphalt'),it.x+(long?a:-across/4),.023+lift,it.z+(long?across/4:a));cover.rotation.x=-Math.PI/2;cover.castShadow=false;}}
    else if(across>2.4)for(let a=-len/2+1.5;a<len/2-1;a+=3)strip(a,1.1,0,.09,'#d8d6c8',.022);
  };
  const water=it=>{
    if(it.points){const w=it.w??10;ribbon(it.points,w+(w>5?2.6:1),'#c8b070',.02);const line=ribbon(it.points,w,'#2f8ac4',.05);
      for(const [x,z] of line)if(w>5){for(let i=0;i<2;i++)flat(scene,.6+rnd(),.09,lit('#cfeefa'),x+rnd()*2-1,.062,z+(rnd()-.5)*(w-3));
        if(rnd()<.45){const s=rnd()<.5?-1:1,r=add(scene,new THREE.DodecahedronGeometry(.2+rnd()*.55),paint('#9a968f'),x+rnd(),.1,z+s*(w/2+.5+rnd()*.5));r.rotation.set(rnd()*3,rnd()*3,0);}}
      return;}const w=it.w??20,d=it.d??8,across=w>d;flat(scene,w+(across?0:1.6),d+(across?2.4:0),paint('#9a8a5a',12),it.x,.02,it.z);flat(scene,w,d,paint('#3a7fb0',10),it.x,.045,it.z);
    for(let i=0;i<w*d/14;i++){const x=it.x+(rnd()-.5)*(w-1),z=it.z+(rnd()-.5)*(d-.6);flat(scene,across?.6+rnd():.2,across?.08:.6+rnd(),lit('#bfe4f4'),x,.055,z);}
    for(let i=0;i<(across?w:d)/2.4;i++)for(const s of [-1,1]){const a=(rnd()-.5)*(across?w:d),e=(across?d:w)/2+rnd()*.6;const m=add(scene,new THREE.DodecahedronGeometry(.15+rnd()*.45),paint('#8d8a86'),it.x+(across?a:s*e),.1,it.z+(across?s*e:a));m.rotation.set(rnd()*3,rnd()*3,0);}};
  /** A shade tree: mostly round like a mango, some spreading like an acacia, now and then one in flower. */
  function tree(it){
    const s=.8+rnd()*.6,kind=rnd(),spread=kind>.72,bloom=kind<.07,trunk=(spread?2.1:1.7)*s;
    tube(scene,.12*s,.22*s,trunk,'#6b4a2a',it.x,trunk/2,it.z,7);
    for(let i=0;i<3;i++){const a=i*2.1+rnd(),limb=tube(scene,.05*s,.09*s,1.1*s,'#6b4a2a',it.x+Math.cos(a)*.3*s,trunk+.25*s,it.z+Math.sin(a)*.3*s,5);limb.rotation.set(Math.sin(a)*.6,0,-Math.cos(a)*.6);}
    const green=bloom?['#d8482a','#e8702a','#4f8a3a']:pick([['#2f7a34','#469a3c','#66ae44'],['#2a6a38','#3c8440','#54a04a'],['#4a8a30','#66a238','#86b844']]);
    for(let i=0;i<8;i++){const a=i*2.4,out=(i?spread?1.25:.8:0)*s*(.6+rnd()*.5),up=trunk+(spread?.55:.85)*s+(i%3)*(spread?.17:.42)*s;
      clump(scene,(.62+rnd()*.3)*s,green[i%3],it.x+Math.cos(a)*out,up,it.z+Math.sin(a)*out,spread?.6:.82);}
    clump(scene,.55*s,green[2],it.x,trunk+(spread?1.15:2.1)*s,it.z,spread?.6:.85);
  }

  /** A building from its saved drawing: the drawing stands as its front, with solid walls and a roof behind it. */
  function place(it){
    const r=recipeFor(it.name),view=designs[it.name],body=bodyOf(view,r);
    if(!body.length){house({...it,type:'house',w:r.w,d:r.d,wall:r.wall??'#c8a86a',roof:r.top??'#8f4638'});return;}
    const g=new THREE.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.turn??0;scene.add(g);
    let [x1,y1,x2,y2]=boundsOf(body);if(r.clip){x1=Math.max(x1,r.clip[0]);x2=Math.min(x2,r.clip[1]);}
    // A drawing cut off by its own frame at the top is cut there too, not stretched into a tower.
    if(r.top2)y2=Math.min(y2,r.top2);
    const k=r.w/(x2-x1),H=(y2-y1)*k,d=r.d,mid=(x1+x2)/2;
    if(!r.open){
      const h=Math.max(2.4,H*r.tall),wall=r.wall;
      box(g,r.w*.94,h,d,wall,0,h/2,0,1.5,'boards');box(g,r.w+.2,.2,d+.3,'#8d857a',0,.1,0,2);
      if(r.roof==='pitched')roof(g,r.w*.94,d,h,r.top,wall);else box(g,r.w,.18,d+.3,r.top,0,h+.09,0,2,'ribs');
      for(const s of [-1,1])for(const z of [-.25,.2])window_(g,s*(r.w*.47+.04),1.5,z*d,rnd()<.5?glass:dim,s*Math.PI/2);
      window_(g,0,1.5,-d/2-.04,dim,Math.PI);
    }
    else flat(g,r.w+1,d+2,paint('#a9a39a',4),0,.025,0);
    picture(g,textureOf(body,[x1,y1,x2,y2]),r.w,H,0,H/2+.05,d/2+(r.roof==='pitched'?.5:.08));
    const stand=(items,z)=>{
      if(!items.length)return;const [a,b1,c,e]=boundsOf(items),fit=Math.min(1,r.w*1.25/((c-a)*k)),high=(e-b1)*k*fit;
      picture(g,textureOf(items),(c-a)*k*fit,high,((a+c)/2-mid)*k*fit,Math.max(high/2,((b1+e)/2-y1)*k),z);
    };
    for(const [words,out] of r.front)stand(view.items.filter(i=>startsAny(i,words)),d/2+out);
    // A cemetery has its tombs in the yard behind the gate.
    if(r.yard)for(let row=0;row<3;row++)for(let n=0;n<7;n++){const x=-r.w/2+1+n*(r.w-2)/6+rnd()*.3,z=d/2-1.6-row*2.1;box(g,.7,.55,1.2,'#cfcac0',x,.28,z);box(g,.1,.55,.1,'#e8e4da',x,.95,z-.55);box(g,.36,.1,.1,'#e8e4da',x,1.05,z-.55);}
  }
  /** A vehicle as the app draws it: its two sides a car's width apart, with the front and back between them. */
  function vehicle(it){
    const v=vehicles[it.kind],g=new THREE.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.turn??0;scene.add(g);
    const [x1,y1,x2,y2]=boundsOf([v.art]),k=v.length/(x2-x1),H=(y2-y1)*k,side=(art,z,facing)=>picture(g,textureOf([art],[x1,y1,x2,y2],null,'#1f1412'),v.length,H,0,H/2,z,facing);
    side(v.art,v.width/2,0);
    if(!v.width)return;
    side(v.art.sides?.left??v.art,-v.width/2,v.art.sides?.left?Math.PI:0);
    for(const [name,s] of [['front',1],['back',-1]]){
      const art=v.art.sides?.[name];if(!art)continue;const [a,b1,c,e]=boundsOf([art]);
      picture(g,textureOf([art],[a,b1,c,e],null,'#1f1412'),v.width,(e-b1)*k,s*v.length*.46,(e-b1)*k/2,0,s*Math.PI/2);
    }
  }
  /** A rice field: rows of young rice. */
  function field(it){
    const w=it.w??20,d=it.d??20;flat(scene,w,d,paint(it.paddy?'#7fa0a8':it.crop?'#8a6a42':it.grass?'#5f9a3a':'#7d8a3a',Math.max(1,Math.round(w/5))),it.x,.02,it.z);
    if(it.paddy)for(const s of [-1,1]){box(scene,w,.18,.3,'#7a8a42',it.x,.09,it.z+s*d/2);box(scene,.3,.18,d,'#7a8a42',it.x+s*w/2,.09,it.z);}
    if(it.grass)return;
    // Rows of vegetables or corn, as planted.
    if(it.veg||it.corn){
      const tall=it.corn?1.3:.35,across=Math.floor(w/(it.corn?.9:1.3)),along=Math.floor(d/.7),plant=new THREE.InstancedMesh(it.corn?new THREE.ConeGeometry(.26,tall,5):new THREE.SphereGeometry(.24,7,5),paint('#ffffff'),across*along),o=new THREE.Object3D(),tint=new THREE.Color();let k=0;
      for(let i=0;i<across;i++){const x=it.x-w/2+(i+.5)*w/across;flat(scene,.5,d-.4,paint('#6f5034',2),x,.035,it.z);
        for(let j=0;j<along;j++){o.position.set(x,it.corn?tall/2:.17,it.z-d/2+(j+.5)*d/along);o.scale.setScalar(.75+rnd()*.5);o.updateMatrix();plant.setMatrixAt(k,o.matrix);plant.setColorAt(k++,tint.set(it.corn?pick(['#6aa838','#86b83c','#55903a']):pick(['#4f9a3a','#6aae40','#3f8244','#8ab84a'])));}}
      plant.receiveShadow=true;scene.add(plant);return;
    }
    const cols=Math.max(1,Math.floor(w/.8)),count=Math.min(2600,Math.floor(w*d*1.6)),rows=Math.ceil(count/cols),rice=new THREE.InstancedMesh(new THREE.ConeGeometry(.12,.5,4),paint('#a8a840'),count),m=new THREE.Object3D();
    for(let i=0;i<count;i++){m.position.set(it.x-w/2+.4+(i%cols)*.8,.25,it.z-d/2+.4+Math.floor(i/cols)*(d-.8)/rows);m.scale.setScalar(.7+rnd()*.6);m.updateMatrix();rice.setMatrixAt(i,m.matrix);}
    scene.add(rice);
  }
  function plaza(it){
    const w=it.w??8;flat(scene,w,it.d??8,paint('#c8b496',8),it.x,.03,it.z);if(it.bare)return;box(scene,2,.5,2,'#cfcac0',it.x,.25,it.z);box(scene,.9,1.6,.9,'#cfcac0',it.x,1.3,it.z);ball(scene,.4,'#8a8d92',it.x,2.5,it.z);
    for(const s of [-1,1])for(const z of [-1,1]){box(scene,1.4,.1,.5,'#6b3f1f',it.x+s*w*.3,.45,it.z+z*3);box(scene,1.4,.45,.1,'#5a3418',it.x+s*w*.3,.22,it.z+z*3);}
  }
  // Sky, ground, far hills and the things that fill the empty ground.
  const c=document.createElement('canvas');c.width=1024;c.height=512;const s=c.getContext('2d'),grad=s.createLinearGradient(0,0,0,300);
  grad.addColorStop(0,sky.top);grad.addColorStop(1,sky.low);s.fillStyle=grad;s.fillRect(0,0,1024,512);
  if(sky.stars)for(let i=0;i<500;i++){s.fillStyle=`rgba(255,255,255,${.3+rnd()*.6})`;s.fillRect(rnd()*1024,rnd()*220,1.5,1.5);}
  for(let i=0;i<26;i++){s.fillStyle=`rgba(255,255,255,${.04+rnd()*.07})`;s.beginPath();s.ellipse(rnd()*1024,90+rnd()*150,40+rnd()*90,5+rnd()*9,0,0,7);s.fill();}
  const dome=new THREE.CanvasTexture(c);dome.colorSpace=THREE.SRGBColorSpace;
  add(scene,new THREE.SphereGeometry(Math.max(190,reach*4),32,16),new THREE.MeshBasicMaterial({map:dome,side:THREE.BackSide,fog:false}),0,0,0).castShadow=false;
  scene.fog=new THREE.Fog(sky.low,reach*2.2,reach*5.5);
  if(night)add(scene,new THREE.SphereGeometry(2.2,20,14),new THREE.MeshBasicMaterial({color:'#fff6d8',fog:false}),middle.x-reach,reach*1.1,middle.z-reach*2.2);
  flat(scene,reach*9,reach*9,paint(reach>60?'#6f8a48':'#8a7d5c',Math.round(reach*1.8)),middle.x,0,middle.z);
  // A big world is ringed by two ridges of wooded mountains, rough and shaded; a small one by plain hills.
  if(reach>60)for(const [count,far,high,color] of [[34,1.75,13,'#4f7f3a'],[28,2.35,30,'#46705a']])for(let i=0;i<count;i++){
    const a=i/count*Math.PI*2+rnd()*.12,r=reach*far+rnd()*18,size=reach*(.2+rnd()*.16),g=new THREE.SphereGeometry(size,16,8,0,Math.PI*2,0,Math.PI/2),p=g.attributes.position;
    for(let v=0;v<p.count;v++){const x=p.getX(v),y=p.getY(v),z=p.getZ(v),k=1+Math.sin(x*.31+i)*.12+Math.sin(z*.27-i)*.12+Math.sin((x+z)*.7)*.05;p.setXYZ(v,x*k,y*k*(high/size)*(.7+(i*7%5)*.15),z*k);}
    g.computeVertexNormals();add(scene,g,paint(color,9),middle.x+Math.cos(a)*r,-.5,middle.z+Math.sin(a)*r).castShadow=false;
  }
  else for(let i=0;i<22;i++){const a=i/22*Math.PI*2+rnd()*.2,r=Math.max(125,reach*2.1)+rnd()*25,m=add(scene,new THREE.SphereGeometry(18+rnd()*15,9,5,0,Math.PI*2,0,Math.PI/2),lit(reach>60?pick(['#3f6a3a','#4a7a44','#355c40']):sky.hills),middle.x+Math.cos(a)*r,-.5,middle.z+Math.sin(a)*r);m.scale.y=.25+rnd()*.2;m.castShadow=false;}
  const make={house,store:it=>house(it,true),stall,palm,banana,bush,lamp:streetLamp,pole,fence,bunting,rock,drum,road,place,vehicle,field,plaza,water,tree,tag:()=>{}};
  const town=civics({scene,box,tube,ball,flat,paint,lit,add,window_,night,glass,dim});make.civic=town.civic;make.ride=it=>{rides.push({kind:it.kind,x:it.x,z:it.z,turn:it.turn??0,go:!!it.go,group:town.ride(it)});};
  for(const [worldIndex,it] of world.items.entries())make[it.type]({...it,worldIndex});
  // Forest all around a big town, one shape drawn many times.
  if(reach>60){
    const forest=new THREE.InstancedMesh(clumps[0],paint('#ffffff',3,'leaves'),2600),o=new THREE.Object3D(),tint=new THREE.Color();let k=0;
    for(let i=0;i<9000&&k<2600;i++){
      const x=middle.x+(rnd()-.5)*reach*3.6,z=middle.z+(rnd()-.62)*reach*3;
      if(x>span.x1-3&&x<span.x2+3&&z>span.z1-5&&z<span.z2+3)continue;
      const s=1.3+rnd()*2;o.position.set(x,s*.75,z);o.scale.set(s,s*(1+rnd()*.5),s);o.updateMatrix();forest.setMatrixAt(k,o.matrix);forest.setColorAt(k++,tint.set(pick(['#3f8a34','#2f7a32','#55993a','#2a6a34'])));
    }
    forest.count=k;forest.castShadow=false;scene.add(forest);
  }
  // Grass tufts, kept off roads and buildings.
  // Grass stays off roads, buildings and everything else with a floor of its own.
  const taken=world.items.flatMap(it=>{
    if(hasRooms(it))return [roomBounds(it)];
    if(it.points)return curve(it.points,it.w).map(([x,z])=>({x,z,w:it.w,d:it.w}));
    if(it.type==='place'){const r=recipeFor(it.name),across=Math.abs(Math.sin(it.turn??0))>.7;return [{x:it.x,z:it.z,w:(across?r.d:r.w)+1,d:(across?r.w:r.d)+1}];}
    if(it.type==='civic'){const [w,d]=footprints[it.kind]??[4,4];return [{x:it.x,z:it.z,w:it.w??w,d:it.d??d}];}
    return ['road','house','store','plaza','field','water'].includes(it.type)?[{x:it.x,z:it.z,w:it.w??4,d:it.d??3.4}]:[];
  });
  const clear=(x,z)=>taken.every(t=>Math.abs(x-t.x)>t.w/2+.4||Math.abs(z-t.z)>t.d/2+.4);
  const tuft=new THREE.InstancedMesh(new THREE.ConeGeometry(.07,.3,4),paint('#4f7a3a'),3000),m=new THREE.Object3D();let n=0;
  for(let i=0;i<2400&&n<2997;i++){const x=span.x1+rnd()*(span.x2-span.x1),z=span.z1+rnd()*(span.z2-span.z1);if(!clear(x,z))continue;for(let k=0;k<3&&n<3000;k++){m.position.set(x+rnd()*.3-.15,.11,z+rnd()*.3-.15);m.rotation.set(rnd()*.4-.2,0,rnd()*.4-.2);m.scale.setScalar(.6+rnd()*.8);m.updateMatrix();tuft.setMatrixAt(n++,m.matrix);}}
  tuft.count=n;tuft.receiveShadow=true;scene.add(tuft);

  scene.add(new THREE.HemisphereLight(...sky.hemi));
  const sun=new THREE.DirectionalLight(...sky.sun);sun.position.set(middle.x+reach*.5,reach*.9,middle.z+reach*.6);sun.target.position.set(middle.x,0,middle.z);scene.add(sun.target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;
  Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,far:reach*3});scene.add(sun);

  // Everything that never moves or hides is joined by material: a town of thousands of parts then draws in a few passes.
  // A vehicle's parts are joined among themselves, so that it can still drive off.
  const join=(root,stays)=>{
    root.updateMatrixWorld(true);const into=root.matrixWorld.clone().invert(),groups=new Map();
    root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.customDepthMaterial||stays(o))return;const key=o.material.uuid+o.castShadow+o.receiveShadow;(groups.get(key)??groups.set(key,[]).get(key)).push(o);});
    for(const meshes of groups.values()){
      if(meshes.length<2)continue;
      const parts=meshes.map(m=>{const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));g.applyMatrix4(into.clone().multiply(m.matrixWorld));for(const name of Object.keys(g.attributes))if(!['position','normal','uv'].includes(name))g.deleteAttribute(name);g.clearGroups();return g;});
      const joined=mergeGeometries(parts);for(const g of parts)g.dispose();if(!joined)continue;
      const one=new THREE.Mesh(joined,meshes[0].material);one.castShadow=meshes[0].castShadow;one.receiveShadow=meshes[0].receiveShadow;
      for(const m of meshes){m.geometry.dispose();m.removeFromParent();}root.add(one);
    }
  };
  const under=set=>o=>{for(;o;o=o.parent)if(set.has(o))return true;return false;};
  for(const r of rides)join(r.group,o=>{for(;o&&o!==r.group;o=o.parent)if(o.userData.apart)return true;return false;});
  const apart=o=>{for(let p=o;p;p=p.parent)if(p.userData.apart)return true;return false;};
  const keep=under(new Set([...homes.flatMap(h=>[...h.hide,...h.overhead]),...rides.map(r=>r.group)]));
  join(scene,o=>apart(o)||keep(o));
  const makeTag=it=>{
    const c=document.createElement('canvas');c.width=512;c.height=80;const x=c.getContext('2d');x.font='700 38px system-ui,sans-serif';
    const w=Math.min(500,x.measureText(it.label).width+36);x.fillStyle='rgba(255,253,246,.94)';x.strokeStyle='#4a3a2a';x.lineWidth=3;x.beginPath();x.roundRect((512-w)/2,10,w,60,14);x.fill();x.stroke();
    x.fillStyle='#2a1c14';x.textAlign='center';x.textBaseline='middle';x.fillText(it.label,256,42,480);
    const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;drawn.push(map);
    const tag=new THREE.Sprite(new THREE.SpriteMaterial({map,depthTest:false,fog:false,sizeAttenuation:false}));tag.scale.set(.16,.025,1);tag.position.set(it.x,it.type==='house'?7:9,it.z);tag.renderOrder=5;scene.add(tag);return tag;
  };
  const tags=world.items.filter(i=>i.type==='tag'||i.type==='road'&&i.label).map(makeTag);
  // House names belong to the interactive Worlds preview, never to rendered story frames.
  const houseTags=options.houseNames?world.items.filter(i=>i.type==='house'&&i.label).map(it=>({item:it,tag:makeTag(it)})):[];
  let showHouseNames=true;
  const local=new THREE.Vector3();
  return {
    rides,
    setHouseNames(show){showHouseNames=!!show;},
    /** Opens the front of a house the camera looks into. Its roof always stays on. */
    openFor(camera,target){
      // Names show only from high up, where the town is being read like a map.
      for(const tag of tags)tag.visible=camera.position.y>40;
      if(houseTags.length){
        const close=showHouseNames&&camera.position.y<50?houseTags.map(entry=>({...entry,d:Math.hypot(entry.item.x-camera.position.x,entry.item.z-camera.position.z)})).filter(entry=>entry.d<35).sort((a,b)=>a.d-b.d).slice(0,12):[];
        const visible=new Set(close.map(entry=>entry.tag));
        for(const entry of houseTags)entry.tag.visible=visible.has(entry.tag);
      }
      for(const home of homes){
        if(!home.hide.length)continue;
        home.group.worldToLocal(local.copy(camera.position));
        // A house of several rooms opens for a look at any of them.
        const at=home.rooms&&home.group.worldToLocal(target.clone()),near=at?at.x>home.rooms[0]-1&&at.x<home.rooms[1]+1&&Math.abs(at.z)<4:target.distanceTo(home.group.position)<4;
        const open=near&&(local.z>2.2||local.y>4);
        for(const part of home.hide)part.visible=!open;
      }
    },
    dispose(){
      scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.isInstancedMesh)o.dispose();}});
      for(const tag of [...tags,...houseTags.map(entry=>entry.tag)])tag.material.dispose();
      for(const x of drawn)x.dispose();
      for(const mat of materials.values())mat.dispose();for(const t of maps.values())t.dispose();dome.dispose();
    },
  };
}
