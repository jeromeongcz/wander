/** Bayan ng San Isidro, laid out after the person's own map: north is -z. The story's house stands among the homes south of the national road. */
const HALF=Math.PI/2;
import {curve,footprints} from './footprints.mjs';
import {nameSanIsidro} from './addresses.mjs';
const at=(type,list,shared)=>list.map(([x,z,more])=>({type,x,z,...shared,...more}));
const civic=(kind,x,z,more)=>({type:'civic',kind,x,z,...more});
// Pale walls under mostly red roofs, as on the map.
const walls=['#f2ead6','#e8d9b0','#cfe0ea','#f4f1e8','#cde3c6','#f0c9a8','#e9d27f','#d8d4cc','#b9cfe4','#eeb9ae'],roofs=['#b8402f','#a84a36','#c05a32','#b8402f','#6f7a86','#3d68a8','#4f8a58','#9a3f34'];

export function sanIsidro(){
  let n=0;
  const home=(x,z,turn=0)=>(n++,{type:'house',x,z,turn,...(n%4===1&&{tall:true}),w:3.4+n%3*.4,d:3+n%2*.4,wall:walls[n*7%walls.length],roof:roofs[n*3%roofs.length]});
  /** Rows of homes: `cols` across and `rows` deep from a corner, facing `turn`. */
  const block=(x,z,cols,rows,turn=0,gap=6,deep=7)=>Array.from({length:cols*rows},(_,i)=>home(x+(i%cols)*gap,z+Math.floor(i/cols)*deep,turn));
  const trees=(x,z,cols,rows,gx,gz,type='tree')=>Array.from({length:cols*rows},(_,i)=>({type,x:x+(i%cols)*gx+(i*37%11-5)*gx*.06,z:z+Math.floor(i/cols)*gz+(i*53%13-6)*gz*.05}));
  /** Palms and shade trees scattered between the homes, kept off anything that takes up ground. */
  const green=(x1,z1,x2,z2,count,taken)=>{let seed=x1*31+z1*17+count*7;const r=()=>(seed=((seed*16807)%2147483647+2147483647)%2147483647)/2147483647,out=[];
    for(let i=0;i<count*6&&out.length<count;i++){const x=x1+r()*(x2-x1),z=z1+r()*(z2-z1);if(taken.some(t=>Math.abs(x-t.x)<t.w&&Math.abs(z-t.z)<t.d))continue;out.push({type:out.length%3?'tree':'palm',x,z});taken.push({x,z,w:2,d:2});}
    return out;};
  const town={name:'Bayan ng San Isidro',time:'day',items:[
    // The river, the creek that joins it and the two bridges.
    {type:'water',x:0,z:-86,w:13,points:[[-115,-80],[-84,-90],[-52,-87],[-26,-90],[10,-86],[33,-88],[54,-86],[78,-92],[115,-82]]},
    {type:'water',x:-26,z:-104,w:2.4,points:[[-24,-91],[-27,-100],[-23,-108],[-29,-116],[-26,-128]]},
    civic('bridge',10,-86,{d:19,w:5}),civic('bridge',54,-86,{d:19,w:3.4}),
    // Roads: the national road, the town's streets, the lane of the story's house and the dirt roads to the province.
    ...at('road',[[0,-22,{w:180,d:6}],[0,-5,{w:3.2,d:28}],[-4,6.8,{w:12,d:2.4}],[-27,-49,{w:3.6,d:48}],[44,-49,{w:3.6,d:48}],[10,-75,{w:5,d:5}],[10,-52,{w:4,d:2}],[0,-73,{w:150,d:3}],
      [0,9,{w:160,d:3}],[0,24,{w:160,d:3}],[-30,6,{w:3,d:52}],[30,6,{w:3,d:52}],[62,-6,{w:3,d:30}],[-62,-44,{w:3,d:40}]]),
    // Dirt roads winding out to the farms, the lookout and the barangay.
    ...[[[10,-95],[11,-104],[18,-111],[14,-121],[22,-128],[36,-126],[44,-136],[48,-145]],[[54,-95],[57,-104],[53,-112],[56,-124]],[[9,-96],[-6,-92.5],[-22,-97],[-38,-103],[-50,-106],[-55,-116],[-50,-126],[-58,-136]]].map(points=>({type:'road',x:points[0][0],z:points[0][1],w:3,dirt:true,points})),
    // Where people cross the national road.
    ...[-27,-4,30,44].map(x=>civic('crossing',x,-22)),
    // The plaza and what stands around it.
    {type:'plaza',x:8,z:-41,w:24,d:28,bare:true},civic('gazebo',8,-41),civic('goal',-45.5,-42),civic('goal',-32.5,-42,{turn:Math.PI}),civic('flag',12.6,-52),
    civic('church',8,-64,{label:'SAN ISIDRO PARISH'}),civic('market',-15,-62,{label:'PUBLIC MARKET'}),civic('hall',-14,-40,{label:'BARANGAY HALL',w:11,d:8}),
    civic('hall',30,-42,{label:'MUNICIPAL HALL',w:14,d:10}),civic('cemetery',31,-64,{w:19,d:13}),
    civic('clinic',53,-42,{label:'HEALTH CENTER'}),civic('police',51,-30,{label:'POLICE'}),civic('fire',63,-31,{label:'FIRE STATION'}),
    {type:'store',x:-8,z:-29},{type:'store',x:24,z:-29},{type:'store',x:-9,z:-31,turn:HALF},
    // The school, its field and playground.
    civic('school',-50,-50,{label:'SAN ISIDRO NATIONAL HIGH SCHOOL'}),{type:'field',x:-39,z:-42,w:15,d:17,grass:true},civic('playground',-41,-29),
    // Getting around: terminal, bus stop, waiting shed and gas station.
    civic('terminal',20,-13,{label:'TRANSPORT TERMINAL'}),civic('busstop',7,-17,{label:'BUS STOP'}),civic('shed',-13,-15,{label:'TRICYCLE / JEEPNEY'}),civic('gas',52,-12,{label:'GAS STATION'}),
    // The story's own house, with its kitchen.
    {type:'house',x:-5,z:2.6,w:5.4,d:4.4,wall:'#4f8a63',roof:'#7a62a8',inside:'kitchen',story:true},
    // Homes: south of the road, at both sides of town and along the river.
    ...block(-24,16,4,1),...block(4,16,5,1),...block(-24,31,4,2),...block(4,31,5,2),...block(-72,-12,7,2,0,6,9),...block(-72,15,7,1),...block(-72,31,7,2),
    ...block(36,2,5,1),...block(36,16,7,1),...block(36,31,7,2),home(-23,-3),home(5,2),home(11,1),
    ...block(-58,-68,5,1),...block(-23,-78,4,1,0,7),...block(21,-78,3,1,0,7),...block(50,-66,4,3,-HALF,7,6),...block(-72,-62,2,4,HALF,6,8),
    // Across the river: the remote barangay. Each house faces its lane and has its own yard.
    ...[[-61,-98.5,Math.PI],[-73,-99,Math.PI],[-45,-97,Math.PI],[-62,-110,0],[-74,-113,0],[-46,-113,-HALF],[-64,-121,HALF],[-42,-122,-HALF],[-62,-132,HALF],[-41,-133,-HALF],[-71,-141,.4],[-47,-142,-.4],[-84,-104,.5],[-85,-124,0],[-74,-129,.2],[-33,-126,-HALF]]
      .flatMap(([x,z,turn],i)=>[civic('hut',x,z,{turn}),{type:i%2?'banana':'palm',x:x+(i%3?4:-4),z:z-1.5},...(i%3===0?[civic('chickens',x-3,z+(turn===Math.PI?-4:4))]:[]),...(i%4===1?[{type:'fence',x:x-4.2,z,turn:HALF,w:5}]:[]),...(i%5===2?[civic('well',x+4.5,z+(turn===Math.PI?-2:2))]:[])]),
    ...[[[-50,-106],[-62,-103],[-74,-106],[-84,-112],[-86,-119]],[[-55,-116],[-68,-126],[-72,-136]]].map(points=>({type:'road',x:points[0][0],z:points[0][1],w:2,dirt:true,points})),
    civic('chapel',-34,-110,{label:'CHAPEL'}),civic('footbridge',-24.5,-108,{turn:HALF}),civic('footbridge',-28.6,-120,{turn:HALF}),
    civic('hut',20,-99),civic('hut',1,-132,{turn:.3}),civic('barn',-2,-111),civic('barn',38,-135,{turn:-.5}),civic('lookout',48,-148),
    // Farm life: carabaos, haystacks, scarecrows and people at work in the paddies.
    ...[[-9,-99,.6],[-3,-104,2.4],[-14,-103,-1],[-79,-101,1.2],[34,-105,-2]].map(([x,z,turn])=>civic('carabao',x,z,{turn})),
    ...[[7,-114],[-54,-103],[-70,-120],[34,-116]].map(([x,z])=>civic('haystack',x,z)),
    ...[[4,-139],[14,-139],[27,-108]].map(([x,z])=>civic('scarecrow',x,z)),
    ...[[41,-98],[47,-103],[63,-99],[69,-104],[84,-100],[45,-116],[62,-121],[68,-115],[86,-117],[58,-137],[80,-134]].map(([x,z],i)=>civic('farmer',x,z,{turn:i*1.7})),
    ...[[-57,-108],[-52,-118],[-66,-104],[-36,-101],[-1,-125]].map(([x,z],i)=>civic('folk',x,z,{turn:i})),
    {type:'field',x:-7,z:-101,w:22,d:16,grass:true},
    ...at('field',[[-2,-122,{w:14,d:12,veg:true}],[27,-112,{w:14,d:16,corn:true}],[9,-139,{w:20,d:10,veg:true}]],{crop:true}),
    ...at('field',[[44,-101,{w:14,d:14}],[65,-101,{w:16,d:14}],[83,-101,{w:16,d:14}],[44,-118,{w:14,d:16}],[65,-118,{w:16,d:16}],[83,-118,{w:16,d:16}],[70,-136,{w:40,d:14}]],{paddy:true}),
    // More homes at the edges, so the town reads as full as the map.
    ...block(-83,-70,3,4,HALF,6,8),...block(68,-66,4,3,-HALF,7,7),...block(68,-42,4,2,0,6,8),...block(-72,40,7,1),...block(-24,40,9,1),...block(36,40,7,1),...block(68,-12,3,3,0,6,9),...block(-88,-12,2,6,HALF,6,9),
    // People about the plaza, the market, the terminal and the school.
    ...[[2,-30],[14,-33],[5,-52],[-17,-54],[-11,-55],[24,-12],[12,-17],[-44,-36],[30,-34],[-2,-21],[46,-12]].map(([x,z],i)=>civic('folk',x,z,{turn:i})),
    ...[['BARANGAY HALL',-18,-39],['TOWN PLAZA',8,-36],['CHURCH',8,-72],['PUBLIC MARKET',-17,-64],['MUNICIPAL HALL',33,-44],['CEMETERY',31,-64],['HEALTH CENTER',53,-42],['SCHOOL',-50,-50],['TERMINAL',20,-13],['GAS STATION',52,-12],['SAN ISIDRO RIVER',-44,-87],['REMOTE BARANGAY',-55,-114],['OPEN GRASSY FIELD',-7,-101],['FARMLANDS',9,-128],['RICE FIELDS',70,-110],['VIEWPOINT',48,-148],['RESIDENTIAL AREA',-55,22]].map(([label,x,z])=>({type:'tag',x,z,label})),
    // Trees: the plaza, the riverbanks, between the homes and the wooded edges.
    ...[[-1,-33],[17,-33],[-1,-45],[17,-45],[-1,-52],[17,-52]].map(([x,z])=>({type:'tree',x,z})),
    ...trees(-90,-77.5,14,1,13,1,'palm'),...trees(-86,-95,13,1,13.5,1,'palm'),...trees(-92,-152,24,2,8,6),...trees(-98,-140,2,8,5,7),...trees(78,-90,3,14,7,9),...trees(-92,-72,3,14,6,8),
    ...trees(-24,23,9,1,6.4,1,'palm'),...trees(33,9.5,8,1,6.2,1,'palm'),...trees(-70,9,7,1,6,1,'palm'),...trees(-21,-114,3,3,3,4,'banana'),...trees(-22,-137,4,2,5,5),
    ...at('lamp',[[-18,-18],[-4,-18],[16,-18],[30,-18],[42,-18],[-4,-30],[20,-30],[-4,-52],[20,-52],[2.1,4],[-2.1,-10]]),
    ...at('pole',[[-60,-26],[-42,-26],[-24,-26],[-6,-26],[12,-26],[30,-26],[48,-26],[66,-26]]),
    {type:'bunting',x:8,z:-29,w:9},{type:'fence',x:-5.5,z:8.4,w:5},{type:'fence',x:5.5,z:8.4,w:5},
    // Vehicles on the road, at the terminal and at the shed.
    ...[['jeepney',-70,-23.5,Math.PI],['tricycle',-58,-20.6,0],['jeepney',20,-23.5,Math.PI],['van',62,-20.6,0],['motorcycle',-44,-20.8,0],['tricycle',70,-23.5,Math.PI],['tricycle',-27,-56,HALF],['jeepney',-27,-34,HALF],['tricycle',44,-36,HALF],['motorcycle',44,-68,HALF],['tricycle',-18,9,0],['jeepney',52,9,0],['van',-30,30,HALF],['tricycle',-46,-20.5,0],['bus',34,-20.5,0],['tricycle',-30,-23.5,Math.PI],['tricycle',-2,-20.6,0],['tricycle',41,-23.5,Math.PI],['motorcycle',14,-23.5,Math.PI],['bus',15,-12,HALF],['bus',19.5,-12,HALF],['van',24,-12,HALF],['jeepney',28,-12,HALF],
      ['tricycle',-15.5,-14,HALF],['tricycle',-13,-14,HALF],['tricycle',-10.5,-14,HALF],['van',56,-12,HALF],['firetruck',63,-25.5,HALF],['bus',10,-85,HALF],['motorcycle',-28,-40,HALF],['jeepney',44,-55,HALF]].map(([kind,x,z,turn])=>({type:'ride',kind,x,z,turn})),
  ]};
  const taken=town.items.flatMap(i=>{
    if(i.points)return curve(i.points,i.w).map(([x,z])=>({x,z,w:i.w/2+1.2,d:i.w/2+1.2}));
    const [w,d]=i.type==='civic'?footprints[i.kind]:i.type==='house'?[i.w+1,i.d+2]:['road','water','plaza','field'].includes(i.type)?[i.w,i.d]:i.type==='tag'?[0,0]:[2,2];
    const room=i.type==='civic'?4:1.2;return [{x:i.x,z:i.z,w:w/2+room,d:d/2+room}];
  });
  taken.push({x:-5,z:8,w:9,d:9},{x:-11,z:2.6,w:6,d:4},{x:-10.5,z:-13.5,w:15,d:10});
  // The old wooden house some stories visit.
  town.items.push({type:'house',x:-7,z:-14,w:5.4,d:4.4,wall:'#a8865c',roof:'#7d6450',inside:'kitchen',story:true,old:true});
  town.items.push(...green(-84,-79,84,48,320,taken),...green(-84,-152,40,-96,190,taken));
  const rivers=town.items.filter(i=>i.type==='water').map(i=>({w:i.w,line:curve(i.points,1)}));
  town.items=town.items.filter(i=>!['tree','palm','banana'].includes(i.type)||!rivers.some(r=>r.line.some(([x,z])=>Math.hypot(x-i.x,z-i.z)<r.w/2+.8)));
  const roads=town.items.filter(i=>i.type==='road'&&!i.points&&!i.dirt),homes=town.items.filter(i=>i.type==='house'&&!i.story);
  for(const h of homes){
    let best=null;
    for(const [turn,dx,dz] of [[0,0,1],[Math.PI,0,-1],[HALF,1,0],[-HALF,-1,0]]){
      for(let far=h.d/2+.5;far<13;far+=.5){
        const x=h.x+dx*far,z=h.z+dz*far;
        if(homes.some(o=>o!==h&&Math.abs(o.x-x)<2.4&&Math.abs(o.z-z)<2.4))break;
        if(roads.some(r=>Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2)){if(!best||far<best.far)best={far,turn};break;}
      }
    }
    if(best){h.turn=best.turn;h.walk=Math.round((best.far-h.d/2)*10)/10;}
  }
  // Traffic: what stands on a street is driving along it, with bicycles and more besides.
  town.items.push(...[['bicycle',-52,-20.8],['bicycle',2,-23.2],['motorcycle',-66,-23.5],['bicycle',44.8,-40],['bicycle',-20,9.8],['motorcycle',30,24.8],['tricycle',-40,24.8],['jeepney',-29,4],['bicycle',-7,-14]].map(([kind,x,z])=>({type:'ride',kind,x,z,turn:0})));
  for(const v of town.items)if(v.type==='ride'&&roads.some(r=>Math.max(r.w,r.d)>25&&Math.abs(v.x-r.x)<r.w/2&&Math.abs(v.z-r.z)<r.d/2))v.go=true;
  return nameSanIsidro(town);
}
