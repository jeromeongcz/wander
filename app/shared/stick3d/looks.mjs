/** The 3D worlds. A world is data: how its sets are shaded, graded and lit, and how the flat character cut-out is treated. It never carries a character style. */
const INK='#3a2922';
export const looks=[
  {id:'sculpted-line-3d',name:'Sculpted Line 3D',shade:'toon',edgeScale:1,edgeColor:INK,key:2.2,fill:.95,shadowRadius:5,grade:{},figure:{}},
  {id:'soft-studio-3d',name:'Soft Studio 3D',shade:'matte',edgeScale:0,edgeColor:INK,key:1.5,fill:1.3,shadowRadius:14,grade:{tint:[1,.96,.9],sat:.85},figure:{mul:1,tint:'#8a6a50',mix:.06}},
  {id:'graphic-novel-3d',name:'Graphic Novel 3D',shade:'twoband',edgeScale:2.4,edgeColor:'#0d1318',key:3,fill:.55,shadowRadius:1.5,grade:{contrast:1.25,tint:[.9,1,1.06],sat:1.1},figure:{contrast:1.2}},
  {id:'minimal-monochrome-3d',name:'Minimal Monochrome 3D',shade:'matte',edgeScale:.6,edgeColor:'#222222',key:2,fill:.6,shadowRadius:4,grade:{gray:1,contrast:1.15},figure:{gray:1}},
  {id:'neon-silhouette-3d',name:'Neon Silhouette 3D',shade:'matte',edgeScale:0,edgeColor:'#000000',key:.25,fill:.25,shadowRadius:6,forceSet:'street',forceTime:'night',grade:{mul:.55},
    lights:['#ff2d95','#22d3ee'],figure:{tint:'#06060c',mix:.93,rims:[{color:'#ff2d95',dx:-.035,scale:1.02},{color:'#22d3ee',dx:.035,scale:1.02}]}},
  {id:'paper-model-3d',name:'Paper Model 3D',shade:'matte',edgeScale:.4,edgeColor:'#f6efe0',key:2.4,fill:.8,shadowRadius:3,layers:{gap:.9},grade:{tint:[1,.97,.9]},figure:{rims:[{color:'#fff8e8',dx:0,scale:1.035}]}},
  {id:'woodcut-3d',name:'Woodcut 3D',shade:'matte',edgeScale:2.2,edgeColor:'#1c120b',key:2.6,fill:.4,shadowRadius:1,grade:{duo:['#2b1d14','#ecdcb8'],contrast:1.2},surface:{grain:'wood',strength:.45},figure:{duo:['#2b1d14','#ecdcb8'],grain:.35}},
  {id:'low-poly-storybook-3d',name:'Low Poly Storybook 3D',shade:'flat',edgeScale:0,edgeColor:INK,key:2.2,fill:1,shadowRadius:4,geometry:{segments:6,flat:true},grade:{sat:.95},figure:{posterize:5}},
];
const byName=new Map(looks.map(l=>[l.name,l]));
/** The only place a world name becomes a renderer choice. Absent or null is Off (the 2D renderer); an id is refused. */
export function worldOf(name){
  if(name===undefined||name===null||name==='')return null;
  if(typeof name!=='string')throw new Error('The 3D world must be a look name or empty.');
  if(looks.some(l=>l.id===name))throw new Error(`"${name}" is a 3D look id; use its name "${looks.find(l=>l.id===name).name}".`);
  return byName.get(name)??null;
}
export const knownWorld=name=>name===undefined||name===null||name===''||byName.has(name);
