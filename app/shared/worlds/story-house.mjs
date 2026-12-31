/** The story's own house, a green wooden home with capiz windows and a porch, and the kitchen inside it. The characters stand
 * behind the table, between it and the back counter, so the table keeps its place and nothing tall stands in front of it. */
import * as THREE from 'three';

export function storyHouse({box,tube,ball,flat,paint,lit,add,lamp,roof,rnd},g,base,w,d,h){
  const front=new THREE.Group();base.add(front);
  const GREEN='#86bd92',DEEP='#2f6b49',TRIM='#f7f1de',WOOD='#8a5a32',DARK='#5a3418',CREAM='#f4e2b4';
  const group=(to,x,y,z,facing=0)=>{const q=new THREE.Group();q.position.set(x,y,z);q.rotation.y=facing;to.add(q);return q;};
  /** A sliding window of capiz shells in a wooden frame, with a sill; `hood` shades it outside. */
  function capiz(to,x,y,z,ww,wh,facing=0,hood=false){
    const q=group(to,x,y,z,facing);box(q,ww+.14,wh+.14,.07,DARK,0,0,0);
    const cols=Math.round(ww/.17),rows=Math.round(wh/.17);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)box(q,ww/cols-.018,wh/rows-.018,.02,lit((i*3+j*5)%4?'#e9e4cf':'#d7e2d4'),-ww/2+(i+.5)*ww/cols,-wh/2+(j+.5)*wh/rows,.045);
    box(q,.07,wh,.08,DARK,0,0,.04);box(q,ww+.3,.09,.2,WOOD,0,-wh/2-.11,.07);
    if(hood){const top=box(q,ww+.4,.05,.45,'#a8352c',0,wh/2+.2,.2,2,'ribs');top.rotation.x=.4;}
  }
  /** Flowers in a box or a pot. */
  function blooms(to,x,y,z,wide,color){box(to,wide,.16,.2,'#a4522f',x,y,z);for(let i=0;i<wide*14;i++){const px=x-wide/2+rnd()*wide;ball(to,.07+rnd()*.03,i%3?'#3f8a3a':color,px,y+.13+rnd()*.1,z+rnd()*.14-.07,6);}}

  // ---- Outside: a stone footing, painted boards above a darker green skirt, white trim.
  box(g,w+.34,.2,d+.34,'#8f897c',0,.1,0,3);
  for(let i=0;i<40;i++){const x=-w/2+i*w/39;ball(g,.11+rnd()*.05,['#a7a092','#8f897c','#b8b0a0'][i%3],x,.09,d/2+.2,6).scale.y=.7;}
  const shell=(wide,x,z,facing,parent=base)=>{const q=group(parent,x,0,z,facing);box(q,wide,h,.12,GREEN,0,h/2,0,2,'boards');box(q,wide+.02,.95,.16,DEEP,0,.48,0,3,'ribs');box(q,wide+.06,.09,.2,TRIM,0,.99,0);box(q,wide+.06,.1,.2,TRIM,0,h-.06,0);return q;};
  const back=shell(w,0,-d/2,Math.PI),left=shell(d,-w/2,0,-Math.PI/2),right=shell(d,w/2,0,Math.PI/2);
  for(const a of [-1,1])for(const b of [-1,1])box(base,.2,h,.2,TRIM,a*w/2,h/2,b*d/2);
  capiz(back,0,1.85,.09,1.6,1,0,true);for(const side of [left,right])capiz(side,.2,1.8,.09,1.3,.95,0,true);
  // The front wall: a capiz window with flowers under it, and a two-leaf door with a fan light.
  box(front,w,h,.12,GREEN,0,h/2,d/2,2,'boards');box(front,w+.02,.95,.16,DEEP,0,.48,d/2,3,'ribs');box(front,w+.06,.09,.2,TRIM,0,.99,d/2);box(front,w+.06,.1,.2,TRIM,0,h-.06,d/2);
  capiz(front,-.95,1.8,d/2+.09,1.9,1,0,true);blooms(front,-.95,1.1,d/2+.2,1.9,'#e05a7a');
  box(front,1.3,2.3,.08,TRIM,1.45,1.15,d/2+.06);for(const s of [-1,1]){box(front,.55,1.95,.08,WOOD,1.45+s*.29,.98,d/2+.1,1,'boards');for(const y of [.55,1.4])box(front,.36,.6,.03,DARK,1.45+s*.29,y,d/2+.15);ball(front,.035,'#e0b84a',1.45+s*.07,1.05,d/2+.17,8);}
  add(front,new THREE.CircleGeometry(.56,18,0,Math.PI),lit('#e9e4cf'),1.45,1.98,d/2+.11).scale.y=.45;for(const a of [-.7,0,.7])box(front,.03,.28,.02,DARK,1.45+Math.sin(a)*.14,2.11,d/2+.125).rotation.z=-a;

  // ---- Roof: red ribbed tin, a scalloped board under the eaves, louvres in the gables and the stove's pipe.
  const overhead=roof(base,w,d,h,'#a8352c',GREEN);
  for(const s of [-1,1])for(let x=-w/2-.3;x<=w/2+.3;x+=.22){const t=add(s>0?front:base,new THREE.ConeGeometry(.11,.18,4),paint(TRIM),x,h-.06,s*(d/2+.46));t.rotation.x=Math.PI;t.castShadow=false;if(s<0)overhead.push(t);}
  for(const s of [-1,1])for(let i=0;i<4;i++)overhead.push(box(base,.05,.07,.8-i*.17,TRIM,s*(w/2+.03),h+.2+i*.17,0));
  overhead.push(tube(base,.11,.11,.9,'#6b6f76',-w/2+.7,h+1,-d/2+.7,10),tube(base,.19,.14,.14,'#4a4e55',-w/2+.7,h+1.5,-d/2+.7,10));

  // ---- The porch: a plank deck and steps, and a lean-to roof on posts with a rail.
  box(g,w,.1,1.35,WOOD,0,.2,d/2+.76,3,'boards');box(g,1.3,.09,.34,WOOD,1.45,.11,d/2+1.6,1,'boards');box(g,1.3,.06,.34,DARK,1.45,.03,d/2+1.9);
  const porch=box(front,w+.45,.07,1.65,'#a8352c',0,h-.3,d/2+.8,3,'ribs');porch.rotation.x=.2;
  for(const x of [-w/2+.08,.6,w/2-.08]){box(front,.12,h-.5,.12,TRIM,x,(h-.5)/2,d/2+1.4);box(front,.2,.14,.2,DEEP,x,.14,d/2+1.4);}
  for(const [a,b] of [[-w/2+.08,.6]]){box(front,b-a,.08,.09,TRIM,(a+b)/2,.72,d/2+1.4);for(let x=a+.2;x<b;x+=.2)box(front,.05,.56,.05,TRIM,x,.42,d/2+1.4);}
  for(const x of [-1.9,.05]){tube(front,.008,.008,.5,'#3a3a3a',x,h-.75,d/2+1.3,4);tube(front,.14,.09,.18,'#a4522f',x,h-1.08,d/2+1.3,10);for(let i=0;i<9;i++)ball(front,.08,'#4f9a3a',x+rnd()*.3-.15,h-.98-rnd()*.22,d/2+1.3+rnd()*.2-.1,6);}
  box(front,1.4,.09,.42,WOOD,-1.3,.52,d/2+.34,1,'boards');box(front,1.4,.4,.07,WOOD,-1.3,.86,d/2+.16,1,'boards');for(const s of [-1,1])box(front,.08,.34,.38,DARK,-1.3+s*.62,.34,d/2+.34);

  // ---- The yard: flat stones to the gate, flower beds, a rain drum and the washing.
  for(let i=0;i<5;i++)tube(g,.26,.28,.05,'#b8b0a0',1.45+(i%2?.14:-.14),.035,d/2+2.35+i*.55,9);
  for(const x of [-2.1,-1.3,-.5,.3]){tube(g,.17,.12,.3,'#a4522f',x,.15,d/2+1.72,10);for(let i=0;i<7;i++)ball(g,.11,i%3?'#3f8a3a':['#e05a7a','#e9b02a','#d8432f','#f2ead8'][Math.abs(Math.round(x*3))%4],x+rnd()*.24-.12,.36+rnd()*.16,d/2+1.72+rnd()*.2-.1,7);}
  tube(g,.4,.4,1,'#2f6fa0',-w/2-.55,.5,d/2-.3,16);for(const y of [.25,.75])tube(g,.42,.42,.05,'#245a82',-w/2-.55,y,d/2-.3,16);
  for(const z of [-1.5,.9])tube(g,.04,.05,1.8,DARK,-w/2-1.5,.9,z,6);box(g,.015,.015,2.4,TRIM,-w/2-1.5,1.75,-.3);['#d8432f','#f2ead8','#2e6fb0','#e9b02a'].forEach((c,i)=>box(g,.03,.55+(i%2)*.15,.42,c,-w/2-1.5,1.44,-1.2+i*.6,1,'smooth'));

  // ---- Inside: warm plank floor, cream walls over green panelling.
  const back0=-d/2+.075,hide=[front];
  flat(base,w-.12,d-.08,paint('#b07a48',2,'boards'),0,.02,0);
  const lining=(wide,x,z,facing)=>{const q=group(base,x,0,z,facing);box(q,wide,h-.02,.02,CREAM,0,h/2,0,1,'smooth');box(q,wide,.95,.04,'#5f9a6c',0,.48,.01,4,'ribs');box(q,wide,.08,.07,WOOD,0,.99,.02);box(q,wide,.12,.06,DARK,0,.06,.02);return q;};
  lining(w-.14,0,back0,0);const lw=lining(d-.14,-w/2+.075,0,Math.PI/2),rw=lining(d-.14,w/2-.075,0,-Math.PI/2);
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
  capiz(lw,-.1,1.85,.06,1.25,.95);for(const s of [-1,1])box(lw,.2,1.15,.04,'#e9b02a',-.1+s*.78,1.82,.11,2,'ribs');
  tube(base,.022,.022,1.4,'#c89a5a',-w/2+.2,.82,.9,6).rotation.z=-.12;tube(base,.04,.16,.35,'#d8b85a',-w/2+.12,.17,.9,10);
  // The table, set for four on a cloth, with rice and the dish in the middle.
  const tx=-1.44,tz=.17,tw=1.88;
  box(base,tw,.09,.9,WOOD,tx,.805,tz,1,'boards');for(const a of [-1,1])for(const b of [-1,1])box(base,.1,.78,.1,DARK,tx+a*(tw/2-.1),.39,tz+b*.35);
  box(base,tw+.04,.014,.7,'#f7f1de',tx,.857,tz,1,'smooth');for(const s of [-1,1]){box(base,tw+.05,.016,.05,'#c8392f',tx,.858,tz+s*.3,1,'smooth');box(base,.012,.16,.7,'#f7f1de',tx+s*(tw/2+.025),.78,tz,1,'smooth');}
  for(let i=0;i<4;i++){const x=tx-tw*.36+i*tw*.24;tube(base,.17,.12,.03,'#f4f0e4',x,.885,tz+.12,22);const rim=add(base,new THREE.TorusGeometry(.155,.009,6,22),paint('#2e6fb0'),x,.901,tz+.12);rim.rotation.x=Math.PI/2;box(base,.022,.008,.2,'#c8d0d8',x+.19,.868,tz+.12,1,'smooth');tube(base,.045,.038,.13,'#bfe0e8',x+.13,.93,tz-.08,10);}
  tube(base,.17,.11,.1,'#e8e0d0',tx-.25,.915,tz-.2,18);ball(base,.14,'#fbf8ef',tx-.25,.96,tz-.2,14).scale.y=.55;tube(base,.2,.13,.09,'#a4522f',tx+.3,.91,tz-.2,18);for(let i=0;i<6;i++)ball(base,.055,['#b86a2a','#d8862a','#5a9a3a'][i%3],tx+.3+Math.cos(i)*.09,.97,tz-.2+Math.sin(i)*.09,8);
  // One chair at the end, out of the way of the people.
  {const x=tx-tw/2-.35;box(base,.45,.07,.45,'#7a4a24',x,.5,tz);box(base,.07,.55,.45,'#7a4a24',x-.23,1.02,tz);for(const [a,b] of [[-.19,-.19],[.19,-.19],[-.19,.19],[.19,.19]])box(base,.06,a<0?.95:.5,.06,DARK,x+a,a<0?.47:.25,tz+b);}
  // A woven mat, and the lamp with its shade.
  flat(base,2.2,1.3,paint('#c8a25e',4,'ribs'),.5,.028,.55);flat(base,2.02,1.12,paint('#d9b974',4,'ribs'),.5,.031,.55);
  tube(base,.008,.008,.35,'#222222',0,h-.2,.3,4);tube(base,.08,.22,.14,'#2f6b49',0,h-.38,.3,18);ball(base,.09,lit('#fff0c0'),0,h-.47,.3);lamp(base,0,h-.6,.3,7,7);

  const ceiling=flat(base,w-.1,d-.02,lit('#a8774a'),0,h-.02,0);ceiling.rotation.x=Math.PI/2;ceiling.castShadow=false;overhead.push(ceiling);
  for(let z=-d/2+.5;z<d/2;z+=.9){const beam=box(base,w-.1,.09,.12,DARK,0,h-.07,z);beam.castShadow=false;overhead.push(beam);}
  return {hide,overhead};
}
