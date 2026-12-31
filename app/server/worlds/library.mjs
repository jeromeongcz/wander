/** Story worlds kept in Assets, to be used again. The ones that come with WanderHub are read-only; a copy is the person's own. */
import {randomUUID} from 'node:crypto';
import {builtInWorlds,cleanWorld} from '../../shared/worlds/world.mjs';
import {Fault} from '../http.mjs';

export function createWorlds({store}){
  const {run,get,all}=store;
  store.exec('CREATE TABLE IF NOT EXISTS story_worlds (id TEXT PRIMARY KEY, name TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL)');
  /** The saved place drawings a world's buildings ask for, by name. */
  const designsOf=world=>{
    if(!get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='stick_library'"))return {};
    return Object.fromEntries(world.items.flatMap(i=>[i.front,i.room]).filter(Boolean).flatMap(name=>{
      const row=get("SELECT data FROM stick_library WHERE kind='location' AND name=? ORDER BY created DESC",name),view=row&&JSON.parse(row.data).views?.[0];
      return view?[[name,view]]:[];
    }));
  };
  const item=row=>({id:row.id,builtIn:false,world:{...JSON.parse(row.data),name:row.name}});
  const shipped=()=>builtInWorlds.map(b=>({...b,builtIn:true}));
  const read=id=>{const row=get('SELECT * FROM story_worlds WHERE id=?',id),found=row?item(row):shipped().find(b=>b.id===id);if(!found)throw new Fault(404,'World not found.');return found;};
  const named=name=>{const n=String(name??'').trim().slice(0,80);if(!n)throw new Fault(400,'Give the world a name.');return n;};
  const own=id=>{if(read(id).builtIn)throw new Fault(400,'A world that comes with WanderHub cannot be changed. Make a copy first.');};
  return {
    list:()=>[...all('SELECT * FROM story_worlds ORDER BY created DESC, id').map(item),...shipped()].map(w=>({...w,designs:designsOf(w.world)})),
    copy(from){
      const source=read(from).world;
      if(get('SELECT count(*) n FROM story_worlds').n>=100)throw new Fault(409,'Assets holds 100 worlds. Delete one first.');
      const id=randomUUID(),world=cleanWorld({...source,name:(source.name+' (copy)').slice(0,80)});
      run('INSERT INTO story_worlds VALUES (?,?,?,?)',id,world.name,JSON.stringify(world),Date.now());
      return read(id);
    },
    rename(id,name){own(id);run('UPDATE story_worlds SET name=? WHERE id=?',named(name),id);return read(id);},
    remove(id){own(id);run('DELETE FROM story_worlds WHERE id=?',id);return {removed:true};},
  };
}
