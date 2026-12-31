/** Builds the 3D scene of a world. Every building is solid on all sides; an inside is built only where the world asks for one. */
import * as THREE from 'three';
import {boundsOf,partsOf,textureOf} from './designs.mjs';

const skies={night:{top:'#081246',low:'#6f96d4',hills:'#132463',hemi:['#a8c0ff','#5a4632',1.25],sun:['#c8d6ff',1.6],stars:true,glow:1},
  afternoon:{top:'#4a86d0',low:'#f6c58a',hills:'#6a7aa8',hemi:['#fff0d8','#8a6a48',1.7],sun:['#ffdcaa',2.2],stars:false,glow:0},
  morning:{top:'#79b4e8',low:'#e8f2f6',hills:'#7f9ab8',hemi:['#ffffff','#8a7658',1.9],sun:['#fff4dc',2.4],stars:false,glow:0}};

/** `designs` are the views of saved places, by name; a building without its design is plain. */
export function buildWorld(scene,world,designs={}){
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const maps=new Map(),materials=new Map(),sky=skies[world.time]??skies.night,pick=list=>list[Math.floor(rnd()*list.length)];
  /** A blotchy hand-painted surface; `lines` adds boards or roof ribs. */
  function texture(color,repeat,lines){
    const key=[color,repeat,lines].join('|');if(maps.has(key))return maps.get(key);
    const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
    x.fillStyle=color;x.fillRect(0,0,256,256);
    for(let i=0;i<1100;i++){x.fillStyle=rnd()<.5?'rgba(255,255,255,.06)':'rgba(0,0,0,.07)';x.beginPath();x.ellipse(rnd()*256,rnd()*256,2+rnd()*16,1+rnd()*9,rnd()*3,0,7);x.fill();}
    if(lines){const across=lines==='boards';for(let i=0;i<256;i+=across?32:22){x.fillStyle='rgba(0,0,0,.24)';x.fillRect(across?0:i,across?i:0,across?256:3,across?3:256);x.fillStyle='rgba(255,255,255,.14)';x.fillRect(across?0:i+4,across?i+4:0,across?256:3,across?2:256);}}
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
  const lamp=(to,x,y,z,power,range)=>{if(!night)return;const l=new THREE.PointLight('#ffbc66',power,range,1.6);l.position.set(x,y,z);to.add(l);};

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
  const homes=[],drawn=[];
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
    const {w=4,d=3.4,wall='#c8a86a',roof:top='#7a62a8',inside}=it,outer=designs[it.front],inner=designs[it.room],h=outer||inner?3:2.7,g=new THREE.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.turn??0;scene.add(g);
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
      window_(base,-w/5,1.55,-d/2-.04,dim,Math.PI);for(const s of [-1,1])window_(base,s*(w/2+.04),1.55,0,rnd()<.5?glass:dim,s*Math.PI/2);
      const parts=roof(base,w,d,h,top,wall);
      // A porch roof over the front.
      const porch=box(base,w+.2,.08,1.3,top,0,2.28,d/2+.62,2,'ribs');porch.rotation.x=.22;
      for(const s of [-1,1])tube(base,.06,.07,2.15,'#5a3418',s*(w/2-.05),1.05,d/2+1.15);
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
  function palm(it){
    const g=new THREE.Group();g.position.set(it.x,0,it.z);g.rotation.y=rnd()*6.28;scene.add(g);
    const h=3.8+rnd()*2,lean=rnd()*.9,curve=new THREE.CatmullRomCurve3([V(0,0,0),V(lean*.25,h*.45,0),V(lean,h,0)]);
    add(g,new THREE.TubeGeometry(curve,10,.13,7),paint('#8a7350',1,'boards'),0,0,0);
    for(let i=0;i<9;i++){
      // A frond is a ribbon that rises, then hangs, narrowing to its tip.
      const geo=new THREE.PlaneGeometry(2.2,.6,10,2),p=geo.attributes.position;
      for(let v=0;v<p.count;v++){const u=p.getX(v)/2.2+.5,side=p.getY(v)/.3;p.setXYZ(v,u*2.2,Math.sin(u*2.4)*.5-u*u*.9-Math.abs(side)*.12,side*.3*Math.sin(Math.PI*(u*.92+.04))*(v%2?1:.75));}
      geo.computeVertexNormals();add(g,geo,paint(i%2?'#2f6e43':'#3b8050'),lean,h,0).rotation.y=i*.7+rnd()*.3;
    }
    for(let i=0;i<3;i++)ball(g,.13,'#7a5a2a',lean+Math.cos(i*2.1)*.17,h-.15,Math.sin(i*2.1)*.17);
  }
  function banana(it){
    const g=new THREE.Group();g.position.set(it.x,0,it.z);scene.add(g);tube(g,.09,.13,1.5,'#6d8a45',0,.75,0);
    for(let i=0;i<7;i++){const a=i*.9+rnd()*.4,leaf=ball(g,.5,pick(['#3f8a4c','#4f9a50','#2f6e43']),Math.cos(a)*.5,1.7+rnd()*.35,Math.sin(a)*.5);leaf.scale.set(1.5,.07,.55);leaf.rotation.set(0,-a,.45-rnd()*.5);}
  }
  const bush=it=>{for(let i=0;i<6;i++)ball(scene,.22+rnd()*.2,pick(['#2f6e43','#3f8a4c','#285a38']),it.x+rnd()*.7-.35,.2+rnd()*.15,it.z+rnd()*.7-.35,8);};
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
  const road=it=>{flat(scene,(it.w??3)+.5,(it.d??10)+.5,paint('#6f6250',8),it.x,.006+it.z*.00001,it.z);flat(scene,it.w??3,it.d??10,paint('#b0a084',6),it.x,.014+it.z*.00001,it.z);};

  // Sky, ground, far hills and the things that fill the empty ground.
  const c=document.createElement('canvas');c.width=1024;c.height=512;const s=c.getContext('2d'),grad=s.createLinearGradient(0,0,0,300);
  grad.addColorStop(0,sky.top);grad.addColorStop(1,sky.low);s.fillStyle=grad;s.fillRect(0,0,1024,512);
  if(sky.stars)for(let i=0;i<500;i++){s.fillStyle=`rgba(255,255,255,${.3+rnd()*.6})`;s.fillRect(rnd()*1024,rnd()*220,1.5,1.5);}
  for(let i=0;i<26;i++){s.fillStyle=`rgba(255,255,255,${.04+rnd()*.07})`;s.beginPath();s.ellipse(rnd()*1024,90+rnd()*150,40+rnd()*90,5+rnd()*9,0,0,7);s.fill();}
  const dome=new THREE.CanvasTexture(c);dome.colorSpace=THREE.SRGBColorSpace;
  add(scene,new THREE.SphereGeometry(95,32,16),new THREE.MeshBasicMaterial({map:dome,side:THREE.BackSide,fog:false}),0,0,0).castShadow=false;
  scene.fog=new THREE.Fog(sky.low,42,110);
  if(night)add(scene,new THREE.SphereGeometry(2.2,20,14),new THREE.MeshBasicMaterial({color:'#fff6d8',fog:false}),-30,34,-70);
  flat(scene,180,180,paint('#8a7d5c',40),0,0,0);
  for(let i=0;i<22;i++){const a=i/22*Math.PI*2+rnd()*.2,r=62+rnd()*14,m=add(scene,new THREE.SphereGeometry(9+rnd()*8,9,5,0,Math.PI*2,0,Math.PI/2),lit(sky.hills),Math.cos(a)*r,-.5,Math.sin(a)*r);m.scale.y=.45+rnd()*.3;m.castShadow=false;}
  const make={house,store:it=>house(it,true),stall,palm,banana,bush,lamp:streetLamp,pole,fence,bunting,rock,drum,road};
  for(const it of world.items)make[it.type](it);
  // Grass tufts, kept off roads and buildings.
  const clear=(x,z)=>world.items.every(it=>{const r=it.type==='road';return r||it.type==='house'||it.type==='store'?Math.abs(x-it.x)>(it.w??4)/2+.4||Math.abs(z-it.z)>(it.d??3.4)/2+.4:true;});
  const tuft=new THREE.InstancedMesh(new THREE.ConeGeometry(.07,.3,4),paint('#4f7a3a'),1400),m=new THREE.Object3D();let n=0;
  for(let i=0;i<700&&n<1397;i++){const x=rnd()*44-22,z=rnd()*44-30;if(!clear(x,z))continue;for(let k=0;k<3&&n<1400;k++){m.position.set(x+rnd()*.3-.15,.11,z+rnd()*.3-.15);m.rotation.set(rnd()*.4-.2,0,rnd()*.4-.2);m.scale.setScalar(.6+rnd()*.8);m.updateMatrix();tuft.setMatrixAt(n++,m.matrix);}}
  tuft.count=n;tuft.receiveShadow=true;scene.add(tuft);

  scene.add(new THREE.HemisphereLight(...sky.hemi));
  const sun=new THREE.DirectionalLight(...sky.sun);sun.position.set(10,16,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;
  Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,far:70});scene.add(sun);

  const local=new THREE.Vector3();
  return {
    /** Opens a house the camera looks into, from its front or from above. */
    openFor(camera,target){
      for(const home of homes){
        if(!home.hide.length)continue;
        home.group.worldToLocal(local.copy(camera.position));
        const open=target.distanceTo(home.group.position)<4&&(local.z>2.2||local.y>4);
        for(const part of home.hide)part.visible=!open;
        // Somebody inside, or looking in from below the eaves, still sees a roof.
        for(const part of home.overhead)part.visible=!(open&&local.y>home.eave);
      }
    },
    dispose(){
      scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.isInstancedMesh)o.dispose();}});
      for(const x of drawn)x.dispose();
      for(const mat of materials.values())mat.dispose();for(const t of maps.values())t.dispose();dome.dispose();
    },
  };
}
