/** How far the living room and then the bedroom reach to the left of the kitchen. */
import {LIVING,BEDROOM,DINING_X,KITCHEN_CHAIR_X} from './room-layout.mjs';
export {LIVING,BEDROOM};

/** The story's own house, a green wooden home with capiz windows and a porch: bedroom, living room, and dining table with the kitchen. The characters stand
 * behind the table, between it and the back counter, so the table keeps its place and nothing tall stands in front of it. */
import * as THREE from 'three';

export function storyHouse({box,tube,ball,flat,paint,lit,add,lamp,roof,rnd},g,base,w,d,h,old=false,decor=null,houseId=null){
  const front=new THREE.Group();base.add(front);
  // Where the living room and the bedroom meet, and the house's far end; `all` is its whole width.
  const x1=-w/2-LIVING,x0=x1-BEDROOM,all=w/2-x0,middle=(w/2+x0)/2;
  // An old house is the same plan in weathered wood.
  const [baseWall,DEEP,TRIM,CREAM,baseRoof,WAINSCOT]=old?['#a8865c','#6b4a30','#d8c8a4','#e2cc9e','#7d6450','#8a6844']:['#86bd92','#2f6b49','#f7f1de','#f4e2b4','#a8352c','#5f9a6c'],GREEN=decor?.wall??baseWall,ROOF=decor?.roof??baseRoof,WOOD='#8a5a32',DARK='#5a3418';
  const group=(to,x,y,z,facing=0)=>{const q=new THREE.Group();q.position.set(x,y,z);q.rotation.y=facing;to.add(q);return q;};
  /** A sliding window of capiz shells in a wooden frame, with a sill; `hood` shades it outside. */
  function capiz(to,x,y,z,ww,wh,facing=0,hood=false){
    const q=group(to,x,y,z,facing);box(q,ww+.14,wh+.14,.07,DARK,0,0,0);
    const cols=Math.round(ww/.17),rows=Math.round(wh/.17);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)box(q,ww/cols-.018,wh/rows-.018,.02,lit((i*3+j*5)%4?'#e9e4cf':'#d7e2d4'),-ww/2+(i+.5)*ww/cols,-wh/2+(j+.5)*wh/rows,.045);
    box(q,.07,wh,.08,DARK,0,0,.04);box(q,ww+.3,.09,.2,WOOD,0,-wh/2-.11,.07);
    if(hood){const top=box(q,ww+.4,.05,.45,ROOF,0,wh/2+.2,.2,2,'ribs');top.rotation.x=.4;}
  }
  /** Flowers in a box or a pot. */
  function blooms(to,x,y,z,wide,color){box(to,wide,.16,.2,'#a4522f',x,y,z);for(let i=0;i<wide*14;i++){const px=x-wide/2+rnd()*wide;ball(to,.07+rnd()*.03,i%3?'#3f8a3a':color,px,y+.13+rnd()*.1,z+rnd()*.14-.07,6);}}

  // ---- Outside: a stone footing, painted boards above a darker green skirt, white trim.
  box(g,all+.34,.16,d+.34,'#8f897c',middle,.08,0,5);
  for(let i=0;i<90;i++){const x=x0+i*all/89;ball(g,.11+rnd()*.05,['#a7a092','#8f897c','#b8b0a0'][i%3],x,.09,d/2+.2,6).scale.y=.7;}
  const shell=(wide,x,z,facing,parent=base)=>{const q=group(parent,x,0,z,facing);box(q,wide,h,.12,GREEN,0,h/2,0,2,'boards');box(q,wide+.02,.95,.16,DEEP,0,.48,0,3,'ribs');box(q,wide+.06,.09,.2,TRIM,0,.99,0);box(q,wide+.06,.1,.2,TRIM,0,h-.06,0);return q;};
  const back=shell(all,middle,-d/2,Math.PI),left=shell(d,x0,0,-Math.PI/2),right=shell(d,w/2,0,Math.PI/2);
  for(const x of [x0,x1,-w/2,w/2])for(const b of [-1,1])if(b<0||x===x0||x===w/2)box(base,.2,h,.2,TRIM,x,h/2,b*d/2);
  // The back wall faces out, so along it a place x is at middle-x.
  for(const x of [(x0+x1)/2,(x1-w/2)/2])capiz(back,middle-x,1.85,.09,1.3,.95,0,true);
  capiz(back,0,1.85,.09,1.6,1,0,true);for(const side of [left,right])capiz(side,.2,1.8,.09,1.3,.95,0,true);
  // The front wall: a capiz window with flowers under it, and a two-leaf door with a fan light.
  /** A stretch of front wall, from one place to another along the house. */
  const boards=(from,to)=>{const q=shell(to-from,(from+to)/2,d/2,0,front);return q;};
  /** A framed doorway with independently hinged leaves. */
  const doorway=(x,name,z=d/2)=>{
    const frame=group(front,0,0,0);if(houseId){frame.userData.apart=true;frame.userData.worldPeek=houseId+'/'+name+'/smart/door-peek';}
    box(frame,1.1,h-2.2,.12,GREEN,x,(h+2.2)/2,z,1,'boards');box(frame,1.16,.1,.2,TRIM,x,h-.06,z);box(frame,1.28,.12,.2,TRIM,x,2.22,z);
    for(const s of [-1,1]){
      box(frame,.1,2.2,.2,TRIM,x+s*.59,1.1,z);
      const hinge=group(frame,x+s*.55,0,z+.04);
      if(houseId){hinge.userData.apart=true;hinge.userData.worldDoor=houseId+'/door/'+name;hinge.userData.side=s;}
      else hinge.rotation.y=s*1.45;
      box(hinge,.5,2.1,.06,WOOD,-s*.25,1.07,0,1,'boards');
      for(const y of [.55,1.5])box(hinge,.32,.62,.02,DARK,-s*.25,y,.04);
      ball(hinge,.035,'#e0b84a',-s*.43,1.05,.07,8);
    }
  };
  /** A stretch of front wall with an open window in it, so that the camera can look and fly through. */
  const windowed=(from,to,x,ww,flowers,room)=>{
    const frame=group(front,0,0,0);if(houseId){frame.userData.apart=true;frame.userData.worldPeek=houseId+"/"+room+"/smart/window";}
    const z=d/2,a=x-ww/2,b=x+ww/2,low=1.25,high=2.4;boards(from,a);boards(b,to);
    box(frame,ww,low,.12,GREEN,x,low/2,z,1,'boards');box(frame,ww,.95,.16,DEEP,x,.48,z,2,'ribs');box(frame,ww,.09,.2,TRIM,x,.99,z);
    box(frame,ww,h-high,.12,GREEN,x,(h+high)/2,z,1,'boards');box(frame,ww,.1,.2,TRIM,x,h-.06,z);
    box(frame,ww+.24,.09,.26,WOOD,x,low-.02,z+.02);box(frame,ww+.24,.09,.2,DARK,x,high+.02,z);
    for(const s of [-1,1]){box(frame,.08,high-low,.2,DARK,x+s*(ww/2+.03),(low+high)/2,z);
      // Its capiz shutters, slid open to either side outside.
      const q=group(frame,x+s*(ww/2+.26),(low+high)/2,z+.1);box(q,.42,high-low,.05,DARK,0,0,0);for(let i=0;i<2;i++)for(let j=0;j<6;j++)box(q,.16,.16,.02,lit((i+j)%3?'#e9e4cf':'#d7e2d4'),-.09+i*.18,-.45+j*.18,.035);}
    blooms(front,x,1.08,z+.2,ww,flowers);
  };
  windowed(-w/2,.9,-.9,1.8,'#e05a7a','kitchen');boards(2,w/2);doorway(1.45,'kitchen');

  // The bedroom's window and the living room's door and window.
  const door=(x1-w/2)/2+.85;windowed(x0,x1,(x0+x1)/2,1.6,'#e9b02a','bedroom');windowed(x1,door-.55,(x1+door-.55)/2,1.3,'#d8432f','living');boards(door+.55,-w/2);doorway(door,'living');

  // ---- Roof: red ribbed tin, a scalloped board under the eaves, louvres in the gables and the stove's pipe.
  const overhead=roof(group(base,middle,0,0),all,d,h,ROOF,GREEN);
  for(const s of [-1,1])for(let x=x0-.3;x<=w/2+.3;x+=.22){const t=add(s>0?front:base,new THREE.ConeGeometry(.11,.18,4),paint(TRIM),x,h-.06,s*(d/2+.46));t.rotation.x=Math.PI;t.castShadow=false;if(s<0)overhead.push(t);}
  for(const s of [-1,1])for(let i=0;i<4;i++)overhead.push(box(base,.05,.07,.8-i*.17,TRIM,s<0?x0-.03:w/2+.03,h+.2+i*.17,0));
  overhead.push(tube(base,.11,.11,.9,'#6b6f76',-w/2+.7,h+1,-d/2+.7,10),tube(base,.19,.14,.14,'#4a4e55',-w/2+.7,h+1.5,-d/2+.7,10));

  // ---- The porch: a plank deck and steps, and a lean-to roof on posts with a rail.
  box(g,all,.1,1.35,WOOD,middle,.2,d/2+.76,6,'boards');box(g,1.3,.09,.34,WOOD,1.45,.11,d/2+1.6,1,'boards');box(g,1.3,.06,.34,DARK,1.45,.03,d/2+1.9);
  const porch=box(base,all+.45,.07,1.65,ROOF,middle,h-.3,d/2+.8,6,'ribs');porch.rotation.x=.2;
  for(const x of [x0+.08,x1,-w/2,.6,w/2-.08]){box(front,.12,h-.5,.12,TRIM,x,(h-.5)/2,d/2+1.4);box(front,.2,.14,.2,DEEP,x,.14,d/2+1.4);}
  for(const [a,b] of [[x0+.08,x1],[x1,(x1-w/2)/2+.25],[(x1-w/2)/2+1.45,.6]]){box(front,b-a,.08,.09,TRIM,(a+b)/2,.72,d/2+1.4);for(let x=a+.2;x<b;x+=.2)box(front,.05,.56,.05,TRIM,x,.42,d/2+1.4);}
  for(const x of [-1.9,.05]){tube(front,.008,.008,.5,'#3a3a3a',x,h-.75,d/2+1.3,4);tube(front,.14,.09,.18,'#a4522f',x,h-1.08,d/2+1.3,10);for(let i=0;i<9;i++)ball(front,.08,'#4f9a3a',x+rnd()*.3-.15,h-.98-rnd()*.22,d/2+1.3+rnd()*.2-.1,6);}
  box(front,1.4,.09,.42,WOOD,-1.3,.52,d/2+.34,1,'boards');box(front,1.4,.4,.07,WOOD,-1.3,.86,d/2+.16,1,'boards');for(const s of [-1,1])box(front,.08,.34,.38,DARK,-1.3+s*.62,.34,d/2+.34);

  // ---- The yard: flat stones to the gate, flower beds, a rain drum and the washing.
  for(let i=0;i<5;i++)tube(g,.26,.28,.05,'#b8b0a0',1.45+(i%2?.14:-.14),.035,d/2+2.35+i*.55,9);
  for(const x of [-2.1,-1.3,-.5,.3]){tube(g,.17,.12,.3,'#a4522f',x,.15,d/2+1.72,10);for(let i=0;i<7;i++)ball(g,.11,i%3?'#3f8a3a':['#e05a7a','#e9b02a','#d8432f','#f2ead8'][Math.abs(Math.round(x*3))%4],x+rnd()*.24-.12,.36+rnd()*.16,d/2+1.72+rnd()*.2-.1,7);}
  tube(g,.4,.4,1,'#2f6fa0',x0-.55,.5,d/2-.3,16);for(const y of [.25,.75])tube(g,.42,.42,.05,'#245a82',x0-.55,y,d/2-.3,16);
  for(const z of [-1.5,.9])tube(g,.04,.05,1.8,DARK,x0-1.5,.9,z,6);box(g,.015,.015,2.4,TRIM,x0-1.5,1.75,-.3);['#d8432f','#f2ead8','#2e6fb0','#e9b02a'].forEach((c,i)=>box(g,.03,.55+(i%2)*.15,.42,c,x0-1.5,1.44,-1.2+i*.6,1,'smooth'));

  // ---- Inside: warm plank floor, cream walls over green panelling.
  const back0=-d/2+.075,hide=[front];
  flat(base,w-.12,d-.08,paint('#b07a48',2,'boards'),0,.02,0);
  flat(base,LIVING-.1,d-.08,paint('#8f5c34',2,'boards'),(x1-w/2)/2,.021,0);flat(base,BEDROOM-.1,d-.08,paint('#a06a3e',2,'boards'),(x0+x1)/2,.022,0);
  const lining=(wide,x,z,facing)=>{const q=group(base,x,0,z,facing);box(q,wide,h-.02,.02,CREAM,0,h/2,0,1,'smooth');box(q,wide,.95,.04,WAINSCOT,0,.48,.01,4,'ribs');box(q,wide,.08,.07,WOOD,0,.99,.02);box(q,wide,.12,.06,DARK,0,.06,.02);return q;};
  lining(w-.14,0,back0,0);lining(BEDROOM-.14,(x0+x1)/2,back0,0);lining(LIVING-.14,(x1-w/2)/2,back0,0);const rw=lining(d-.14,w/2-.075,0,-Math.PI/2);
  // The window over the sink, open to the garden, with checked curtains.
  const wx=.35,wy=1.83,face=back0+.03;
  box(base,1.86,1.16,.04,DARK,wx,wy,face);box(base,1.7,1,.02,lit('#bfe3f5'),wx,wy,face+.025);
  for(let i=0;i<16;i++)ball(base,.14+rnd()*.1,['#4f9a3a','#3f8244','#6aae40'][i%3],wx-.68+rnd()*1.36,wy-.42+rnd()*.22,face+.03,7).scale.z=.15;
  for(const x of [-.43,0,.43])box(base,.04,1,.04,DARK,wx+x,wy,face+.06);box(base,1.7,.04,.04,DARK,wx,wy+.05,face+.06);box(base,2.02,.09,.24,WOOD,wx,wy-.62,face+.1);
  box(base,2.1,.06,.06,DARK,wx,wy+.66,face+.14);
  for(const s of [-1,1])for(let i=0;i<4;i++){const x=wx+s*(.9-i*.085);box(base,.085,1.12-i*.04,.035,i%2?'#f4ece0':'#c8392f',x,wy+.06,face+.14+(i%2)*.02,1,'smooth');}
  // The counter: cupboard doors, a tiled splash, the sink, the rice cooker and vegetables being cut.
  const cz=-d/2+.42;
  box(base,3.3,.82,.6,'#9a6a40',.1,.41,cz,2,'boards');box(base,3.4,.08,.68,'#e6dcc8',.1,.86,cz,1,'smooth');
  for(let i=0;i<5;i++){box(base,.56,.62,.03,'#b07c4c',-1.22+i*.66,.4,cz+.31,1,'boards');ball(base,.03,'#e0b84a',-1.02+i*.66,.55,cz+.34,7);}
  for(let i=0;i<26;i++)for(let j=0;j<2;j++)box(base,.12,.12,.02,(i+j)%2?'#f2ead8':'#7fb5a0',-1.5+i*.128,.97+j*.128,face+.012,1,'smooth');
  box(base,.66,.03,.4,'#aab4bd',wx,.915,cz,1,'smooth');box(base,.54,.02,.3,'#6f7a84',wx,.93,cz,1,'smooth');tube(base,.025,.025,.3,'#c8d0d8',wx,1.06,cz-.22,8);tube(base,.022,.022,.2,'#c8d0d8',wx,1.2,cz-.14,8).rotation.x=Math.PI/2;
  // A real dish and a small drying rack, shared with the wash action.
  if(houseId){
    const rack=group(base,-.25,.91,-1.7);
    box(rack,.42,.025,.32,'#aab4bd',0,0,0);
    for(const x of [-.17,-.08,.08,.17])box(rack,.018,.17,.28,'#c8d0d8',x,.08,0);
    const dish=group(base,wx,.96,cz+.08);dish.userData.apart=true;dish.userData.worldSmartDish=houseId+'/kitchen/smart/sink';
    dish.userData.home=dish.position.clone();
    tube(dish,.15,.11,.025,'#f4f0e4',0,0,0,20);
    const rim=add(dish,new THREE.TorusGeometry(.14,.008,6,20),paint('#2e6fb0'),0,.016,0);rim.rotation.x=Math.PI/2;
  }
  box(base,.5,.035,.34,'#c89a5a',-.62,.925,cz+.04,1,'boards');for(const [x,z,c,r] of [[-.72,.05,'#d8432f',.07],[-.6,-.04,'#e9822a',.06],[-.5,.07,'#5a9a3a',.08],[-.66,.12,'#7a3a7a',.07]])ball(base,r,c,x,.99,cz+z,9);
  tube(base,.19,.17,.27,'#e8e4da',1.35,1.04,cz,16);ball(base,.175,'#d8d4ca',1.35,1.17,cz,14).scale.y=.45;box(base,.09,.05,.02,'#d8432f',1.35,1.02,cz+.19);
  // The stove, with the pot on it and pans and ladles on a rail above.
  box(base,.95,.84,.62,'#5a5f68',-2.08,.42,cz,1,'smooth');box(base,.99,.06,.66,'#2f3238',-2.08,.87,cz,1,'smooth');for(const x of [-.3,0,.3])ball(base,.035,'#e8e4da',-2.08+x,.68,cz+.32,7);
  tube(base,.27,.23,.3,'#8a9098',-2.18,1.05,cz,18);tube(base,.285,.285,.04,'#a8aeb6',-2.18,1.22,cz,18);ball(base,.045,'#2b2f38',-2.18,1.27,cz,8);for(const s of [-1,1])box(base,.12,.05,.05,'#4a4f58',-2.18+s*.32,1.12,cz);
  box(base,1.05,.035,.035,'#4a4f58',-2.02,1.93,face+.06);for(const [x,c] of [[-2.42,'#4a4f58'],[-2.14,'#a8763a'],[-1.86,'#8a9098'],[-1.62,'#a8763a']]){box(base,.028,.34,.02,c,x,1.75,face+.07);const pan=tube(base,.1,.1,.04,c,x,1.53,face+.08,14);pan.rotation.x=Math.PI/2;}
  // Shelves of jars and cups, and the plate rack.
  for(const y of [2.28,2.62]){box(base,1.2,.05,.26,WOOD,-1.55,y,face+.13,1,'boards');for(const x of [-2.02,-1.08])box(base,.05,.18,.2,DARK,x,y-.1,face+.1);}
  for(let i=0;i<5;i++){const x=-2+i*.23,c=['#d8432f','#e9b02a','#5a9a3a','#e9822a','#f2ead8'][i];tube(base,.075,.075,.2,c,x,2.4,face+.13,12);tube(base,.082,.082,.035,DARK,x,2.52,face+.13,12);}
  for(let i=0;i<4;i++)tube(base,.055,.045,.12,i%2?'#f4f0e4':'#7fb5a0',-2+i*.17,2.71,face+.13,10);for(let i=0;i<5;i++)tube(base,.16,.13,.022,'#f4f0e4',-1.15,2.66+i*.028,face+.13,16);
  // The refrigerator, with notes on its door.
  box(base,.74,1.66,.6,'#e6ded0',2.22,.83,cz+.02,1,'smooth');box(base,.76,.025,.62,'#a8a094',2.22,1.12,cz+.02);for(const y of [.82,1.34])box(base,.035,.28,.05,'#8a8d92',1.95,y,cz+.34);
  for(const [x,y,c] of [[2.14,1.5,'#d8432f'],[2.36,1.38,'#2e6fb0'],[2.26,.84,'#e9b02a'],[2.4,1.56,'#3f8a4c']])box(base,.14,.11,.015,c,x,y,cz+.33,1,'smooth');
  // Right wall: family pictures, the clock and a calendar. Left wall: a window and the broom.
  for(const [x,y,fw,fh,c] of [[.95,1.95,.5,.4,'#c8a27a'],[.35,1.78,.34,.46,'#9ab8c8'],[.4,2.36,.4,.3,'#b8c89a']]){box(rw,fw+.08,fh+.08,.04,DARK,x,y,.04);box(rw,fw,fh,.02,c,x,y,.065,1,'smooth');for(const s of [-.1,.1]){ball(rw,.055,'#c8906a',x+s,y+.02,.075,8).scale.z=.25;box(rw,.11,.1,.012,'#8c3a2c',x+s,y-.09,.078);}}
  {const clock=add(rw,new THREE.CircleGeometry(.2,24),lit('#f7f1de'),-.35,2.45,.06);clock.castShadow=false;add(rw,new THREE.TorusGeometry(.21,.028,8,28),paint(DARK),-.35,2.45,.06);box(rw,.02,.13,.01,DARK,-.35,2.5,.075);box(rw,.1,.02,.01,DARK,-.31,2.45,.075);}
  box(rw,.42,.56,.02,'#f7f1de',-.95,1.75,.045,1,'smooth');box(rw,.42,.16,.025,'#c8392f',-.95,1.95,.048);for(let i=0;i<20;i++)box(rw,.035,.035,.01,'#8a8478',-1.1+(i%5)*.075,1.78-Math.floor(i/5)*.075,.06);
  /** A wall between two rooms, open toward the front, with a curtain drawn aside in the doorway. */
  const between=x=>{
    for(const [a,b] of [[-d/2,.85],[1.95,d/2]]){box(base,.12,h,b-a,CREAM,x,h/2,(a+b)/2,1,'smooth');box(base,.16,.95,b-a,WAINSCOT,x,.48,(a+b)/2,3,'ribs');box(base,.18,.08,b-a,WOOD,x,.99,(a+b)/2);}
    box(base,.12,h-2.2,1.1,CREAM,x,(h+2.2)/2,1.4,1,'smooth');for(const z of [.82,1.98])box(base,.18,2.26,.09,WOOD,x,1.13,z);box(base,.18,.09,1.25,WOOD,x,2.24,1.4);
    for(let i=0;i<3;i++)box(base,.04,1.9,.09,i%2?'#f4ece0':'#c8392f',x,1.25,.92+i*.08,1,'smooth');
  };
  between(-w/2);between(x1);
  furnish({box,tube,ball,flat,paint,lit,add,lamp,rnd,group,capiz},base,{x0,x1,x2:-w/2,d,h,houseId});
  if(decor){
    const chosen=(room,item)=>decor[room]?.includes(item);
    if(chosen('kitchen','tea-set'))for(const x of [-.35,-.05,.25])tube(base,.11,.09,.1,'#e8e4da',x,.95,.55,10);
    if(chosen('kitchen','wall-basket'))box(base,.62,.45,.1,'#b8884a',1.4,1.65,-d/2+.16,3,'ribs');
    if(chosen('kitchen','potted-herbs'))for(const x of [-.3,.05,.4]){tube(base,.1,.07,.16,'#a4522f',x,1.02,-d/2+.45,10);ball(base,.11,'#4f9a3a',x,1.18,-d/2+.45,8);}
    if(chosen('living','coat-rack')){box(base,.6,.12,.08,WOOD,x1+.5,2,-d/2+.12);for(const x of [x1+.28,x1+.5,x1+.72])box(base,.05,.35,.18,'#6a88ad',x,1.75,-d/2+.18);}
    if(chosen('living','flower-stand')){tube(base,.16,.16,.55,WOOD,x1+1.2,.28,-d/2+.45,10);tube(base,.17,.12,.2,'#a4522f',x1+1.2,.67,-d/2+.45,10);ball(base,.2,'#4f9a3a',x1+1.2,.86,-d/2+.45,8);}
    if(chosen('living','floor-lamp')){tube(base,.05,.05,1.65,WOOD,x1+.45,.82,-d/2+.45,8);tube(base,.28,.16,.32,'#f4d9a0',x1+.45,1.8,-d/2+.45,12);}
    if(chosen('bedroom','toy-box'))box(base,.65,.42,.45,'#d0a066',x0+.5,.22,-d/2+.45,2,'boards');
    if(chosen('bedroom','storage-trunk'))box(base,.8,.45,.45,'#7a5038',x0+.5,.24,d/2-.4,2,'boards');
    if(chosen('bedroom','woven-rug'))flat(base,.95,.7,paint('#c8a25e',4,'ribs'),x0+1.2,.035,d/2-.65);
  }
  // The table, set for four on a cloth, with rice and the dish in the middle.
  const tx=DINING_X,tz=.17,tw=1.88;
  box(base,tw,.09,.9,WOOD,tx,.805,tz,1,'boards');for(const a of [-1,1])for(const b of [-1,1])box(base,.1,.78,.1,DARK,tx+a*(tw/2-.1),.39,tz+b*.35);
  box(base,tw+.04,.014,.7,'#f7f1de',tx,.857,tz,1,'smooth');for(const s of [-1,1]){box(base,tw+.05,.016,.05,'#c8392f',tx,.858,tz+s*.3,1,'smooth');box(base,.012,.16,.7,'#f7f1de',tx+s*(tw/2+.025),.78,tz,1,'smooth');}
  for(let i=0;i<4;i++){const x=tx-tw*.36+i*tw*.24;const plate=new THREE.Group();base.add(plate);plate.position.set(x,.864,tz+.12);
    if(houseId){plate.userData.apart=true;plate.userData.worldAnchor=houseId+'/kitchen/dining-table/'+(i+1);plate.userData.home=plate.position.clone();}
    tube(plate,.17,.12,.03,'#f4f0e4',0,.021,0,22);const rim=add(plate,new THREE.TorusGeometry(.155,.009,6,22),paint('#2e6fb0'),0,.037,0);rim.rotation.x=Math.PI/2;box(base,.022,.008,.2,'#c8d0d8',x+.19,.868,tz+.12,1,'smooth');tube(base,.045,.038,.13,'#bfe0e8',x+.13,.93,tz-.08,10);}
  tube(base,.17,.11,.1,'#e8e0d0',tx-.25,.915,tz-.2,18);ball(base,.14,'#fbf8ef',tx-.25,.96,tz-.2,14).scale.y=.55;tube(base,.2,.13,.09,'#a4522f',tx+.3,.91,tz-.2,18);for(let i=0;i<6;i++)ball(base,.055,['#b86a2a','#d8862a','#5a9a3a'][i%3],tx+.3+Math.cos(i)*.09,.97,tz-.2+Math.sin(i)*.09,8);
  // One chair at the end, out of the way of the people.
  {const q=furnitureGroup(base,KITCHEN_CHAIR_X,1.25,Math.PI/2,houseId,'kitchen/chair',group);box(q,.45,.07,.45,'#7a4a24',0,.5,0);box(q,.07,.55,.45,'#7a4a24',-.23,1.02,0);for(const [a,b] of [[-.19,-.19],[.19,-.19],[-.19,.19],[.19,.19]])box(q,.06,a<0?.95:.5,.06,DARK,a,a<0?.47:.25,b);}
  // A woven mat, and the lamp with its shade.
  flat(base,2.2,1.3,paint('#c8a25e',4,'ribs'),.5,.028,.55);flat(base,2.02,1.12,paint('#d9b974',4,'ribs'),.5,.031,.55);
  tube(base,.008,.008,.35,'#222222',-.9,h-.2,.3,4);tube(base,.08,.22,.14,'#2f6b49',-.9,h-.38,.3,18);ball(base,.09,lit('#fff0c0'),-.9,h-.47,.3);lamp(base,-.9,h-.6,.3,7,7);

  const ceiling=flat(base,all-.1,d-.02,lit('#a8774a'),middle,h-.02,0);ceiling.rotation.x=Math.PI/2;ceiling.castShadow=false;overhead.push(ceiling);
  for(let z=-d/2+.5;z<d/2;z+=.9){const beam=box(base,all-.1,.09,.12,DARK,middle,h-.07,z);beam.castShadow=false;overhead.push(beam);}
  return {hide:[],overhead,rooms:[x0,w/2]};
}

