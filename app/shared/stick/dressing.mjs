/** Makes a designed place look lived in: wall and floor patterns, small things on free wall space, a lamp and shadows.
 * Drawing only, added when the picture is made, so saved designs and their approvals are untouched. */
const indoor=['room','school'];
export const boxOf=({type,points:p})=>{
  if(type==='ellipse')return [p[0]-Math.abs(p[2]),p[1]-Math.abs(p[3]),p[0]+Math.abs(p[2]),p[1]+Math.abs(p[3])];
  const xs=p.filter((_,i)=>i%2===0),ys=p.filter((_,i)=>i%2===1);
  return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
};
export const shade=(color,by)=>'#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(color.slice(i,i+2),16)*by)).toString(16).padStart(2,'0')).join('');
const rect=(color,x1,y1,x2,y2)=>({type:'rect',color,points:[x1,y1,x2,y2],width:0,glow:false});
const oval=(color,x,y,rx,ry,glow=false)=>({type:'ellipse',color,points:[x,y,rx,ry],width:0,glow});
const line=(color,width,...points)=>({type:'line',color,points,width,glow:false});

// Each thing is [half width, height, shapes around its bottom centre].
const things=[
  [.45,1.05,(x,y)=>[rect('#fffdf5',x-.45,y,x+.45,y+1.05),rect('#c8453c',x-.45,y+.78,x+.45,y+1.05),
    ...[.18,.4,.62].map(h=>line('#8a8178',.035,x-.3,y+h,x+.3,y+h))]],
  [.5,1,(x,y)=>[rect('#8a5a34',x-.5,y,x+.5,y+1),rect('#f7e6c4',x-.39,y+.11,x+.39,y+.89),oval('#d98f86',x,y+.3,.25,.16),oval('#5a3b2a',x,y+.62,.19,.19)]],
  [.85,.7,(x,y)=>[rect('#8a5a34',x-.85,y,x+.85,y+.12),...['#c8453c','#3f7f6a','#d9a441'].map((c,i)=>rect(c,x-.62+i*.45,y+.12,x-.3+i*.45,y+.58-i%2*.12))]],
  [.4,.62,(x,y)=>[rect('#8a5a34',x-.4,y,x+.4,y+.62),rect('#cfe3da',x-.3,y+.09,x+.3,y+.53),oval('#5a8f6a',x,y+.2,.2,.1)]]
];
const slots=[3.4,-3.2,1.6,-1.4,5.2,-5,0,7,-6.8];

