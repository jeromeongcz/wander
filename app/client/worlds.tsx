import {useEffect,useRef,useState} from 'react';
import {request} from './api.ts';
import {useAction} from './facebook.tsx';
import {Popup} from './popup.tsx';
import {openWorld} from '../shared/worlds/view.mjs';

type Item={designs?:Record<string,unknown>;id:string;builtIn:boolean;world:{name:string;time:string;items:{type:string;inside?:string}[]}};
const about=({items,time}:Item['world'])=>{
  const count=(type:string,word:string)=>{const n=items.filter(i=>i.type===type).length;return n?n+' '+word+(n>1?'s':''):'';};
  return [count('house','house'),count('store','store'),count('stall','market stall'),time].filter(Boolean).join(' · ');
};

function Viewer({item,onClose}:{item:Item;onClose:()=>void}){
  const stage=useRef<HTMLDivElement>(null),view=useRef<ReturnType<typeof openWorld>|null>(null),[spots,setSpots]=useState<string[]>([]),[problem,setProblem]=useState('');
  useEffect(()=>{
    try{view.current=openWorld(stage.current!,item.world,{designs:item.designs});setSpots(Object.keys(view.current.spots));}
    catch{setProblem('This computer could not show 3D pictures.');}
    return()=>{view.current?.dispose();view.current=null;};
  },[item]);
  return <Popup title={item.world.name} className="world-dialog" onClose={onClose}>
    {problem&&<p className="message" role="alert">{problem}</p>}
    <div ref={stage} style={{height:'60vh',borderRadius:10,overflow:'hidden'}}/>
    <div className="inline" style={{flexWrap:'wrap',marginTop:8}}>
      <button type="button" className="subtle" onClick={()=>view.current?.flyIn()}>Fly in</button>
      {spots.map(name=><button type="button" className="subtle" key={name} onClick={()=>view.current?.go(name)}>{name}</button>)}
      <button type="button" className="subtle" onClick={()=>view.current?.circle()}>Circle</button>
    </div>
    <small className="muted">Drag to turn, scroll or pinch to zoom, right-drag or two fingers to move.</small>
  </Popup>;
}

export function Worlds(){
  const [items,setItems]=useState<Item[]|null>(null),[open,setOpen]=useState<Item|null>(null),{busy,error,act}=useAction();
  const load=()=>request<Item[]>('/worlds').then(setItems);
  useEffect(()=>{void act('Loading worlds',load);},[]);
  const change=(label:string,path:string,body?:unknown,method?:string)=>void act(label,async()=>{await request(path,body,method);await load();});
  return <section className="panel" aria-label="Story worlds">
    <div className="line"><h2>Story worlds</h2><small>{items?.length??0} saved</small></div>
    <p className="muted">A world is a whole place in 3D: streets, houses, a market. Keep one here to use it again. Videos cannot use a world yet.</p>
    {busy&&<p role="status">{busy}…</p>}{error&&<p className="message" role="alert">{error}</p>}
    <div className="cards">{items?.map(item=><article className="library-card" key={item.id}>
      <span className="tag">{item.builtIn?'Comes with WanderHub':'Yours'}</span><strong>{item.world.name}</strong><small>{about(item.world)}</small>
      <div className="inline" style={{flexWrap:'wrap'}}>
        <button type="button" onClick={()=>setOpen(item)}>Look around</button>
        <button type="button" className="subtle" disabled={!!busy} onClick={()=>change('Copying','/worlds',{from:item.id})}>Make a copy</button>
        {!item.builtIn&&<>
          <button type="button" className="subtle" disabled={!!busy} onClick={()=>{const name=window.prompt('New name',item.world.name);if(name?.trim())change('Renaming','/worlds/'+item.id,{name});}}>Rename</button>
          <button type="button" className="subtle" disabled={!!busy} onClick={()=>{if(window.confirm('Delete the world “'+item.world.name+'”?'))change('Deleting','/worlds/'+item.id,undefined,'DELETE');}}>Delete</button>
        </>}
      </div>
    </article>)}</div>
    {open&&<Viewer item={open} onClose={()=>setOpen(null)}/>}
  </section>;
}
