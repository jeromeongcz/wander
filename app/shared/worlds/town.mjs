/** Lays out a town from the chosen places and vehicles. Every place has its own lot, so any choice fits without overlapping. */
import {recipes,vehicles} from './places.mjs';

const HALF=Math.PI/2,at=(type,list)=>list.map(([x,z,more])=>({type,x,z,...more}));
/** Where each place stands, facing its street. */
const lots={
  'Harap ng simbahan':[-13,-41,0],'Harap ng paaralan':[13,-40,0],'Harap ng palengke':[-31,-40,0],'Hospital: Exterior':[35,-41,0],
  'Harap ng sari-sari store':[-13,-24,Math.PI],'Harap ng karinderya':[14,-25,Math.PI],'City terminal':[-34,-23,Math.PI],'Clinic: Street front':[34,-24,Math.PI],
  'Harap ng bahay na sawali':[-31,-11,HALF],'Harap ng bahay kubo':[-31,-1,HALF],'Harap ng asul na bahay':[-31,10,HALF],'Harap ng bahay':[-31,21,HALF],
  'Province terminal':[32,-8,-HALF],'Province waiting shed':[30,8,-HALF],
  'Harap ng sementeryo':[-13,28,Math.PI],'Harap ng construction site':[14,28,Math.PI],
};
/** Lots for saved places without one of their own, along the far south. */
const spare=i=>[-30+(i%7)*10,40+Math.floor(i/7)*9,Math.PI];
const parked={jeepney:[[-22,-30,0],[30,-16,HALF],[8,19,Math.PI]],tricycle:[[-8,-29,Math.PI],[24,3,HALF],[-24,6,-HALF],[9,-31,0]],motorcycle:[[-23,15,HALF],[19,-29,0],[25,-4,-HALF]]};

export function townWorld({name='Our town',time='night',places=Object.keys(recipes),rides=Object.keys(vehicles)}={}){
  let extra=0;
  return {name,time,items:[
    // Streets: the lane of the story's house, the town street, one road to each side and one to the south.
    ...at('road',[[0,-12,{w:3.2,d:60}],[-4,6.8,{w:12,d:2.4}],[0,-18,{w:13,d:6}],[0,-32,{w:88,d:4.4}],[-24,-6,{w:3.6,d:50}],[24,-6,{w:3.6,d:50}],[0,19,{w:52,d:3.6}]]),
    {type:'plaza',x:0,z:-45,w:9,d:10},
    // The story's own house, with its kitchen.
    {type:'house',x:-5,z:2.6,w:5.4,d:4.4,wall:'#4f8a63',roof:'#7a62a8',inside:'kitchen',front:'Harap ng berdeng bahay',room:'Berdeng bahay: Kusina'},
    ...at('house',[[5.4,3,{turn:-.25,wall:'#d9913a',roof:'#3d5a9e'}],[-6.5,-7,{turn:.5,wall:'#4a7fc0',roof:'#8f4638'}],[6.2,-7.5,{turn:-.6,wall:'#c8a86a',roof:'#6d8a45'}],
      [-12,-13,{turn:.7,wall:'#b5654a',roof:'#41566e'}],[12,-2,{turn:-1.3,wall:'#8a78b8',roof:'#8f4638'}],[11.5,-15,{turn:-.8,w:5,wall:'#5f9a9a',roof:'#a8622f'}]]),
    {type:'store',x:-6,z:-13.5,turn:.9,wall:'#d8c14a',roof:'#b23a2e'},
    ...at('stall',[[-3.4,-18,{wall:'#c0392b'}],[0,-21.6,{wall:'#2e6fb0'}],[3.6,-18,{wall:'#d98b1f'}],[-5.4,-22,{wall:'#3f8a4c',turn:.4}],[5.6,-22,{wall:'#8a3f7a',turn:-.4}]]),
    ...places.map(n=>{const [x,z,turn]=lots[n]??spare(extra++);return {type:'place',name:n,x,z,turn};}),
    ...rides.flatMap(kind=>(parked[kind]??[]).map(([x,z,turn])=>({type:'vehicle',kind,x,z,turn}))),
    ...at('field',[[47,2,{w:22,d:44}],[-48,2,{w:18,d:44}],[0,50,{w:80,d:22}]]),
    ...at('palm',[[-10,1],[-9.8,-4],[9.6,0],[8.6,-12],[-8.4,-17],[7.5,12],[10,7],[-3,-27],[6,-26],[-15,-6],[15,-9],[-13,8],[14,10],[-20,-20],[19,-22],[-19,-4],[19,4],[-19,12],[19,13],
      [-37,-6],[-37,5],[-37,16],[38,0],[38,15],[-23,-46],[23,-46],[-42,-46],[46,-30],[-6,36],[7,37],[-22,30],[23,30]]),
    ...at('banana',[[-8.8,4.4],[-9.4,3],[8.4,5.2],[-9,-9.5],[9,-5],[13,-18],[-11,-19],[-36,0],[-36,12],[21,24],[-21,24]]),
    ...at('bush',[[-8.4,6],[-2.1,4.6],[2.6,5],[7.8,1],[-2.4,-3],[2.6,-5],[-2.3,-10],[2.5,-11],[-9,0],[10.5,-10],[-4,-9.8],[3.6,-13],[-21.6,-14],[21.6,-12],[-5,-37],[5,-37]]),
    ...at('lamp',[[2.1,4],[-2.1,-5.5],[2.1,-13],[-2.4,-29],[14,-29.4],[-14,-29.4],[-21.8,4],[21.8,4]]),
    ...at('pole',[[-2.6,9],[-2.6,-1],[-2.6,-11],[-2.6,-25]]),
    ...at('bunting',[[0,1,{w:7}],[0,-6,{w:7}],[0,-15,{w:8}],[0,-37,{w:8}]]),
    {type:'fence',x:-5.5,z:8.4,w:5},{type:'fence',x:5.5,z:8.4,w:5},{type:'fence',x:9,z:-3,w:4,turn:1.57},
    ...at('rock',[[-7.6,7.2],[3,7.6],[-3,-13.6],[7,-18],[-10,-2],[30,20],[-30,30]]),...at('drum',[[-8,1.2],[7.8,4.6],[-8.2,-12]]),
  ]};
}
