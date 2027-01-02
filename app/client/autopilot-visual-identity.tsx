import {useState} from 'react';
import {Box,MapPin,Palette,Users} from 'lucide-react';
import {ScultaObjectButton} from './sculta-object.tsx';
import {isPreview} from './preview/demo-api.ts';
import {StickPreview} from './stick-references.tsx';
import type {Draft} from '../shared/creative.ts';
import type {LibraryEntry} from '../shared/model.ts';

export type IdentitySelection={kind:'character'|'environment'|'prop';id:string;name:string};
export type ReferenceSelection=IdentitySelection|{kind:'art';id:string;name:string};

export function AutopilotVisualIdentity({draft,designs,style,enabled,library,projectId,onChanged,onEdit,onAdd,onArt,onStyle,onReferences}:{draft?:Draft|null;designs:NonNullable<Draft['stickDesigns']>;style:string;enabled:boolean;
  library:LibraryEntry[];projectId:string;onChanged:()=>void;onReferences:(s:ReferenceSelection)=>void;onEdit:(s:IdentitySelection)=>void;onAdd:()=>void;onArt:()=>void;onStyle:()=>void}){
  const characters=(draft?.characters??[]).flatMap(c=>c.identity?[{kind:'character' as const,id:c.identity.id,name:c.name,description:c.description,referenceIds:c.identity.referenceIds}]:[]);
  const locations=(draft?.environments??[]).flatMap(e=>e.identity?[{kind:'environment' as const,id:e.identity.id,name:e.name,description:e.description,referenceIds:e.identity.referenceIds}]:[]);
  const objects=(draft?.props??[]).map(p=>({kind:'prop' as const,id:p.id,name:p.name,description:p.description,referenceIds:p.referenceIds}));
  const groups=[{name:'Story object references',items:objects,Icon:Box},{name:'Characters',items:characters,Icon:Users},{name:'Locations',items:locations,Icon:MapPin}];
  return <section className="ap-card ap-identity" aria-label="Visual identity">
    <header><div><h3><Palette size={18}/> Visual identity</h3><p>Review the visual references used by your storyboard.</p></div>
      <button type="button" disabled={!enabled||!draft} onClick={onArt}>Edit project art direction</button></header>
    <button type="button" disabled={!enabled||!draft} onClick={()=>onReferences({kind:'art',id:'art',name:'Project art direction'})}>Art direction references</button>
    <p className="muted">Project art style applies across the story. <button type="button" onClick={onStyle}>Edit art style in Story</button></p>
    {groups.map(({name,items,Icon},i)=><details key={name} className="ap-card" open={i===0}>
      <summary><Icon size={16}/> {name} ({items.length})</summary>
      {i===0&&<button type="button" disabled={!enabled||!draft||(draft.props?.length??0)>=24} onClick={onAdd}>Add story object</button>}
      {!items.length&&<p>{i===0?'No story objects yet.':'No references yet.'}</p>}
      <div className="ap-cast">{items.map(item=>{
        const modelId=item.kind==='environment'?'place-'+item.id:item.id;
        const pictures=library.filter(x=>item.referenceIds?.includes(x.id)&&x.mime.startsWith('image/'));
        const drawn=item.kind==='character'?designs.characters.some(d=>d.id===modelId)||designs.looks?.[modelId]!==undefined:
          designs.models.some(d=>d.id===modelId);
        const sceneCount=(draft?.scenes??[]).filter(s=>item.kind==='character'?s.characters.includes(item.name):
          item.kind==='environment'?s.environment===item.name:(s.production?.shots??[]).some(q=>q.objectIds.includes(item.id))).length;
        return <article className="ap-card" key={item.id}>
          {pictures.length? <img className="ap-reference-thumb" src={'/api/assets/'+pictures[0]!.asset_id} alt={item.name+' reference'} loading="lazy"/> : drawn?<StickPreview kind={item.kind==='environment'?'place':item.kind==='prop'?'object':'character'} id={modelId}
            label={item.name} designs={designs} style={style} format="1:1" width={160}/>:<small className="muted">Drawing not available yet</small>}
          <strong>{item.name}</strong><p>{item.description||'No description yet'}</p>
          <small>{sceneCount} linked {sceneCount===1?'scene':'scenes'}</small>
          <button type="button" disabled={!enabled} onClick={()=>onEdit(item)}>Edit visual identity</button>
          <button type="button" disabled={!enabled} onClick={()=>onReferences(item)}>Reference images ({pictures.length})</button>
          {item.kind==='prop'&&enabled&&(isPreview()?<small>Sculta generation requires local WanderHub.</small>:
            <ScultaObjectButton projectId={projectId} id={item.id} name={item.name} library={library} onChanged={onChanged}/>)}
        </article>;
      })}</div>
    </details>)}
  </section>;
}

export function ReferencePicker({selection,library,initial,busy,error,onClose,onSave}:{selection:ReferenceSelection;library:LibraryEntry[];initial:string[];busy:boolean;error:string;onClose:()=>void;onSave:(ids:string[])=>void}){
  const [ids,setIds]=useState(initial);
  const images=library.filter(x=>x.approved!=null&&x.mime.startsWith('image/'));
  return <div className="ap-sheet-back"><section className="ap-sheet" role="dialog" aria-modal="true" aria-label="Reference images">
    <header><h2>{selection.name} references</h2><button type="button" onClick={onClose}>Close</button></header>
    <p>Choose up to 16 approved images from your asset library.</p>
    {!images.length&&<p>No approved images are available in the asset library yet.</p>}
    <div className="ap-cast">{images.map(x=><label className="ap-card" key={x.id}>
      <img className="ap-reference-thumb" src={'/api/assets/'+x.asset_id} alt="" loading="lazy"/>
      <span><input type="checkbox" checked={ids.includes(x.id)} disabled={!ids.includes(x.id)&&ids.length>=16}
        onChange={e=>setIds(old=>e.target.checked?[...old,x.id]:old.filter(id=>id!==x.id))}/> {x.title}</span>
    </label>)}</div>
    {error&&<p role="alert">{error}</p>}
    <button type="button" className="primary" disabled={busy} onClick={()=>onSave(ids)}>Save references</button>
  </section></div>;
}
