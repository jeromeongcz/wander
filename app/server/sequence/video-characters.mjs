import {cleanDesigns} from '../../shared/stick/designs.mjs';
import {castHints,peopleOf} from '../../shared/stick/hints.mjs';
import {drawsPeople} from '../../shared/stick/build.mjs';
import {firstReady,readyLooks} from '../../shared/stick/ready-looks.mjs';
import {migrateVisualConfig} from '../../shared/image-generation-v2.ts';
import {withCharacterLook} from '../../shared/stick/video-character-look.mjs';
import {withModelLook} from '../../shared/stick/video-model-look.mjs';
import {err,hash} from './common.mjs';

const targets=draft=>({
  character:(draft.characters??[]).filter(c=>c.identity?.id).map(c=>({id:c.identity.id,name:c.name})),
  environment:(draft.environments??[]).filter(c=>c.identity?.id).map(c=>({id:'place-'+c.identity.id,name:c.name})),
  object:(draft.props??[]).map(c=>({id:c.id,name:c.name}))
});
const keyOf=(kind,id)=>kind==='character'?id:'model:'+id;

/** Video choices are copied and saved together. The scene designs remain untouched. */
export function createVideoCharacters({store,load,invalidate,publish,locked}){
  const {get,run}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS sequence_video_characters(project_id TEXT PRIMARY KEY REFERENCES projects(id), selections TEXT NOT NULL)`);
  const saved=id=>JSON.parse(get('SELECT selections FROM sequence_video_characters WHERE project_id=?',id)?.selections??'{}');
  const signature=id=>{const rows=saved(id);return Object.keys(rows).length?hash(rows):null;};
  function read(id){
    const {draft}=load(id),rows=saved(id),all=targets(draft);
    return {version:hash(rows),characters:all.character,environments:all.environment,objects:all.object,
      library:store.all("SELECT id,name,kind FROM stick_library WHERE kind IN ('character','location','object') ORDER BY name,id"),
      selections:Object.fromEntries(Object.entries(rows).map(([key,value])=>[key,{source:value.source,label:value.label,bundle:value.bundle}]))};
  }
  function selection(draft,config,all,designs,{kind='character',target,source}){
    if(!Object.hasOwn(all,kind)||!all[kind].some(c=>c.id===target))throw err(400,'Choose a reference in this video.');
    if(source===null)return null;
    if(!source||typeof source!=='string')throw err(400,'Choose an existing reference.');
    let bundle,label;
    if(kind==='character'){
      if(source.startsWith('scene:')){
        const sid=source.slice(6),person=draft.characters.find(c=>c.identity?.id===sid);
        if(!person)throw err(400,'This scene character no longer exists.');
        const style=migrateVisualConfig(config,draft.artDirection?.fields).renderingStyle,people=drawsPeople(style)?peopleOf(style,draft.characters):null;
        bundle={design:designs.characters.find(c=>c.id===sid),look:designs.looks[sid],head:designs.heads?.[sid],hair:designs.hairs?.[sid],
          person:people?.[sid],hint:castHints(draft.characters)[sid],...(!people&&designs.looks[sid]===undefined?{fallback:Math.max(0,draft.characters.indexOf(person))%firstReady}:{})};
        label=person.name;
      }else if(source.startsWith('library:')){
        const item=get("SELECT name,data FROM stick_library WHERE id=? AND kind='character'",source.slice(8));
        if(!item)throw err(400,'This saved character reference no longer exists.');
        bundle={design:cleanDesigns({characters:[JSON.parse(item.data)]}).characters[0]};
        if(!bundle.design)throw err(400,'This character design could not be read.');
        label=item.name;
      }else if(/^look:\d+$/.test(source)){
        const n=Number(source.slice(5));
        if(n>=firstReady+readyLooks.length||n>=firstReady&&readyLooks[n-firstReady]?.gone)throw err(400,'Choose an available look.');
        bundle={look:n};label=n<firstReady?['Short hair','Long hair','Bun','Ponytail','Cap','Glasses'][n]:readyLooks[n-firstReady].name;
      }
    }else if(source.startsWith('scene:')){
      const sid=source.slice(6),item=all[kind].find(c=>c.id===sid);
      if(!item)throw err(400,'Choose a reference of the same type.');
      bundle={design:designs.models.find(m=>m.id===sid),look:designs.looks[sid],pick:designs.picks?.[sid],name:all[kind].find(c=>c.id===target)?.name};label=item.name;
      if(!bundle.design&&bundle.look===undefined)throw err(400,'This scene reference has no drawing yet.');
    }else if(source.startsWith('library:')){
      const item=get('SELECT name,data FROM stick_library WHERE id=? AND kind=?',source.slice(8),kind==='environment'?'location':'object');
      if(!item)throw err(400,'This saved reference no longer exists.');
      bundle={design:cleanDesigns({models:[JSON.parse(item.data)]}).models[0],name:all[kind].find(c=>c.id===target)?.name};label=item.name;
      if(!bundle.design)throw err(400,'This drawing could not be read.');
    }
    if(!bundle)throw err(400,'Choose an available reference.');
    return {source,label,bundle,...(kind!=='character'?{kind}:{})};
  }
  function save(id,body){
    if(locked())throw err(409,'Wait for the current production job before changing references.');
    const {draft,config}=load(id),rows=saved(id),all=targets(draft),designs=cleanDesigns(draft.stickDesigns);
    if(body?.version!==hash(rows))throw err(409,'References changed. Reload them before saving.');
    const changes=body.changes??[{kind:'character',target:body.target,source:body.source}];
    if(!Array.isArray(changes)||changes.length>160)throw err(400,'Choose valid reference changes.');
    const seen=new Set();
    for(const change of changes){
      if(!change||!['character','environment','object'].includes(change.kind)||typeof change.target!=='string')throw err(400,'Choose a valid reference.');
      const key=keyOf(change.kind,change.target);
      if(seen.has(key))throw err(400,'Choose each reference only once.');seen.add(key);
      const next=selection(draft,config,all,designs,change);
      if(next)rows[key]=next;else delete rows[key];
    }
    if(Object.keys(rows).length)run('INSERT INTO sequence_video_characters VALUES (?,?) ON CONFLICT(project_id) DO UPDATE SET selections=excluded.selections',id,JSON.stringify(rows));
    else run('DELETE FROM sequence_video_characters WHERE project_id=?',id);
    invalidate(id);publish();return read(id);
  }
  function apply(id,shots){const rows=saved(id);return applyVideoCharacters(shots,rows,Object.values(rows).some(r=>r.kind)?load(id).draft:undefined);}
  return {read,save,signature,apply};
}

/** Keep stage identities and dialogue while replacing the selected drawings. */
export function applyVideoCharacters(shots,rows,draft){
  if(!Object.keys(rows).length)return shots;
  const environments=new Map((draft?.environments??[]).map(e=>[e.name,'place-'+e.identity?.id]));
  const defaults=new Map((draft?.scenes??[]).flatMap(s=>(s.production?.shots??[]).map(q=>[q.id,environments.get(s.environment)])));
  const ordered=(draft?.scenes??[]).flatMap(s=>(s.production?.shots??[]).map(q=>q.id));
  const previous=new Map(ordered.slice(1).map((id,i)=>[id,ordered[i]]));
  const change=(stick,shotId)=>{
    if(!stick?.designs)return stick;
    let d=stick.designs,stage=stick.stage;
    const ids=new Set((stage?.actors??[]).map(a=>a.id));
    for(const [key,{bundle,kind}] of Object.entries(rows)){
      if(!kind){
        if(ids.has(key)||(d.characters??[]).some(c=>c.id===key)||Object.hasOwn(d.people??{},key)||Object.hasOwn(d.looks??{},key)||Object.hasOwn(d.hints??{},key))d=withCharacterLook(d,key,bundle);
        continue;
      }
      const target=key.slice(6),atPlace=stage?.place===target||(!stage?.place&&defaults.get(shotId)===target);
      if(kind==='environment'&&atPlace&&!stick.town){
        stage={...stage,place:target};delete stage.matchView;
        d=withModelLook(d,target,bundle);
      }else if(kind==='object'&&((stage?.objects??[]).some(o=>o.model===target)||(stage?.props??[]).some(o=>o.model===target)||(d.models??[]).some(m=>m.id===target))){
        d=withModelLook(d,target,bundle);
      }
    }
    return {...stick,stage,designs:d,...(stick.previous?{previous:change(stick.previous,previous.get(shotId))}:{})};
  };
  return shots.map(q=>q.sourceVideo||!q.stick?q:{...q,stick:change(q.stick,q.id)});
}
