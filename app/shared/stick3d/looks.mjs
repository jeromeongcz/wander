/** The 3D worlds. A world is data: how its sets are shaded and lit. It never carries a character style. */
export const looks=[
  {id:'sculpted-line-3d',name:'Sculpted Line 3D',shade:'toon',edgeScale:1,key:2.2,fill:.95,shadowRadius:5,exposure:1},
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
