/** Designs kept for reuse across projects. A project always gets its own copy. */
import {randomUUID} from 'node:crypto';
import {cleanDesigns} from '../../shared/stick/designs.mjs';
import {designTargets} from '../creative/stick-design.mjs';
import {CreativeError} from '../creative/providers.mjs';

const fail=(status,message)=>{throw new CreativeError(status,message)};
const lists={character:'characters',object:'models',location:'models',effect:'effects'};
const kindOf=(draft,id)=>{
  const targets=designTargets(draft);
  return targets.characters.some(t=>t.id===id)?'character':targets.models.some(t=>t.id===id)?id.startsWith('place-')?'location':'object':null;
};
export function createStickLibrary({store,creative}){
  const {run,get,all}=store;
  store.exec('CREATE TABLE IF NOT EXISTS stick_library (id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL)');
  const item=row=>({id:row.id,kind:row.kind,name:row.name,created:row.created,design:JSON.parse(row.data)});
  const draftOf=projectId=>{
    const state=creative.read(projectId);
    if(!state?.draft)fail(404,'Project plan not found.');
    return state.draft;
  };
  return {
    list:()=>all('SELECT * FROM stick_library ORDER BY created DESC, id').map(item),
    /** The list without the drawings, which can be megabytes each. */
    names:()=>all('SELECT id,kind,name,created FROM stick_library ORDER BY created DESC, id').map(row=>({...row})),
    read(id){
      const row=get('SELECT * FROM stick_library WHERE id=?',id);
      if(!row)fail(404,'Library item not found.');
      return item(row);
    },
    save({projectId,designId}){
      const draft=draftOf(projectId),designs=cleanDesigns(draft.stickDesigns);
      const effect=designs.effects.find(e=>e.id===designId),kind=effect?'effect':kindOf(draft,designId);
      const design=effect??(kind&&designs[lists[kind]].find(d=>d.id===designId));
      if(!design)fail(404,'Design not found in this project. Design it and save the plan first.');
      if(get('SELECT count(*) n FROM stick_library').n>=500)fail(409,'The design library holds 500 items. Delete one first.');
      const targets=designTargets(draft);
      const name=effect?.name??[...targets.characters,...targets.models].find(t=>t.id===designId).name;
      const id=randomUUID();
      run('INSERT INTO stick_library VALUES (?,?,?,?,?)',id,kind,String(name).slice(0,100),JSON.stringify(design),Date.now());
      return item(get('SELECT * FROM stick_library WHERE id=?',id));
    },
    use(itemId,{projectId,targetId,version}){
      const row=get('SELECT * FROM stick_library WHERE id=?',itemId);
      if(!row)fail(404,'Library item not found.');
      const draft=draftOf(projectId),stored=JSON.parse(row.data),id=row.kind==='effect'?'effect-'+stored.kind:targetId;
      if(row.kind!=='effect'&&kindOf(draft,id)!==row.kind)fail(400,'Choose a '+row.kind+' in the project to give this design to.');
      const designs=cleanDesigns(draft.stickDesigns),key=lists[row.kind];
      const [copy]=cleanDesigns({[key]:[{...stored,id}]})[key];
      if(!copy)fail(400,'This library item can no longer be read.');
      const approved={...designs.approved};delete approved[id];
      const next={...draft,stickDesigns:{...designs,approved,[key]:[...designs[key].filter(d=>d.id!==id),copy]}};
      // A saved character owns its appearance. Earlier preset choices must not override it.
      if(row.kind==='character')for(const field of ['looks','hairs','heads']){
        if(next.stickDesigns[field]){const {[id]:_,...others}=next.stickDesigns[field];next.stickDesigns[field]=others;}
      }
      return creative.saveDraft(projectId,{version,draft:next});
    },
    remove(itemId){
      if(!run('DELETE FROM stick_library WHERE id=?',itemId).changes)fail(404,'Library item not found.');
      return {removed:true};
    }
  };
}
