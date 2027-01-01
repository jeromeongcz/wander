import {cleanDesigns} from '../../shared/stick/designs.mjs';
import {castHints,peopleOf} from '../../shared/stick/hints.mjs';
import {drawsPeople} from '../../shared/stick/build.mjs';
import {firstReady,readyLooks} from '../../shared/stick/ready-looks.mjs';
import {err,hash} from './common.mjs';
import {migrateVisualConfig} from '../../shared/image-generation-v2.ts';

/** Video-only selections are copied when chosen, so library edits cannot change an approved video. */
export function createVideoCharacters({store,load,invalidate,publish,locked}){
  const {get,run}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS sequence_video_characters(project_id TEXT PRIMARY KEY REFERENCES projects(id), selections TEXT NOT NULL)`);
  const saved=id=>JSON.parse(get('SELECT selections FROM sequence_video_characters WHERE project_id=?',id)?.selections??'{}');
  const signature=id=>{const rows=saved(id);return Object.keys(rows).length?hash(rows):null;};
  function read(id){
    const {draft,config}=load(id),rows=saved(id);
    return {version:hash(rows),characters:draft.characters.filter(c=>c.identity?.id).map(c=>({id:c.identity.id,name:c.name})),
      library:store.all("SELECT id,name FROM stick_library WHERE kind='character' ORDER BY name,id"),
      selections:Object.fromEntries(Object.entries(rows).map(([key,value])=>[key,{source:value.source,label:value.label}]))};
  }
  function save(id,body){
    if(locked())throw err(409,'Wait for the current production job before changing character looks.');
    const {draft}=load(id),rows=saved(id);
    if(body?.version!==hash(rows))throw err(409,'Character looks changed. Reload them before saving.');
    const target=draft.characters.find(c=>c.identity?.id===body.target);
    if(!target)throw err(400,'Choose a character in this video.');
    if(body.source===null){delete rows[body.target];}
    else {
      const source=body.source;
      if(!source||typeof source!=='string')throw err(400,'Choose a character reference.');
      const designs=cleanDesigns(draft.stickDesigns),{config}=load(id),style=migrateVisualConfig(config,draft.artDirection?.fields).renderingStyle;
      let bundle,label;
      if(source.startsWith('scene:')){
        const sid=source.slice(6),person=draft.characters.find(c=>c.identity?.id===sid);
        if(!person)throw err(400,'This scene character no longer exists.');
        const people=drawsPeople(style)?peopleOf(style,draft.characters):null;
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
      }else throw err(400,'Choose a character reference.');
      rows[body.target]={source,label,bundle};
    }
    if(Object.keys(rows).length)run('INSERT INTO sequence_video_characters VALUES (?,?) ON CONFLICT(project_id) DO UPDATE SET selections=excluded.selections',id,JSON.stringify(rows));
    else run('DELETE FROM sequence_video_characters WHERE project_id=?',id);
    invalidate(id);publish();return read(id);
  }
  function apply(id,shots){return applyVideoCharacters(shots,saved(id));}
  return {read,save,signature,apply};
}

/** Replace only the drawing data. Stage IDs, speech, timing and other characters remain unchanged. */
export function applyVideoCharacters(shots,rows){
  if(!Object.keys(rows).length)return shots;
  const change=stick=>{
    if(!stick?.designs)return stick;
    const d={...stick.designs},ids=new Set((stick.stage?.actors??[]).map(a=>a.id));
    // A character can also appear on a phone or in a moving vehicle without being in the stage actor list.
    for(const [id,{bundle:b}] of Object.entries(rows)){
      if(!ids.has(id)&&!(d.characters??[]).some(c=>c.id===id)&&!Object.hasOwn(d.people??{},id)&&!Object.hasOwn(d.looks??{},id)&&!Object.hasOwn(d.hints??{},id))continue;
      for(const key of ['looks','heads','hairs','people','hints']){d[key]={...d[key]};delete d[key][id];}
      d.characters=(d.characters??[]).filter(c=>c.id!==id);
      if(b.design)d.characters.push({...b.design,id});
      if(b.look!==undefined||b.fallback!==undefined)d.looks[id]=b.look??b.fallback;
      if(b.head)d.heads[id]=b.head;
      if(b.hair!==undefined)d.hairs[id]=b.hair;
      // A ready-made look or library design retains the target's story description as its base.
      if(b.person)d.people[id]=b.person;else if(stick.designs.people?.[id])d.people[id]=stick.designs.people[id];
      if(b.hint)d.hints[id]=b.hint;else if(stick.designs.hints?.[id])d.hints[id]=stick.designs.hints[id];
    }
    return {...stick,designs:d,...(stick.previous?{previous:change(stick.previous)}:{})};
  };
  return shots.map(q=>q.sourceVideo||!q.stick?q:{...q,stick:change(q.stick)});
}
