/** A story world is data: what stands where. The 3D picture is built from it (build.mjs); nothing here is code to run. */
export const itemTypes=['house','store','stall','palm','banana','bush','lamp','pole','fence','bunting','rock','drum','road'];
export const times=['night','afternoon','morning'];
const label=v=>String(v).trim().slice(0,100);
const num=(v,lo,hi,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d;
const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(v??'')?v:d;

export function cleanWorld(world){
  if(!world||typeof world!=='object'||!Array.isArray(world.items))throw new Error('A world needs a list of items.');
  if(world.items.length>400)throw new Error('A world holds at most 400 items.');
  const items=world.items.filter(i=>itemTypes.includes(i?.type)).map(i=>({type:i.type,x:num(i.x,-40,40,0),z:num(i.z,-40,40,0),
    ...(i.turn!==undefined&&{turn:num(i.turn,-7,7,0)}),...(i.w!==undefined&&{w:num(i.w,.5,40,4)}),...(i.d!==undefined&&{d:num(i.d,.5,40,3.4)}),
    ...(i.wall!==undefined&&{wall:color(i.wall,'#c8a86a')}),...(i.roof!==undefined&&{roof:color(i.roof,'#7a62a8')}),...(i.inside==='kitchen'&&{inside:'kitchen'}),
    // Names of places saved in Assets whose drawings the building shows.
    ...(typeof i.front==='string'&&{front:label(i.front)}),...(typeof i.room==='string'&&{room:label(i.room)})}));
  return {name:String(world.name??'').trim().slice(0,80)||'Untitled world',time:times.includes(world.time)?world.time:'night',items};
}

const at=(type,list)=>list.map(([x,z,more])=>({type,x,z,...more}));
const barangay=cleanWorld({name:'Barangay street with a market',time:'night',items:[
  {type:'road',x:0,z:-6,w:3.2,d:36},{type:'road',x:-4,z:6.8,w:12,d:2.4},{type:'road',x:0,z:-18,w:13,d:6},
  {type:'house',x:-5,z:2.6,w:5.4,d:4.4,wall:'#4f8a63',roof:'#7a62a8',inside:'kitchen',front:'Harap ng berdeng bahay',room:'Berdeng bahay: Kusina'},
  ...at('house',[[5.4,3,{turn:-.25,wall:'#d9913a',roof:'#3d5a9e'}],[-6.5,-7,{turn:.5,wall:'#4a7fc0',roof:'#8f4638'}],[6.2,-7.5,{turn:-.6,wall:'#c8a86a',roof:'#6d8a45'}],
    [-12,-13,{turn:.7,wall:'#b5654a',roof:'#41566e'}],[12,-2,{turn:-1.3,wall:'#8a78b8',roof:'#8f4638'}],[11.5,-15,{turn:-.8,w:5,wall:'#5f9a9a',roof:'#a8622f'}]]),
  {type:'store',x:-6,z:-13.5,turn:.9,wall:'#d8c14a',roof:'#b23a2e'},
  ...at('stall',[[-3.4,-18,{wall:'#c0392b'}],[0,-20.6,{wall:'#2e6fb0'}],[3.6,-18,{wall:'#d98b1f'}],[-5.4,-21,{wall:'#3f8a4c',turn:.4}],[5.6,-21,{wall:'#8a3f7a',turn:-.4}]]),
  ...at('palm',[[-10,1],[-9.8,-4],[9.6,0],[8.6,-12],[-8.4,-17],[7.5,12],[10,7],[-3,-25],[6,-24],[-15,-6],[15,-9],[-13,8],[14,10],[-16,-20],[17,-22]]),
  ...at('banana',[[-8.8,4.4],[-9.4,3],[8.4,5.2],[-9,-9.5],[9,-5],[13,-18],[-11,-19]]),
  ...at('bush',[[-8.4,6],[-2.1,4.6],[2.6,5],[7.8,1],[-2.4,-3],[2.6,-5],[-2.3,-10],[2.5,-11],[-9,0],[10.5,-10],[-4,-9.8],[3.6,-13]]),
  ...at('lamp',[[2.1,4],[-2.1,-5.5],[2.1,-13]]),
  ...at('pole',[[-2.6,9],[-2.6,-1],[-2.6,-11]]),
  ...at('bunting',[[0,1,{w:7}],[0,-6,{w:7}],[0,-15,{w:8}]]),
  {type:'fence',x:-5.5,z:8.4,w:5},{type:'fence',x:5.5,z:8.4,w:5},{type:'fence',x:9,z:-3,w:4,turn:1.57},
  ...at('rock',[[-7.6,7.2],[3,7.6],[-3,-13.6],[7,-18],[-10,-2]]),...at('drum',[[-8,1.2],[7.8,4.6],[-8.2,-12]]),
]});
/** Worlds that come with WanderHub. They cannot be changed or deleted; a copy can. */
export const builtInWorlds=[{id:'built-in-barangay',world:barangay}];
