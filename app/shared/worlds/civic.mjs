/** The town's public buildings and vehicles, built from simple solid shapes so they look whole from every side. */
import * as THREE from 'three';
import {footprints} from './footprints.mjs';

export {footprints};

export function civics({scene,box,tube,ball,flat,paint,lit,add,window_,night,glass,dim}){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const group=it=>{const g=new THREE.Group();g.position.set(it.x,0,it.z);g.rotation.y=it.turn??0;scene.add(g);return g;};
  /** A name painted on a board. */
  const sign=(g,text,x,y,z,w,color='#f4efe2',ink='#2a1c14')=>{
    const c=document.createElement('canvas');c.width=1024;c.height=128;const s=c.getContext('2d');s.fillStyle=color;s.fillRect(0,0,1024,128);s.fillStyle=ink;s.textAlign='center';s.textBaseline='middle';
    let size=84;do{s.font=`800 ${size}px system-ui,sans-serif`;size-=4;}while(s.measureText(text).width>960);s.fillText(text,512,68);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;add(g,new THREE.PlaneGeometry(w,w/8),new THREE.MeshBasicMaterial({map:t}),x,y,z);
  };
  /** A hipped or gabled roof: two slopes and their ends. */
  function gable(g,w,d,y,h,color,x=0,z=0,turn=0){
    const r=new THREE.Group();r.position.set(x,y,z);r.rotation.y=turn;g.add(r);
    const half=d/2+.35,slope=Math.hypot(half,h),angle=Math.atan2(h,half);
    for(const s of [-1,1]){box(r,w+.6,.14,slope,color,0,h/2,s*half/2,3,'ribs').rotation.x=s*angle;}
    box(r,w+.65,.16,.25,'#4a2d18',0,h+.04,0);
    const end=new THREE.Shape([new THREE.Vector2(-d/2,0),new THREE.Vector2(d/2,0),new THREE.Vector2(0,h*d/2/half)]);
    for(const s of [-1,1])add(r,new THREE.ShapeGeometry(end),paint('#e8dcc0'),s*w/2,0,0).rotation.y=Math.PI/2;
  }
  const windows=(g,w,y,z,facing,every=2.2)=>{const n=Math.max(1,Math.floor(w/every));for(let i=0;i<n;i++)window_(g,(i-(n-1)/2)*(w/n),y,z,i%3===1?glass:dim,facing);};
  /** A block with windows on all sides. */
  function hallBlock(g,w,d,floors,wall,x=0,z=0,turn=0){
    const b=new THREE.Group();b.position.set(x,0,z);b.rotation.y=turn;g.add(b);const h=floors*2.6;
    box(b,w+.4,.3,d+.4,'#9a9184',0,.15,0,2);box(b,w,h,d,wall,0,h/2+.2,0,1,'smooth');
    for(let f=0;f<floors;f++){const y=1.55+f*2.6;windows(b,w,y,d/2+.05,0);windows(b,w,y,-d/2-.05,Math.PI);for(const s of [-1,1]){const side=new THREE.Group();side.position.x=s*(w/2+.05);side.rotation.y=s*Math.PI/2;b.add(side);windows(side,d,y,0,0);}
      if(f)box(b,w+.1,.12,d+.1,'#7a4a24',0,f*2.6+.25,0);}
    return {b,h:h+.2};
  }
  const door=(g,x,z,w=1.4,h=2)=>{box(g,w+.2,h+.1,.1,'#4a2d18',x,h/2+.2,z);box(g,w,h,.14,'#8a5a32',x,h/2+.2,z,1,'boards');};
  const posts=(g,w,d,h,color,nx=4)=>{for(let i=0;i<nx;i++)for(const s of [-1,1])tube(g,.09,.11,h,color,-w/2+i*w/(nx-1),h/2,s*d/2);};
  const flag=(g,x,z)=>{tube(g,.05,.07,6,'#d8d8d8',x,3,z);box(g,1.5,.42,.03,'#0038a8',x+.8,5.75,z);box(g,1.5,.42,.03,'#ce1126',x+.8,5.33,z);add(g,new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0,.42),new THREE.Vector2(.75,0),new THREE.Vector2(0,-.42)])),lit('#ffffff'),x+.06,5.54,z+.03);ball(g,.11,lit('#fcd116'),x+.3,5.54,z+.04,8);};
  const make={
    church(g,it){
      const stone='#ead7ae';
      box(g,9,.4,13,'#9a9184',0,.2,0,2);box(g,8,5,12,stone,0,2.7,0,1,'smooth');gable(g,12,8,5.2,2.6,'#a8453a',0,0,Math.PI/2);
      // The front rises above the roof, with its door, round window and cross.
      box(g,8.4,6.2,.4,stone,0,3.3,6.1,1,'smooth');add(g,new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-4.2,0),new THREE.Vector2(4.2,0),new THREE.Vector2(0,2.6)])),paint(stone,1,'smooth'),0,6.4,6.32);
      door(g,0,6.34,2,3);add(g,new THREE.TorusGeometry(1,.14,8,24),paint('#7a5a3a'),0,5.1,6.34);add(g,new THREE.CircleGeometry(.95,24),night?lit('#ffd27a'):paint('#6a8ab8'),0,5.1,6.33);
      for(const x of [-3.6,-1.7,1.7,3.6])box(g,.35,6,.25,'#c9b48a',x,3.2,6.35);
      box(g,.16,1.3,.16,'#f4efe2',0,9.7,6.1);box(g,.7,.16,.16,'#f4efe2',0,9.9,6.1);
      // The bell tower at the side.
      box(g,3,9,3,stone,5.7,4.5,4.4,1,'smooth');for(const y of [3,6])box(g,3.3,.25,3.3,'#b89a6a',5.7,y,4.4);
      for(const s of [-1,1]){box(g,1.1,1.6,.1,'#2a1c14',5.7,7.6,4.4+s*1.52);box(g,.1,1.6,1.1,'#2a1c14',5.7+s*1.52,7.6,4.4);}
      tube(g,1.5,1.7,.6,'#c9b48a',5.7,9.3,4.4,8);add(g,new THREE.SphereGeometry(1.5,16,8,0,Math.PI*2,0,Math.PI/2),paint('#a8453a',2),5.7,9.6,4.4);box(g,.12,1,.12,'#f4efe2',5.7,11.55,4.4);box(g,.5,.12,.12,'#f4efe2',5.7,11.7,4.4);
      for(const s of [-1,1])for(let i=0;i<4;i++)window_(g,s*4.08,2.6,-4+i*2.6,dim,s*Math.PI/2);
      box(g,4,.25,1.4,'#b0a390',0,.12,7.2);
      // The forecourt, its hedges and benches.
      flat(g,8.4,4.6,paint('#cdbfa2',4),0,.045,8.8);for(const s of [-1,1]){for(let i=0;i<6;i++)ball(g,.42,['#3f8a3a','#2f7238'][i%2],s*4.5,.35,7+i*.75,7);box(g,.5,.12,1.6,'#6b3f1f',s*3,.5,9.2);for(const e of [-.6,.6])box(g,.45,.45,.12,'#5a3418',s*3,.22,9.2+e);}sign(g,it.label,0,3.75,6.53,3.2);
    },
    market(g,it){
      flat(g,19,14,paint('#bcae92',5),0,.03,.4);
      // Sellers who spill out past the roof, under umbrellas.
      for(const s of [-1,1])for(const [z,cloth] of [[-1.5,'#2e6fb0'],[2.5,'#c0392b']]){const x=s*8.2;box(g,1.4,.7,1.6,'#8a5a32',x,.35,z,1,'boards');tube(g,.05,.05,2.4,'#d8d2c2',x,1.2,z,6);tube(g,.08,1.3,.5,cloth,x,2.55,z,8);for(let k=0;k<9;k++)ball(g,.16,['#d84a2b','#e9a62a','#5f9a38'][(k+(z>0?1:0))%3],x-.35+(k%3)*.35,.84,z-.45+Math.floor(k/3)*.45,7);}
      for(const [x,z] of [[-6.4,5.6],[-5.6,5.9],[6.2,5.7]])box(g,.7,.55,.7,'#a87a46',x,.28,z,1,'boards');for(const x of [3.6,4.3])ball(g,.4,'#e0d2a8',x,.34,5.8,9);
      posts(g,13,9,3.2,'#4a6b52',5);box(g,13.6,.2,9.6,'#b0a390',0,.1,0,2);
      gable(g,13,9.4,3.2,2.2,'#a8622f');box(g,13,2.8,.2,'#c8b48a',0,1.4,-4.6,3,'boards');
      for(let i=0;i<5;i++){const x=-5+i*2.5,cloth=['#c0392b','#2e6fb0','#d98b1f','#3f8a4c','#8a3f7a'][i];
        box(g,1.9,.8,1,'#8a5a32',x,.6,3.4,1,'boards');const awning=box(g,2.2,.08,1.4,cloth,x,2.65,4.9);awning.rotation.x=.3;
        for(let k=0;k<12;k++){
          const fx=x-.75+(k%6)*.3,fz=3.2+Math.floor(k/6)*.35;
          const fruit=new THREE.Group();fruit.position.set(fx,1.1,fz);g.add(fruit);
          fruit.userData.apart=true;fruit.userData.worldAnchor='outdoor-'+it.worldIndex+'/fruit/'+i+'/'+k;
          fruit.userData.home=fruit.position.clone();
          ball(fruit,.13,['#d84a2b','#e9a62a','#5f9a38','#f0d33a'][(i+k)%4],0,0,0,7);
        }}
      sign(g,it.label,0,4.1,5.35,8);
    },
    hall(g,it){
      const w=it.w??12,d=it.d??8,{h}=hallBlock(g,w,d,2,'#f0e2bc');gable(g,w,d,h,1.9,'#a8453a');
      for(let i=0;i<4;i++)tube(g,.18,.2,3,'#f8f4e8',-2.4+i*1.6,1.5,d/2+1.2);box(g,5.6,.3,1.8,'#f8f4e8',0,3.1,d/2+.8);gable(g,5.6,1.6,3.2,.8,'#a8453a',0,d/2+.8);
      door(g,0,d/2+.08);box(g,6,.25,2.6,'#b0a390',0,.12,d/2+1.3);sign(g,it.label,0,2.9,d/2+2.02,5);flag(g,-w/2-.8,d/2+1.5);
    },
    school(g,it){
      for(const [w,x,z,turn] of [[18,0,-8,0],[16,-8,4,Math.PI/2]]){const {b,h}=hallBlock(g,w,5,2,'#e8d29a',x,z,turn);gable(b,w,5,h,1.6,'#4a7a52');box(b,w,.15,1.4,'#4a7a52',0,2.75,3.1);for(let i=0;i<=6;i++)tube(b,.08,.08,2.7,'#f8f4e8',-w/2+i*w/6,1.35,3.7);for(let i=0;i<4;i++)door(b,-w/2+2+i*(w-4)/3,2.56,.9,1.9);}
      sign(g,it.label,0,5.95,-5.2,10);flag(g,2,0);
    },
    clinic(g,it){const {h}=hallBlock(g,8,6,1,'#f4f2ea');box(g,8.5,.3,6.5,'#c8504a',0,h+.15,0);door(g,0,3.1);box(g,.35,1,.05,lit('#d8302a'),-3,2.2,3.08);box(g,1,.35,.05,lit('#d8302a'),-3,2.2,3.08);sign(g,it.label,0,3.45,3.3,6);},
    police(g,it){const {h}=hallBlock(g,5.4,4.4,1,'#e8eef4');gable(g,5.4,4.4,h,1,'#2a52a0');box(g,5.5,.4,4.5,'#2a52a0',0,.55,0);door(g,0,2.3,1.1);sign(g,it.label,0,2.95,2.5,4,'#2a52a0','#ffffff');},
    fire(g,it){const {h}=hallBlock(g,8,7,1,'#f0e6d2');gable(g,8,7,h,1.4,'#a8302a');for(const x of [-2,2]){box(g,3,2.4,.1,'#2a1c14',x,1.4,3.55);box(g,3.2,.2,.2,'#c8302a',x,2.7,3.55);}sign(g,it.label,0,3.15,3.75,6,'#c8302a','#ffffff');},
    terminal(g,it){
      flat(g,20,13,paint('#8a8d92',6),0,.035,0);
      for(let i=0;i<5;i++)for(const z of [-5,0])tube(g,.14,.16,3.4,'#4a6b8a',-9+i*4.5,1.7,z);
      gable(g,19,6,3.4,1.5,'#a8453a',0,-2.5);for(let i=0;i<5;i++){box(g,1.6,.1,.45,'#6b3f1f',-7+i*3.5,.5,-4.6);box(g,1.6,.45,.1,'#5a3418',-7+i*3.5,.25,-4.6);}
      box(g,3,2.4,2,'#e8d8b0',-8,1.2,-4);window_(g,-8,1.5,-2.96,glass);sign(g,it.label,0,3.5,.9,9);
    },
    busstop(g,it){posts(g,4,1.6,2.4,'#4a4f5a',3);box(g,4.6,.14,2.2,'#4a6b8a',0,2.45,0,2,'ribs');box(g,4,1.4,.08,'#9ab8c8',0,1.4,-.8);box(g,3.4,.1,.5,'#6b3f1f',0,.55,-.45);sign(g,it.label,0,2.75,1.11,3);},
    shed(g,it){posts(g,8,3.4,2.5,'#6b4a2a',4);gable(g,8.2,3.8,2.5,1,'#a8622f');box(g,8,.12,.5,'#6b3f1f',0,.5,-1.8);sign(g,it.label,0,2.55,2.3,6);},
    gas(g,it){
      flat(g,11,8,paint('#9a9a9e',4),0,.035,0);for(const x of [-3.5,3.5])tube(g,.22,.22,3.4,'#f4f4f4',x,1.7,0);
      box(g,10,.6,5,'#f4f4f4',0,3.6,0,1,'smooth');box(g,10.1,.2,5.1,'#c8302a',0,3.45,0);
      for(const x of [-2.4,0,2.4]){box(g,.6,1.3,.4,'#c8302a',x,.75,0);box(g,.44,.35,.06,lit('#dff4ff'),x,1.15,.22);box(g,1.2,.15,.8,'#b0a390',x,.08,0);}
      box(g,4,2.6,2.6,'#f0ece0',0,1.3,-5);window_(g,-1,1.5,-3.68,glass);door(g,1,-3.68,.9,1.9);sign(g,it.label,0,3.62,2.53,6,'#c8302a','#ffffff');
    },
    gazebo(g){
      tube(g,2.8,3,.4,'#c9b8a0',0,.2,0,8);for(let i=0;i<8;i++){const a=i*Math.PI/4;tube(g,.11,.13,2.8,'#f4efe2',Math.cos(a)*2.4,1.8,Math.sin(a)*2.4);if(i!==2){const r=box(g,1.85,.1,.08,'#7a4a24',Math.cos(a+Math.PI/8)*2.25,1,Math.sin(a+Math.PI/8)*2.25);r.rotation.y=-a-Math.PI*5/8;}}
      tube(g,.3,3.2,1.7,'#a8453a',0,4,0,8);ball(g,.25,'#e8c04a',0,5,0);
      // Four lawns with walks crossing between them.
      for(const sx of [-1,1])for(const sz of [-1,1]){flat(g,8.4,10.4,paint('#c9bfa8',4),sx*6.4,.045,sz*7.6);flat(g,8,10,paint('#62a040',3),sx*6.4,.055,sz*7.6);
        for(const [dx,dz] of [[-2.8,-3.6],[2.8,3.6]])for(let i=0;i<3;i++)ball(g,.45,['#3f8a3a','#2f7238','#52963e'][i],sx*6.4+dx+i*.5-.5,.4,sz*7.6+dz+(i%2)*.4,7);}
      // Flower beds in the lawns.
      for(const sx of [-1,1])for(const sz of [-1,1]){tube(g,1.8,1.9,.25,'#8d857a',sx*6,.12,sz*7,12);tube(g,1.6,1.6,.2,'#4f8a3a',sx*6,.26,sz*7,12);for(let i=0;i<9;i++)ball(g,.18,['#d8567a','#e9c02a','#d84a2b'][i%3],sx*6+Math.cos(i*.7)*1.2,.45,sz*7+Math.sin(i*.7)*1.2,7);}
    },
    crossing(g){for(let z=-2.6;z<=2.6;z+=1)flat(g,3,.55,paint('#f2f0e8',1,'smooth'),0,.042,z);},
    goal(g){for(const z of [-1.8,1.8])tube(g,.07,.07,2,'#f4f4f4',0,1,z);box(g,.12,.12,3.7,'#f4f4f4',0,2,0);},
    flag(g){box(g,1.4,.5,1.4,'#cfcac0',0,.25,0);flag(g,0,0);},
    playground(g){
      flat(g,9,7,paint('#d8c08a',3),0,.035,0);
      for(const x of [-3.2,-1]){for(const z of [-.7,.7]){const leg=tube(g,.06,.06,2.5,'#c8302a',x,1.15,z);leg.rotation.x=-z*.4;}}
      tube(g,.06,.06,2.4,'#c8302a',-2.1,2.3,0).rotation.z=Math.PI/2;for(const x of [-2.6,-1.6]){box(g,.5,.07,.3,'#2a1c14',x,.6,0);for(const s of [-.2,.2])tube(g,.012,.012,1.7,'#555555',x+s,1.45,0,4);}
      box(g,1,.12,1,'#e8b020',2,1.6,-1);for(const x of [1.6,2.4])for(const z of [-1.4,-.6])tube(g,.06,.06,1.6,'#2a62b0',x,.8,z);
      box(g,.7,.08,2.6,'#e8b020',2,.85,.5).rotation.x=.6;gable(g,1.1,1.1,2.5,.6,'#c8302a',2,-1);for(const x of [1.55,2.45])tube(g,.04,.04,1,'#2a62b0',x,2.1,-1.4);
    },
    lookout(g){
      add(g,new THREE.SphereGeometry(9,20,10,0,Math.PI*2,0,Math.PI/2),paint('#5f8a3a',6),0,-.2,0).scale.y=.6;
      for(let i=0;i<14;i++){const k=i/14,z=8.8-k*6.6,y=.6*9*Math.sqrt(Math.max(0,1-(z/9)**2))-.2;box(g,1.6,.22,.55,'#c8a878',0,y+.06,z);if(i%3===0)for(const s of [-1,1])tube(g,.05,.05,1,'#6b4a2a',s*.95,y+.5,z,6);}
      const top=new THREE.Group();top.position.y=5.1;g.add(top);
      box(top,4,.25,4,'#8a5a32',0,0,0,1,'boards');posts(top,3.6,3.6,2.4,'#6b4a2a',2);tube(top,.2,3.1,1.5,'#a8453a',0,3.1,0,4).rotation.y=Math.PI/4;for(const s of [-1,1]){box(top,3.8,.1,.1,'#6b3f1f',0,.9,s*1.8);box(top,.1,.1,3.8,'#6b3f1f',s*1.8,.9,0);}
    },
    cemetery(g,it){
      const w=it.w??18,d=it.d??12;flat(g,w,d,paint('#6f9a4a',4),0,.035,0);flat(g,1.2,d,paint('#c9bfa8',4),0,.045,0);
      for(const s of [-1,1])for(const z of [-d/2+.8,d/2-.9]){const x=s*(w/2-.7);tube(g,.12,.16,1,'#6b4a2a',x,.5,z,7);tube(g,.05,.65,2.6,'#2f6a38',x,2.2,z,9);}
      for(const s of [-1,1]){box(g,.3,1.1,d,'#e8e4d8',s*w/2,.55,0,2);box(g,w/2-1.4,1.1,.3,'#e8e4d8',s*(w/4+.7),.55,d/2,2);box(g,.5,2.2,.5,'#d8d2c2',s*1.4,1.1,d/2);}
      box(g,w,1.1,.3,'#e8e4d8',0,.55,-d/2,2);box(g,3.4,.2,.25,'#4a4f5a',0,2.3,d/2);
      for(let r=0;r<4;r++)for(let c=0;c<8;c++){const x=-w/2+1.6+c*(w-3.2)/7,z=-d/2+1.6+r*(d-3.4)/3,tall=(r*8+c)%11===0?1.4:.7;box(g,1,.55,1.5,(r+c)%3?'#d8d4ca':'#bfc4c8',x,.28,z);box(g,.12,tall,.12,'#f4f2ea',x,.55+tall/2,z-.7);box(g,.45,.12,.12,'#f4f2ea',x,.55+tall*.75,z-.7);}
    },
    // A nipa house on posts: bamboo walls, a steep roof of thatch or tin, a porch and a ladder. No two neighbours quite alike.
    hut(g,it){
      const v=Math.abs(Math.round(it.x*7+it.z*3))%6,wall=['#c8a25e','#b58a4c','#d2b374','#a97c46','#bfa06a','#c49a58'][v],top=['#c2a152','#a8352c','#b39448','#7d858c','#c2a152','#9c5a30'][v],thatch=v%2===0;
      for(const x of [-1.6,0,1.6])for(const z of [-1.2,1.2,2.3])tube(g,.08,.1,.9,'#6b4a2a',x,.45,z,7);
      box(g,3.8,.14,3.9,'#8a6a3a',0,.95,.45,2,'boards');box(g,3.6,1.8,2.6,wall,0,1.9,-.1,3,'ribs');
      for(const x of [-1.8,1.8])for(const z of [-1.4,1.2])box(g,.16,1.85,.16,'#6b4a2a',x,1.92,z);
      const roof=new THREE.ConeGeometry(Math.SQRT1_2,1,4,1);roof.rotateY(Math.PI/4);
      const top1=add(g,roof,paint(top,4,thatch?'':'ribs'),0,3.55,.05);top1.scale.set(5,1.6,4.2);
      // The porch roof, its posts and the rail.
      const porch=box(g,4,.1,1.5,top,0,2.6,1.95,2,thatch?'':'ribs');porch.rotation.x=.25;
      for(const x of [-1.8,1.8]){tube(g,.07,.07,1.5,'#6b4a2a',x,1.7,2.35,7);box(g,.06,.06,1.1,'#7a5a2a',x,1.55,1.8);}
      for(const s of [-1,1])box(g,1.2,.07,.07,'#7a5a2a',s*1.25,1.55,2.35);
      door(g,-.7,1.22,.75,1.35);window_(g,.85,2,1.23,dim);for(const s of [-1,1])window_(g,s*1.83,1.95,-.1,dim,s*Math.PI/2);
      for(let i=0;i<4;i++)box(g,.8,.08,.22,'#8a6a3a',0,.82-i*.22,2.5+i*.24);
      // A water jar, firewood or washing by the house.
      if(v<2)ball(g,.45,'#a4522f',2.5,.42,1.2,12);
      else if(v<4)for(let i=0;i<9;i++)tube(g,.1,.1,1.1,'#7a5230',-2.5,.12+Math.floor(i/3)*.19,-.6+(i%3)*.22,7).rotation.z=Math.PI/2;
      else{for(const z of [-1.2,1.2])tube(g,.05,.05,1.6,'#6b4a2a',2.8,.8,z,6);box(g,.02,.02,2.4,'#e8e0c8',2.8,1.55,0);['#d8432f','#f2ead8','#2e6fb0'].forEach((cl,i)=>box(g,.03,.6,.5,cl,2.8,1.22,-.7+i*.7,1,'smooth'));}
    },
    carabao(g){
      const hide='#4a4448';box(g,1.7,.8,.8,hide,0,1,0);ball(g,.45,hide,-.75,1.05,0,12);for(const x of [-.55,.6])for(const z of [-.25,.25])tube(g,.11,.09,.7,hide,x,.35,z,7);
      box(g,.5,.45,.45,hide,1.1,1.25,0);box(g,.3,.25,.36,'#6a605c',1.42,1.12,0);for(const s of [-1,1]){const horn=tube(g,.02,.08,.7,'#d8cfb8',1.05,1.55,s*.4,7);horn.rotation.x=s*1.1;}tube(g,.03,.03,.7,hide,-1.2,.85,0,5).rotation.z=-.4;
    },
    haystack(g){tube(g,.05,.05,2.6,'#6b4a2a',0,1.3,0,6);tube(g,.55,1.3,1.3,'#d8b85a',0,.65,0,12);ball(g,.7,'#cfae50',0,1.45,0,10);},
    scarecrow(g){tube(g,.05,.05,1.9,'#6b4a2a',0,.95,0,6);box(g,1.3,.07,.07,'#6b4a2a',0,1.45,0);box(g,.6,.7,.3,'#b8402f',0,1.25,0);ball(g,.22,'#d8b85a',0,1.82,0,9);tube(g,0,.42,.3,'#c8a050',0,2.05,0,10);},
    well(g){tube(g,.7,.75,.8,'#a8a498',0,.4,0,14);tube(g,.55,.55,.05,'#2f5f7a',0,.82,0,14);for(const s of [-1,1])tube(g,.07,.07,1.8,'#6b4a2a',s*.7,.9,0,6);gable(g,1.6,1.1,1.8,.5,'#a8622f');box(g,.3,.3,.3,'#8a6a3a',0,1.2,0,1,'boards');},
    chickens(g){for(let i=0;i<4;i++){const x=Math.cos(i*2.4)*(.4+i*.3),z=Math.sin(i*2.4)*(.4+i*.3),body=['#f2ead8','#8a4a24','#c8742a','#2a2420'][i];ball(g,.17,body,x,.24,z,8);ball(g,.09,body,x+.16,.38,z,7);box(g,.05,.07,.02,'#d8302a',x+.17,.48,z);tube(g,0,.08,.22,body,x-.17,.33,z,5).rotation.z=1;}},
    footbridge(g){box(g,4.6,.14,1.6,'#8a6a3a',0,.42,0,2,'boards');for(const s of [-1,1]){box(g,4.6,.08,.08,'#7a5230',0,1.2,s*.75);for(let x=-2.1;x<=2.1;x+=1.4)tube(g,.06,.06,1.2,'#7a5230',x,.65,s*.75,6);}},
    barn(g){const wood='#a87a46';for(const x of [-3,0,3])for(const z of [-2,2])tube(g,.14,.16,2.6,'#6b4a2a',x,1.3,z,8);box(g,6,2.4,.15,wood,0,1.3,-2,3,'ribs');box(g,.15,2.4,4,wood,-3,1.3,0,3,'ribs');gable(g,6.4,4.4,2.6,1.5,'#8a9298');for(let i=0;i<6;i++)box(g,.8,.55,.6,'#d8b85a',-2+(i%3)*.9,.3+Math.floor(i/3)*.56,-1.3);},
    chapel(g,it){
      const white='#f6f2e6';box(g,5.6,.3,8.4,'#b8ae9c',0,.15,.4,2);box(g,4.6,3.4,6,white,0,1.9,0,1,'smooth');gable(g,6,4.6,3.6,1.8,'#a8453a',0,0,Math.PI/2);
      box(g,5,4.6,.35,white,0,2.6,3.1,1,'smooth');add(g,new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-2.5,0),new THREE.Vector2(2.5,0),new THREE.Vector2(0,1.7)])),paint(white,1,'smooth'),0,4.9,3.29);
      door(g,0,3.3,1.5,2.1);add(g,new THREE.CircleGeometry(.75,18,0,Math.PI),paint('#8a5a32'),0,2.4,3.37);add(g,new THREE.CircleGeometry(.5,20),night?lit('#ffd27a'):paint('#6a8ab8'),0,4.6,3.31);
      box(g,.16,1.3,.16,'#6b3f1f',0,7.1,3.1);box(g,.7,.16,.16,'#6b3f1f',0,7.25,3.1);for(const s of [-1,1]){tube(g,.18,.22,4.6,'#e0d8c4',s*2.4,2.6,3.3,8);for(let i=0;i<2;i++)window_(g,s*2.33,2.1,-1.6+i*2.6,dim,s*Math.PI/2);}
      for(const s of [-1,1]){box(g,1.4,.1,.45,'#6b3f1f',s*3.3,.5,4);box(g,1.4,.45,.1,'#5a3418',s*3.3,.25,4);ball(g,.45,'#3f8a3a',s*2.2,.55,4.4,8);ball(g,.2,'#d8567a',s*2.2,.95,4.45,7);}
      sign(g,it.label,0,3.55,3.5,2.8);
    },
    bridge(g,it){
      const w=it.w??5,d=it.d??19;box(g,w,.35,d,'#8a8d92',0,.55,0,4);flat(g,w-.9,d,paint('#6f7278',8),0,.74,0);
      for(const s of [-1,1]){box(g,.18,.12,d,'#d8d4ca',s*(w/2-.1),1.55,0);for(let z=-d/2+.4;z<d/2;z+=1.6)box(g,.14,.9,.14,'#d8d4ca',s*(w/2-.1),1.1,z);for(const z of [-d/4,0,d/4])box(g,.7,.9,1,'#9a9890',s*(w/2-.6),0,z);}
      for(const s of [-1,1]){const ramp=box(g,w,.25,3,'#8a8d92',0,.3,s*(d/2+1.3),2);ramp.rotation.x=s*.22;}
    },
  };
  /** A wheeled vehicle: body, windows and wheels; its front is +x. */
  function ride(it){
    const g=group(it);
    const wheel=(x,z,r=.36)=>{const t=tube(g,r,r,.24,'#1c1a1e',x,r,z,14);t.rotation.x=Math.PI/2;const h=tube(g,r*.45,r*.45,.26,'#c8c8cc',x,r,z,10);h.rotation.x=Math.PI/2;};
    const car=(L,W,h,color,roof,band='#8ac0d8')=>{
      box(g,L,h*.45,W,color,0,.45+h*.225,0,1,'smooth');box(g,L*.94,h*.35,W*.96,night?lit('#ffd27a'):paint(band),0,.45+h*.62,0);box(g,L*.98,h*.2,W,roof,0,.45+h*.9,0,1,'smooth');
      for(let i=0;i<=5;i++)box(g,.09,h*.36,W,color,-L*.47+i*L*.188,.45+h*.62,0,1,'smooth');for(const x of [-L*.32,L*.32])for(const s of [-1,1])wheel(x,s*W/2);
      for(const s of [-1,1])box(g,.06,.16,.3,lit('#fff4c0'),L/2+.01,.68,s*W*.32);
    };
    if(it.kind==='bus')car(6.6,2.1,2.3,'#f4f4f0','#2a62b0');
    else if(it.kind==='van')car(3.8,1.7,1.6,'#e8e8ec','#d8d8dc','#4a6a80');
    else if(it.kind==='firetruck'){car(4.6,1.9,2,'#c8302a','#a82820');tube(g,.08,.08,3.6,'#e8e8e8',-.3,2.7,0).rotation.z=Math.PI/2;}
    else if(it.kind==='jeepney'){car(4.4,1.8,1.8,'#c8302a','#f0d9a8');box(g,1.1,.7,1.5,'#d8d8dc',2.7,.85,0);box(g,4.4,.14,1.86,'#e8b020',0,1.05,0);for(const s of [-1,1])wheel(2.7,s*.8);}
    else if(it.kind==='bicycle'){
      for(const x of [-.55,.55])add(g,new THREE.TorusGeometry(.33,.035,8,20),paint('#1c1a1e'),x,.36,0);
      for(const [x,y,l,a] of [[-.28,.52,.62,-1.05],[0,.62,.6,1.57],[.14,.5,.6,.75],[.46,.66,.62,.32],[-.3,.62,.5,.6]]){const bar=tube(g,.024,.024,l,'#2e6fb0',x,y,0,6);bar.rotation.z=a;}
      box(g,.24,.07,.12,'#1c1a1e',-.28,.86,0);box(g,.06,.05,.5,'#333333',.38,1,0);
    }else{
      const trike=it.kind==='tricycle';
      box(g,1.1,.35,.3,'#c8302a',0,.6,trike?-.35:0);wheel(.65,trike?-.35:0,.3);wheel(-.65,trike?-.35:0,.3);tube(g,.03,.03,.7,'#333333',.55,.95,trike?-.35:0).rotation.z=-.35;box(g,.06,.06,.6,'#333333',.66,1.28,trike?-.35:0);box(g,.55,.14,.28,'#1c1a1e',-.25,.85,trike?-.35:0);
      if(trike){box(g,1.5,.6,.8,'#e8b020',-.1,.65,.4);box(g,1.5,.1,.95,'#2a62b0',-.1,1.75,.35);for(const x of [-.8,.6])for(const z of [0,.75])tube(g,.035,.035,.8,'#4a4f5a',x,1.33,z);wheel(-.2,.85,.3);}
    }
    return g;
  }
  return {civic:it=>{const g=group(it);make[it.kind]?.(g,it);},ride};
}
