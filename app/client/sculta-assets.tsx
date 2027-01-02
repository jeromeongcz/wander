import {lazy,Suspense,useEffect,useState} from 'react';
import {Box,Download} from 'lucide-react';
import {request} from './api.ts';
import {Progress} from './progress.tsx';
import {isPreview} from './preview/demo-api.ts';
import type {LibraryEntry} from '../shared/model.ts';
import './sculta-assets.css';

const Viewer=lazy(()=>import('./sculta-viewer.tsx').then(m=>({default:m.ScultaViewer})));
export type ScultaAsset={id:string;library_id:string;title:string;glb_id:string;
  files:{iso:{id:string}};settings:{template:string;scale:number;color:string}};

// Vite bundles these real models for the read-only web preview.
const previewObjects=[
  {id:'lunch-box',title:'Lunch box · Sculta',image:new URL('../server/sculta/presets/lunch-box-iso.png',import.meta.url).href,
    model:new URL('../server/sculta/presets/lunch-box.glb',import.meta.url).href},
  {id:'mug',title:'Mug · Sculta',image:new URL('../server/sculta/presets/mug-iso.png',import.meta.url).href,
    model:new URL('../server/sculta/presets/mug.glb',import.meta.url).href},
];
export function ScultaModelViewer({assetId,src}:{assetId:string;src?:string}){
  return <Suspense fallback={<Progress label="Loading 3D viewer"/>}><Viewer assetId={assetId} src={src}/></Suspense>;
}

function PreviewObjects(){
  const [view,setView]=useState('');
  return <section aria-label="Saved 3D objects" className="sculta-assets">
    <h3>Saved 3D objects</h3><p>Explore the bundled Sculta models in this read-only preview.</p>
    <div className="sculta-asset-grid">{previewObjects.map(item=><article className="sculta-asset-card" key={item.id}>
      {view===item.id?<ScultaModelViewer assetId={item.id} src={item.model}/>:<img src={item.image} alt={item.title}/>}
      <strong>{item.title}</strong>
      <button type="button" onClick={()=>setView(view===item.id?'':item.id)}><Box size={16}/> {view===item.id?'Show image':'View 3D'}</button>
      <a className="button" href={item.model} download={item.id+'.glb'}><Download size={16}/> Download GLB</a>
    </article>)}</div>
  </section>;
}

/** The same saved objects are available in Assets and in the Storyboard picker. */
export function ScultaAssets({onUse,onUseImage,images=[],linked=[]}:{onUse?:(asset:ScultaAsset)=>Promise<void>;
  onUseImage?:(id:string)=>Promise<void>;images?:LibraryEntry[];linked?:string[]}){
  const [items,setItems]=useState<ScultaAsset[]|null>(null),[error,setError]=useState(''),[query,setQuery]=useState('');
  const [view,setView]=useState(''),[busy,setBusy]=useState('');
  useEffect(()=>{
    if(isPreview())return;
    let live=true;request<ScultaAsset[]>('/sculta-assets').then(v=>{if(live)setItems(v);}).catch(e=>{if(live)setError(e.message);});
    return()=>{live=false;};
  },[]);
  if(isPreview())return <PreviewObjects/>;
  const shown=(items??[]).filter(x=>x.title.toLowerCase().includes(query.trim().toLowerCase()));
  return <section aria-label="Saved 3D objects" className="sculta-assets">
    <h3>Saved 3D objects</h3>
    <p>Reusable Sculta models and their reference views.</p>
    <input aria-label="Search objects" placeholder="Search objects" value={query} onChange={e=>setQuery(e.target.value)}/>
    {!items&&!error&&<Progress label="Loading saved objects"/>}
    {items&&!shown.length&&<p className="muted">{items.length?'No matching objects.':'Save a Sculta model from Storyboard to add it here.'}</p>}
    <div className="sculta-asset-grid">{shown.map(item=><article className="sculta-asset-card" key={item.id}>
      {view===item.id?<ScultaModelViewer assetId={item.glb_id}/>:<img src={'/api/assets/'+item.files.iso.id} alt={item.title}/>}
      <strong>{item.title}</strong>
      <button type="button" onClick={()=>setView(view===item.id?'':item.id)}><Box size={16}/> {view===item.id?'Show image':'View 3D'}</button>
      <a className="button" href={'/api/assets/'+item.glb_id} download={item.title+'.glb'}><Download size={16}/> Download GLB</a>
      {onUse&&<button type="button" className="primary" disabled={!!busy||linked.includes(item.library_id)} onClick={async()=>{
        setBusy(item.id);setError('');try{await onUse(item);}catch(e){setError((e as Error).message);}finally{setBusy('');}
      }}>{linked.includes(item.library_id)?'Linked to object':busy===item.id?'Linking…':'Use this object'}</button>}
    </article>)}</div>
    {onUseImage&&<><h3>Other object references</h3>
      <div className="sculta-asset-grid">{images.filter(x=>x.role==='Object'&&x.approved&&x.mime.startsWith('image/')&&!x.tags.includes('sculta')
        &&x.title.toLowerCase().includes(query.trim().toLowerCase())).map(item=><article className="sculta-asset-card" key={item.id}>
        <img src={'/api/assets/'+item.asset_id} alt={item.title}/><strong>{item.title}</strong>
        <button type="button" className="primary" disabled={!!busy||linked.includes(item.id)} onClick={async()=>{
          setBusy(item.id);setError('');try{await onUseImage(item.id);}catch(e){setError((e as Error).message);}finally{setBusy('');}
        }}>{linked.includes(item.id)?'Linked to object':'Use reference'}</button>
      </article>)}</div></>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
