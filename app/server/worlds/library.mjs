/** Story worlds kept in Assets, to be used again. The ones that come with WanderHub are read-only; a copy is the person's own. */
import {randomUUID} from 'node:crypto';
import {builtInWorlds,cleanWorld} from '../../shared/worlds/world.mjs';
import {townWorld} from '../../shared/worlds/town.mjs';
import {partsUsed,placeable,recipes,vehicles} from '../../shared/worlds/places.mjs';
import {Fault} from '../http.mjs';

/** One world by id, or null: a built-in one or one saved in Assets. */
export function worldById(store,id){
  const built=builtInWorlds.find(b=>b.id===id);if(built)return built.world;
  const row=store.get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='story_worlds'")&&store.get('SELECT data FROM story_worlds WHERE id=?',id);
  return row?JSON.parse(row.data):null;
}

export function worldDesigns(store,world){
  const {get}=store;
  const saved=()=>!!get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='stick_library'");
  const viewOf=name=>{const row=saved()&&get("SELECT data FROM stick_library WHERE kind='location' AND name=? ORDER BY created DESC",name);return row?JSON.parse(row.data).views?.[0]:undefined;};
  /** The saved drawings a world's buildings ask for, by name. A building from a list of parts gets only those. */
  const designsOf=world=>Object.fromEntries(world.items.flatMap(i=>[...(i.type==='place'?[[i.name,true]]:[]),...[i.front,i.room].filter(Boolean).map(n=>[n,false])]).flatMap(([name,part])=>{
    const view=viewOf(name);return view?[[name,part?partsUsed(name,view):view]]:[];
  }));
  return designsOf(world);
}

export function createWorlds({store}){
  const {run,get,all}=store;
  store.exec('CREATE TABLE IF NOT EXISTS story_worlds (id TEXT PRIMARY KEY, name TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL)');
  const saved=()=>!!get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='stick_library'");
  /** What a new world can be made of: the outside drawings in Assets and the app's vehicles. */
  const choices=()=>({
    places:(saved()?all("SELECT DISTINCT name FROM stick_library WHERE kind='location' ORDER BY name").map(r=>r.name):[]).filter(placeable).map(name=>({name,label:recipes[name]?.label??name})),
    vehicles:Object.entries(vehicles).map(([name,v])=>({name,label:v.label})),
  });
  const full=()=>{if(get('SELECT count(*) n FROM story_worlds').n>=100)throw new Fault(409,'Assets holds 100 worlds. Delete one first.');};
  const keep=world=>{const id=randomUUID();run('INSERT INTO story_worlds VALUES (?,?,?,?)',id,world.name,JSON.stringify(world),Date.now());return id;};
  const item=row=>({id:row.id,builtIn:false,world:{...JSON.parse(row.data),name:row.name}});
  const shipped=()=>builtInWorlds.map(b=>({...b,builtIn:true}));
  const read=id=>{const row=get('SELECT * FROM story_worlds WHERE id=?',id),found=row?item(row):shipped().find(b=>b.id===id);if(!found)throw new Fault(404,'World not found.');return found;};
  const named=name=>{const n=String(name??'').trim().slice(0,80);if(!n)throw new Fault(400,'Give the world a name.');return n;};
  const own=id=>{if(read(id).builtIn)throw new Fault(400,'A world that comes with WanderHub cannot be changed. Make a copy first.');};
  return {
    list:()=>[...all('SELECT * FROM story_worlds ORDER BY created DESC, id').map(item),...shipped()],
    designs:id=>worldDesigns(store,read(id).world),
    choices,
    create({name,time,places,vehicles:rides}={}){
      full();const can=choices(),only=(asked,list)=>list.map(c=>c.name).filter(n=>Array.isArray(asked)&&asked.includes(n));
      return read(keep(cleanWorld(townWorld({name:named(name),time,places:only(places,can.places),rides:only(rides,can.vehicles)}))));
    },
    copy(from){
      const source=read(from).world;
      full();return read(keep(cleanWorld({...source,name:(source.name+' (copy)').slice(0,80)})));
    },
    rename(id,name){own(id);run('UPDATE story_worlds SET name=? WHERE id=?',named(name),id);return read(id);},
    remove(id){
      own(id);
      const used=get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='creative_plans'")?all("SELECT p.title FROM creative_plans c JOIN projects p ON p.id=c.project_id WHERE json_extract(c.config,'$.town')=? ORDER BY p.title,p.id",id):[];
      if(used.length)throw new Fault(409,'This world is used by '+used.slice(0,5).map(p=>p.title||'Untitled project').join(', ')+(used.length>5?' and '+(used.length-5)+' more':'')+'. Change those projects’ worlds before deleting it.');
      run('DELETE FROM story_worlds WHERE id=?',id);
      return {removed:true};
    },
  };
}
