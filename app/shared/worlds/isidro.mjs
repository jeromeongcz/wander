/** Bayan ng San Isidro, laid out after the person's own map: north is -z. The story's house stands among the homes south of the national road. */
const HALF=Math.PI/2;
import {footprints} from './footprints.mjs';
const at=(type,list,shared)=>list.map(([x,z,more])=>({type,x,z,...shared,...more}));
const civic=(kind,x,z,more)=>({type:'civic',kind,x,z,...more});
const walls=['#d9913a','#4a7fc0','#c8a86a','#b5654a','#8a78b8','#5f9a9a','#e3d3a8','#7fa86a','#d98f8f','#e8e2d0'],roofs=['#a8453a','#3d5a9e','#4a7a52','#8f4638','#6a7480','#a8622f'];

export function sanIsidro(){
  let n=0;
  const home=(x,z,turn=0)=>(n++,{type:'house',x,z,turn,w:3.4+n%3*.4,d:3+n%2*.4,wall:walls[n*7%walls.length],roof:roofs[n*5%roofs.length]});
  /** Rows of homes: `cols` across and `rows` deep from a corner, facing `turn`. */
  const block=(x,z,cols,rows,turn=0,gap=6,deep=7)=>Array.from({length:cols*rows},(_,i)=>home(x+(i%cols)*gap,z+Math.floor(i/cols)*deep,turn));
  const trees=(x,z,cols,rows,gx,gz,type='tree')=>Array.from({length:cols*rows},(_,i)=>({type,x:x+(i%cols)*gx+(i*37%11-5)*gx*.06,z:z+Math.floor(i/cols)*gz+(i*53%13-6)*gz*.05}));
  /** Palms and shade trees scattered between the homes, kept off anything that takes up ground. */
  const green=(x1,z1,x2,z2,count,taken)=>{let seed=x1*31+z1*17+count*7;const r=()=>(seed=((seed*16807)%2147483647+2147483647)%2147483647)/2147483647,out=[];
    for(let i=0;i<count*6&&out.length<count;i++){const x=x1+r()*(x2-x1),z=z1+r()*(z2-z1);if(taken.some(t=>Math.abs(x-t.x)<t.w&&Math.abs(z-t.z)<t.d))continue;out.push({type:out.length%3?'tree':'palm',x,z});taken.push({x,z,w:2,d:2});}
    return out;};
  const town={name:'Bayan ng San Isidro',time:'afternoon',items:[
    // The river, the creek that joins it and the two bridges.
    {type:'water',x:0,z:-86,w:200,d:13},{type:'water',x:-26,z:-103,w:2,d:22},
    civic('bridge',10,-86,{d:19,w:5}),civic('bridge',54,-86,{d:19,w:3.4}),
    // Roads: the national road, the town's streets, the lane of the story's house and the dirt roads to the province.
    ...at('road',[[0,-22,{w:180,d:6}],[0,-5,{w:3.2,d:28}],[-4,6.8,{w:12,d:2.4}],[-27,-49,{w:3.6,d:48}],[44,-49,{w:3.6,d:48}],[10,-75,{w:5,d:5}],[10,-52,{w:4,d:2}],[0,-73,{w:150,d:3}],
      [0,9,{w:160,d:3}],[0,24,{w:160,d:3}],[-30,6,{w:3,d:52}],[30,6,{w:3,d:52}],[62,-6,{w:3,d:30}],[-62,-44,{w:3,d:40}]]),
    ...at('road',[[10,-103,{w:4,d:18}],[16,-118,{w:3,d:16}],[30,-126,{w:30,d:2.4}],[54,-100,{w:3,d:12}],[-40,-104,{w:28,d:2}],[-52,-116,{w:2,d:24}]],{dirt:true}),
    // The plaza and what stands around it.
    {type:'plaza',x:8,z:-41,w:24,d:28,bare:true},civic('gazebo',8,-41),civic('flag',8,-49),
    civic('church',8,-64,{label:'SAN ISIDRO PARISH'}),civic('market',-15,-62,{label:'PUBLIC MARKET'}),civic('hall',-14,-40,{label:'BARANGAY HALL',w:11,d:8}),
    civic('hall',30,-42,{label:'MUNICIPAL HALL',w:14,d:10}),civic('cemetery',31,-64,{w:19,d:13}),
    civic('clinic',53,-42,{label:'HEALTH CENTER'}),civic('police',51,-30,{label:'POLICE'}),civic('fire',63,-31,{label:'FIRE STATION'}),
    {type:'store',x:-8,z:-29},{type:'store',x:24,z:-29},{type:'store',x:-9,z:-31,turn:HALF},
    // The school, its field and playground.
    civic('school',-50,-50,{label:'SAN ISIDRO NATIONAL HIGH SCHOOL'}),{type:'field',x:-39,z:-42,w:15,d:17,grass:true},civic('playground',-41,-29),
    // Getting around: terminal, bus stop, waiting shed and gas station.
    civic('terminal',20,-13,{label:'TRANSPORT TERMINAL'}),civic('busstop',7,-17,{label:'BUS STOP'}),civic('shed',-13,-15,{label:'TRICYCLE / JEEPNEY'}),civic('gas',52,-12,{label:'GAS STATION'}),
    // The story's own house, with its kitchen.
    {type:'house',x:-5,z:2.6,w:5.4,d:4.4,wall:'#4f8a63',roof:'#7a62a8',inside:'kitchen',front:'Harap ng berdeng bahay',room:'Berdeng bahay: Kusina'},
    // Homes: south of the road, at both sides of town and along the river.
    ...block(-24,16,4,1),...block(4,16,5,1),...block(-24,31,4,2),...block(4,31,5,2),...block(-72,-12,7,2,0,6,9),...block(-72,15,7,1),...block(-72,31,7,2),
    ...block(36,2,5,1),...block(36,16,7,1),...block(36,31,7,2),...block(-23,-3,3,1,0,6),home(5,2),home(11,1),
    ...block(-58,-68,5,1),...block(-23,-78,4,1,0,7),...block(21,-78,3,1,0,7),...block(50,-66,4,3,-HALF,7,6),...block(-72,-62,2,4,HALF,6,8),
    // Across the river: the remote barangay, the chapel, the farms, the rice fields and the lookout.
    ...[[-66,-98],[-56,-100],[-45,-97],[-70,-110],[-60,-112],[-46,-112],[-38,-118],[-66,-124],[-56,-128],[-44,-130],[-72,-138],[-30,-128]].map(([x,z],i)=>civic('hut',x,z,{turn:(i%3-1)*.4})),
    civic('chapel',-33,-97,{label:'CHAPEL'}),civic('hut',20,-99),civic('hut',1,-132,{turn:.3}),civic('lookout',48,-148),
    {type:'field',x:-7,z:-101,w:22,d:16,grass:true},
    ...at('field',[[-2,-122,{w:14,d:12}],[27,-112,{w:14,d:16}],[9,-139,{w:20,d:10}]],{crop:true}),
    ...at('field',[[44,-101,{w:14,d:14}],[65,-101,{w:16,d:14}],[83,-101,{w:16,d:14}],[44,-118,{w:14,d:16}],[65,-118,{w:16,d:16}],[83,-118,{w:16,d:16}],[70,-136,{w:40,d:14}]],{paddy:true}),
    // Trees: the plaza, the riverbanks, between the homes and the wooded edges.
    ...[[-1,-33],[17,-33],[-1,-45],[17,-45],[-1,-52],[17,-52]].map(([x,z])=>({type:'tree',x,z})),
    ...trees(-90,-77.5,14,1,13,1,'palm'),...trees(-86,-95,13,1,13.5,1,'palm'),...trees(-92,-152,24,2,8,6),...trees(-92,-140,4,8,6,7),...trees(78,-90,3,14,7,9),...trees(-92,-72,3,14,6,8),
    ...trees(-24,23,9,1,6.4,1,'palm'),...trees(33,9.5,8,1,6.2,1,'palm'),...trees(-70,9,7,1,6,1,'palm'),...trees(-24,-112,3,4,4,7,'banana'),...trees(-40,-135,8,2,5,4),
    ...at('lamp',[[-18,-18],[-4,-18],[16,-18],[30,-18],[42,-18],[-4,-30],[20,-30],[-4,-52],[20,-52],[2.1,4],[-2.1,-10]]),
    ...at('pole',[[-60,-26],[-42,-26],[-24,-26],[-6,-26],[12,-26],[30,-26],[48,-26],[66,-26]]),
    {type:'bunting',x:8,z:-29,w:9},{type:'fence',x:-5.5,z:8.4,w:5},{type:'fence',x:5.5,z:8.4,w:5},
    // Vehicles on the road, at the terminal and at the shed.
    ...[['jeepney',-46,-20.5,0],['bus',34,-20.5,0],['tricycle',-30,-23.5,Math.PI],['tricycle',-2,-20.6,0],['tricycle',41,-23.5,Math.PI],['motorcycle',14,-23.5,Math.PI],['bus',15,-12,HALF],['bus',19.5,-12,HALF],['van',24,-12,HALF],['jeepney',28,-12,HALF],
      ['tricycle',-15.5,-14,HALF],['tricycle',-13,-14,HALF],['tricycle',-10.5,-14,HALF],['van',56,-12,HALF],['firetruck',63,-25.5,HALF],['bus',10,-85,HALF],['motorcycle',-28,-40,HALF],['jeepney',44,-55,HALF]].map(([kind,x,z,turn])=>({type:'ride',kind,x,z,turn})),
  ]};
  const taken=town.items.map(i=>{
    const [w,d]=i.type==='civic'?footprints[i.kind]:i.type==='house'?[i.w+1,i.d+2]:['road','water','plaza','field'].includes(i.type)?[i.w,i.d]:[2,2];
    const room=i.type==='civic'?4:1.2;return {x:i.x,z:i.z,w:w/2+room,d:d/2+room};
  });
  taken.push({x:-5,z:8,w:9,d:9});
  town.items.push(...green(-84,-79,84,40,260,taken),...green(-84,-148,30,-94,80,taken));
  return town;
}