function furnitureGroup(base,x,z,turn,houseId,key,group){
  const q=group(base,x,0,z,turn);
  if(houseId){q.userData.apart=true;q.userData.worldFurniture=houseId+'/'+key.replace('/', '/furniture/');q.userData.home=q.position.clone();}
  return q;
}
/** The living room (from x1 to x2) and the bedroom (from x0 to x1). Tall things stand at the back, out of the view. */
function furnish({box,tube,ball,flat,paint,lit,add,group,capiz},base,{x0,x1,x2,d,h,houseId}){
  const WOOD='#8a5a32',DARK='#5a3418',back=-d/2+.11;
  const lantern=(x,shade)=>{tube(base,.008,.008,.35,'#222222',x,h-.2,.1,4);tube(base,.1,.26,.17,shade,x,h-.4,.1,18);ball(base,.09,lit('#fff0c0'),x,h-.5,.1);};
  const picture=(x,y,w,ph,c)=>{
    box(base,w+.08,ph+.08,.04,DARK,x,y,back);
    const print=add(base,new THREE.PlaneGeometry(w,ph),paint(c,1,'smooth'),x,y,back+.12);
    if(houseId){print.userData.apart=true;print.userData.worldPicture=houseId;}
  };
  const plant=(x,z)=>{tube(base,.18,.13,.34,'#a4522f',x,.17,z,12);for(let i=0;i<9;i++){const a=i*.7,leaf=ball(base,.2,i%2?'#3f8a3a':'#56a044',x+Math.cos(a)*.14,.55+(i%3)*.14,z+Math.sin(a)*.14,8);leaf.scale.set(1,.3,.5);leaf.rotation.set(0,-a,.6);}};

  // ---- Living room: a wooden sofa under the window, an armchair, a low table, the television and the family's things.
  const s=(x1+x2)/2;
  flat(base,2.5,1.7,paint('#a8453a',3,'ribs'),s,.035,.25);flat(base,2.25,1.45,paint('#d9b974',3,'ribs'),s,.04,.25);
  const sofa=(x,z,wide,facing,key)=>{const q=furnitureGroup(base,x,z,facing,houseId,key,group);box(q,wide,.16,.7,WOOD,0,.36,0,1,'boards');box(q,wide-.16,.16,.58,'#3f7a6a',0,.52,.04,2,'smooth');box(q,wide,.62,.12,WOOD,0,.78,-.32,1,'boards');
    for(let i=0;i<Math.round(wide/.6);i++)box(q,.5,.4,.14,'#4f8a78',-wide/2+.34+i*.6,.8,-.22,1,'smooth');
    for(const e of [-1,1]){box(q,.1,.42,.72,DARK,e*(wide/2+.02),.55,0);for(const z2 of [-.28,.28])box(q,.08,.3,.08,DARK,e*(wide/2-.06),.15,z2);}
    box(q,.32,.3,.1,'#e9b02a',-wide/2+.3,.74,-.08).rotation.z=.15;box(q,.32,.3,.1,'#c8392f',wide/2-.3,.74,-.08).rotation.z=-.15;};
  sofa(s-.1,-d/2+.6,1.9,0,'living/sofa');sofa(x1+.55,.25,.85,Math.PI/2,'living/armchair');
  const coffee=furnitureGroup(base,s,.15,0,houseId,'living/coffee-table',group);
  box(coffee,1,.07,.55,WOOD,0,.45,0,1,'boards');for(const a of [-1,1])for(const b of [-1,1])box(coffee,.07,.42,.07,DARK,a*.43,.21,b*.2);
  tube(coffee,.08,.06,.22,'#7fb5a0',-.2,.6,0,12);for(let i=0;i<6;i++)ball(coffee,.06,['#e05a7a','#e9b02a','#f2ead8'][i%3],-.2+Math.cos(i)*.08,.78+(i%2)*.06,Math.sin(i)*.08,7);box(coffee,.3,.03,.22,'#2e6fb0',.2,.5,.03);
  // The television on its cabinet, against the kitchen wall.
  box(base,.5,.55,1.1,WOOD,x2-.34,.28,-.55,1,'boards');for(const z of [-.82,-.28])box(base,.02,.36,.46,DARK,x2-.6,.3,z);
  box(base,.1,.62,.98,'#1c1d22',x2-.3,.9,-.55,1,'smooth');box(base,.02,.52,.86,lit('#5f8fb8'),x2-.36,.91,-.55);box(base,.02,.1,.3,lit('#cfe6f4'),x2-.375,1.02,-.7);
  // Family pictures, a shelf with the santo and a candle, books, and the electric fan.
  picture(s-.95,2.1,.34,.44,'#c8a27a');picture(s+.95,2.15,.44,.34,'#9ab8c8');picture(s+.55,2.55,.3,.24,'#b8c89a');
  box(base,.6,.05,.24,WOOD,x2-.55,2.05,back+.1);tube(base,.04,.11,.34,'#2e6fb0',x2-.55,2.25,back+.1,10);ball(base,.07,'#e8b890',x2-.55,2.47,back+.1,10);add(base,new THREE.TorusGeometry(.09,.012,6,18),lit('#e8c04a'),x2-.55,2.5,back+.06);
  for(const e of [-1,1]){tube(base,.025,.025,.14,'#f7f1de',x2-.55+e*.2,2.15,back+.1,8);ball(base,.025,lit('#ffc24a'),x2-.55+e*.2,2.25,back+.1,6);}
  for(const y of [.3,.75,1.2]){box(base,.62,.05,.3,WOOD,x1+.45,y,back+.14);for(let i=0;i<7;i++)box(base,.06,.26+(i%3)*.04,.2,['#c8392f','#2e6fb0','#e9b02a','#3f8a4c','#f2ead8'][(i+Math.round(y*3))%5],x1+.22+i*.075,y+.17+(i%3)*.02,back+.14,1,'smooth');}
  for(const x of [x1+.12,x1+.78])box(base,.06,1.3,.32,DARK,x,.65,back+.14);
  tube(base,.2,.22,.06,'#d8d4ca',x2-.45,.03,1.0,14);tube(base,.025,.025,1.1,'#d8d4ca',x2-.45,.6,1.0,8);const cage=add(base,new THREE.TorusGeometry(.24,.02,6,22),paint('#8a9098'),x2-.45,1.22,1.0);cage.rotation.y=-.6;for(let i=0;i<3;i++){const blade=box(base,.2,.09,.015,'#7fc0d8',x2-.45,1.22,1.0,1,'smooth');blade.rotation.set(0,-.6,i*2.09);}
  plant(x1+.35,d/2-.45);lantern(s,'#a8352c');

  // ---- Bedroom: a bed with its head to the wall, a cabinet with a mirror, a bedside table and a child's corner.
  const b=(x0+x1)/2,bx=b-.35;
  box(base,1.7,.3,2.3,WOOD,bx,.25,-d/2+1.3,1,'boards');box(base,1.6,.18,2.18,'#f4efe2',bx,.48,-d/2+1.3,1,'smooth');
  box(base,1.66,.08,1.45,'#5f7fb8',bx,.6,-d/2+1.72,1,'smooth');for(let i=0;i<4;i++)box(base,1.68,.085,.09,i%2?'#f2ead8':'#c8392f',bx,.605,-d/2+1.35+i*.36,1,'smooth');
  for(const e of [-.4,.4]){const pillow=ball(base,.3,'#fbf8ef',bx+e,.66,-d/2+.6,14);pillow.scale.set(1.15,.42,.75);}
  box(base,1.82,1,.1,DARK,bx,.75,back+.05,1,'boards');box(base,1.82,.1,.14,WOOD,bx,1.28,back+.05);
  // The bedside table and lamp.
  box(base,.45,.55,.42,WOOD,x1-.42,.28,-d/2+.42,1,'boards');ball(base,.03,'#e0b84a',x1-.42,.36,-d/2+.65,7);tube(base,.05,.08,.22,'#7fb5a0',x1-.42,.66,-d/2+.42,10);tube(base,.1,.19,.2,'#f4d9a0',x1-.42,.87,-d/2+.42,14);
  // The cabinet and its mirror, against the living room wall.
  box(base,.58,2.05,1.15,WOOD,x1-.38,1.03,-.35,1,'boards');box(base,.02,1.7,.5,DARK,x1-.68,1.05,-.62);box(base,.02,1.6,.42,'#bfe0e8',x1-.69,1.05,-.08,1,'smooth');box(base,.015,1.5,.06,'#f4fbff',x1-.705,1.05,-.16,1,'smooth');for(const z of [-.4,-.3])ball(base,.028,'#e0b84a',x1-.71,1.05,z,7);box(base,.66,.1,1.22,DARK,x1-.38,2.1,-.35);
  // A small desk under a shelf, with a stool, papers and a toy.
  box(base,.55,.06,.95,WOOD,x0+.42,.72,.7,1,'boards');for(const a of [-1,1])for(const c of [-1,1])box(base,.05,.7,.05,DARK,x0+.42+a*.22,.35,.7+c*.42);const stool=furnitureGroup(base,x0+1.2,1.5,0,houseId,'bedroom/stool',group);tube(stool,.2,.2,.08,WOOD,0,.46,0,14);for(const a of [-1,1])for(const c of [-1,1])box(stool,.05,.44,.05,DARK,a*.11,.22,c*.11);
  box(base,.3,.015,.38,'#fbf8ef',x0+.42,.76,.55,1,'smooth');for(let i=0;i<3;i++)box(base,.22,.05,.3,['#c8392f','#2e6fb0','#3f8a4c'][i],x0+.4,.77+i*.05,1,1,'smooth');ball(base,.1,'#d8a05a',x0+.45,.86,.3,10);ball(base,.07,'#d8a05a',x0+.45,1.01,.3,10);for(const e of [-1,1])ball(base,.028,'#8a5a32',x0+.45,1.08,.3+e*.05,6);
  // Clothes on pegs, pictures, the rug and slippers.
  box(base,.04,.08,1,DARK,x0+.12,1.8,-.9);['#d8432f','#e9b02a','#3f8a4c'].forEach((c,i)=>box(base,.07,.55-i*.07,.24,c,x0+.16,1.5+i*.035,-1.25+i*.33,1,'smooth'));
  picture(b+.9,2.1,.36,.42,'#e8b8a0');picture(bx,2.3,.55,.32,'#9ab8c8');
  flat(base,1.3,.8,paint('#7a5aa8',3,'ribs'),bx+.35,.036,.6);for(const e of [-1,1])ball(base,.09,'#e05a7a',bx+.3+e*.11,.07,.55,8).scale.set(.75,.4,1.5);
  plant(x0+.35,d/2-.45);lantern(b,'#5f7fb8');
}