const open=/street|road|\bstops?\b|terminal|\bgate|yard|garden|\bpark|beach|field|farm|exterior|outside|bridge|alley|sidewalk|plaza|waiting ?shed|porch|veranda|\bpatio\b|front door|doorstep|(?:pintuan|pasukan) ng bahay|beranda|balkonahe|river|mountain|forest|kalsada|kalye|\bdaan\b|eskinita|harap ng|labas ng|bakuran|likod-?bahay|palayan|bukid|plasa|dagat|\bilog\b|gubat|\bparke\b/i,work=/\bmall\b|check-?out|counter|shop|store|office|clinic|hospital|school|class|bank|restaurant|canteen|lobby|\bgym\b|salon|pharmacy|market|bakery|workshop|opisina|tanggapan|ospital|klinika|restawran|restoran|kari?nderya|kantina|tindahan|palengke|panaderya|botika|paaralan|eskwela|silid-aralan|aklatan|munisipyo|presinto|talyer|karpint/i,home=/home|house|kitchen|dining|living|room|hall|stair|bahay|\bsala\b|kusina|hapag|k[uw]w?arto|\bsilid\b/i;
export const isOutdoors=name=>open.test(name??'');
/** A hospital, an office, a shop: nobody's home, whatever its rooms are called. */
export const isPublic=name=>work.test(name??'')&&!/\b(house|home|bahay|bungalow|apartment|apartelle|kubo|barong)/i.test(name??'');
/** A room by its name is never in the open air, whatever a plan says. */
export const isRoom=name=>!isOutdoors(name)&&/\bsala\b|living ?room|kitchen|kusina|bed ?room|\bk[uw]w?arto|dining ?room|bath ?room|banyo|class ?room|silid-aralan|hospital room/i.test(name??'');
/** What a painted place is, from its name: `lit` for a shop or workplace in opening hours, `work` for one closed for the night, `home`, or null outdoors. */
export function placeKind(stage,models=[]){
  const name=models.find(m=>m.id===stage.place)?.name??'',{environment}=stage;
  if(!['room','stage'].includes(environment)||open.test(name))return environment==='room'?'home':null;
  return work.test(name)?/closed|after hours|empty|dark|sarado/i.test(name)?'work':'lit':environment==='room'||home.test(name)?'home':null;
}
/** The wall and the floor of a designed place: the last wide shape that goes from the floor to the top, never a ceiling or a beam, and the ground below. */
export function shellOf(shapes){
  const wide=shapes.filter(s=>s.type==='rect'&&Math.abs(s.points[2]-s.points[0])>=20).map(shape=>({shape,b:boxOf(shape)}));
  return {wall:(wide.findLast(({b})=>b[3]>8&&b[1]<2)??wide.findLast(({b})=>b[3]>8))?.shape,floor:wide.findLast(({b})=>b[3]<=.3)?.shape};
}
/** `rich` paints the room instead: tiles on the floor and brush marks on the wall. */
export function dressPlace(shapes,environment,rich=false,finish=null){
  const wide=s=>s.type==='rect'&&Math.abs(s.points[2]-s.points[0])>=20;
  const last=shapes.findLastIndex(wide);
  if(last<0)return shapes;
  const back=shapes.slice(0,last+1),front=shapes.slice(last+1);
  // Several wide layers may make the wall; painted marks take the colour of the one in front.
  const walls=back.filter(wide).filter(s=>boxOf(s)[3]>4),wall=rich?walls.findLast(s=>boxOf(s)[1]<2)??walls.at(-1):walls[0],floor=back.filter(wide).find(s=>boxOf(s)[3]<=.3);
  const added=[],taken=front.map(boxOf);
  if(indoor.includes(environment)&&wall){
    const weave=shade(wall.color,.93);
    if(finish);
    else if(rich)for(let i=0;i<40;i++){const x=-12+(i*4.37)%24,y=1.6+(i*1.73)%6.2;added.push(line(i%3?shade(wall.color,1.06):weave,.12,x,y,x+.7+i%4*.35,y));}
    else{
      for(let x=-10;x<=10;x+=.8)added.push(line(weave,.05,x,0,x,8));
      for(let y=.8;y<8;y+=.8)added.push(line(weave,.05,-10,y,10,y));
    }
    if(finish);
    else if(floor&&rich){
      const high=boxOf(floor)[3],rows=[high,high-.5,high-1.3,high-2.6,high-4.6],at=(k,y)=>k*(1+(high-y)*.3);
      for(let j=0;j<4;j++)for(let i=-12;i<12;i++)if((i+j)&1)added.push({type:'polygon',plain:true,color:shade(floor.color,.72),points:[at(i,rows[j]),rows[j],at(i+1,rows[j]),rows[j],at(i+1,rows[j+1]),rows[j+1],at(i,rows[j+1]),rows[j+1]],width:0,glow:false});
    }else if(floor){
      const seam=shade(floor.color,.86);
      for(const y of [-.45,-1.1,-2])added.push(line(seam,.06,-12,y,12,y));
      for(let x=-12;x<=12;x+=1.5)added.push(line(seam,.05,x,0,x*1.35,-3));
    }
    const free=box=>!taken.some(o=>box[0]<o[2]+.15&&box[2]>o[0]-.15&&box[1]<o[3]+.15&&box[3]>o[1]-.15);
    // The lamp hangs from the first clear spot near the top, then each thing takes the next clear stretch of wall.
    const lamp=[.9,-2.2,2.6,-.4,4.4,-4].find(x=>free([x-.5,4.1,x+.5,5]));
    if(lamp!==undefined){
      added.push(line('#1a1723',.06,lamp,9,lamp,4.75),{type:'polygon',color:'#3f6f66',points:[lamp-.5,4.3,lamp+.5,4.3,lamp+.22,4.8,lamp-.22,4.8],width:0,glow:false},
        oval('#ffe29a',lamp,4.22,.42,.3,true));
      taken.push([lamp-.5,3.9,lamp+.5,5]);
    }
    for(const [half,height,draw] of things){
      for(const y of [2.6,1.9,3.2]){
        const x=slots.find(x=>free([x-half,y,x+half,y+height]));
        if(x===undefined)continue;
        added.push(...draw(x,y));taken.push([x-half,y,x+half,y+height]);break;
      }
    }
  }
  if(finish)return finish([...back,...added,...front],{wall,floor,indoors:indoor.includes(environment)});
  if(floor){
    const dark=shade(floor.color,.72);
    for(const [x1,y1,x2] of front.map(boxOf))if(y1>=-.1&&y1<=.15&&x2-x1<14)added.push(line(dark,.16,x1,-.04,x2,-.04));
  }
  return [...back,...added,...front];
}
