import {useEffect,useRef,useState} from 'react';
import {request} from './api.ts';
import {useAction} from './facebook.tsx';
import {Popup} from './popup.tsx';
import {openWorld,worldPicture} from '../shared/worlds/view.mjs';
import {Progress} from './progress.tsx';
import {RefreshCw} from 'lucide-react';
import isidroPicture from './world-thumbs/built-in-isidro.jpg?inline';
import barangayPicture from './world-thumbs/built-in-barangay.jpg?inline';

type Choice={name:string;label:string};
type Choices={places:Choice[];vehicles:Choice[]};
type Item={designs?:Record<string,unknown>;id:string;builtIn:boolean;world:{name:string;time:string;items:{type:string;x:number;z:number;inside?:string;label?:string;street?:string}[]}};
const BUILDINGS=['church','market','hall','school','clinic','police','fire','terminal','gas','chapel'];
const about=({items,time}:Item['world'])=>{
  const count=(type:string,word:string)=>{const n=items.filter(i=>i.type===type&&(type!=='civic'||BUILDINGS.includes((i as {kind?:string}).kind??''))).length;return n?n+' '+word+(n>1?'s':''):'';};
  return [count('civic','public building'),count('place','building'),count('vehicle','vehicle'),count('ride','vehicle'),count('house','house'),count('store','store'),count('stall','market stall'),time].filter(Boolean).join(' · ');
};

function Viewer({item,onClose}:{item:Item;onClose:()=>void}){
  const stage=useRef<HTMLDivElement>(null),view=useRef<ReturnType<typeof openWorld>|null>(null),[spots,setSpots]=useState<string[]|null>(null),[problem,setProblem]=useState(''),[selectedHouse,setSelectedHouse]=useState(''),[showHouseNames,setShowHouseNames]=useState(true);
  const houses=item.world.items.filter(i=>i.type==='house'&&'label' in i&&typeof i.label==='string');
  useEffect(()=>{
    // Building a town takes a moment; the popup and its bar are on screen first.
    const build=window.setTimeout(()=>{
      try{view.current=openWorld(stage.current!,item.world,{designs:item.designs});setSpots(Object.keys(view.current.spots));}
      catch{setProblem('This computer could not show 3D pictures.');}
    },60);
    return()=>{window.clearTimeout(build);view.current?.dispose();view.current=null;};
  },[item]);
  return <Popup title={item.world.name} className="world-full" onClose={onClose}>
    {problem&&<p className="message" role="alert">{problem}</p>}
    {!spots&&!problem&&<Progress label="Loading the world"/>}
    <div ref={stage} className="world-stage"/>
    <div className="world-spots">
      {houses.length>0&&<button type="button" className="subtle" aria-pressed={showHouseNames} onClick={()=>setShowHouseNames(show=>{view.current?.setHouseNames(!show);return !show;})}>{showHouseNames?'Hide house names':'Show house names'}</button>}
      {houses.length>0&&<label>Find house <select value={selectedHouse} onChange={e=>{setSelectedHouse(e.target.value);const house=houses[Number(e.target.value)];if(house)view.current?.focusHouse(house);}}><option value="">Choose a house</option>{houses.map((house,i)=><option key={i} value={i}>{String(house.label)}</option>)}</select></label>}
      <button type="button" className="subtle" onClick={()=>view.current?.flyIn()}>Fly in</button>
      {spots?.map(name=><button type="button" className="subtle" key={name} onClick={()=>view.current?.go(name)}>{name}</button>)}
      <button type="button" className="subtle" onClick={()=>view.current?.circle()}>Circle</button>
    </div>
    <small className="muted">Zoom in to see nearby house names (up to 12 at once). Drag to turn, scroll or pinch to zoom, right-drag or two fingers to move.</small>
  </Popup>;
}

const designsOf=(id:string)=>request<Record<string,unknown>>('/worlds/'+id+'/designs');
// Drawing a town in 3D holds up the page, so a card shows a saved picture until somebody asks for a new one.
const shipped:Record<string,string>={'built-in-isidro':isidroPicture,'built-in-barangay':barangayPicture};
// shortcut: a redrawn picture is kept in this browser only; store it with the world if other devices need it.
const pictureKey=(id:string)=>'wanderer.worldPicture.'+id;
const pictureOf=(id:string)=>{try{return localStorage.getItem(pictureKey(id))??shipped[id];}catch{return shipped[id];}};
/** The 3D worlds a story can be filmed in: a picture to choose each by, and a full-screen look around it. */
export function WorldPicker({chosen,onPick}:{chosen?:string;onPick:(id:string)=>void}){
  const [items,setItems]=useState<Item[]|null>(null),[fresh,setFresh]=useState<Record<string,string>>({}),[open,setOpen]=useState<Item|null>(null),{busy,error,act}=useAction();
  useEffect(()=>{void act('Loading worlds',async()=>setItems(await request<Item[]>('/worlds')));},[]);
  const redraw=(item:Item)=>void act('Drawing the picture of '+item.world.name,async()=>{
    const designs=await designsOf(item.id);await new Promise(done=>setTimeout(done,60));
    const url=worldPicture(item.world,designs);setFresh(v=>({...v,[item.id]:url}));
    try{localStorage.setItem(pictureKey(item.id),url);}catch{/* shown until the page is left */}
  });
  return <>
    {chosen&&<button type="button" className="subtle" onClick={()=>onPick('')}>Use each scene’s own setting</button>}
    <div className="world-picks" role="group" aria-label="3D world">{items?.map(item=>{const picture=fresh[item.id]??pictureOf(item.id);return <div className="world-pick" key={item.id}>
      <button type="button" className={'sample-tile'+(chosen===item.id?' on':'')} aria-pressed={chosen===item.id} onClick={()=>onPick(item.id)}>
        <span className="sample-cover">{picture?<img src={picture} alt="" width={480} height={270}/>:<small className="muted">No picture yet</small>}</span>
        {chosen===item.id&&<span className="world-check" aria-hidden="true">✓ Chosen</span>}
        <span className="sample-name">{item.world.name}</span>
      </button>
      <button type="button" className="world-redraw" disabled={!!busy} title="Draw the picture again from the world as it is now" aria-label={'Redraw the picture of '+item.world.name} onClick={()=>redraw(item)}><RefreshCw size={14} aria-hidden="true"/></button>
      <button type="button" className="subtle" disabled={!!busy} aria-label={'Open preview of '+item.world.name} onClick={()=>void act('Opening the world',async()=>setOpen({...item,designs:await designsOf(item.id)}))}>Open preview</button>
    </div>;})}</div>
    {busy&&<Progress label={busy}/>}{error&&<p className="message" role="alert">{error}</p>}
    {open&&<Viewer item={open} onClose={()=>setOpen(null)}/>}
  </>;
}

/** Picking what stands in a new town. Everything is chosen to begin with. */
function NewWorld({choices,busy,onClose,onCreate}:{choices:Choices;busy:boolean;onClose:()=>void;onCreate:(body:unknown)=>void}){
  const [name,setName]=useState(''),[time,setTime]=useState('night'),[off,setOff]=useState<string[]>([]);
  const chosen=(list:Choice[])=>list.map(c=>c.name).filter(n=>!off.includes(n));
  const boxes=(title:string,list:Choice[])=><fieldset><legend>{title}</legend><div className="inline" style={{flexWrap:'wrap'}}>{list.map(c=><label key={c.name}><input type="checkbox" checked={!off.includes(c.name)} onChange={()=>setOff(v=>v.includes(c.name)?v.filter(n=>n!==c.name):[...v,c.name])}/> {c.label}</label>)}</div></fieldset>;
  return <Popup title="New world" className="world-dialog" onClose={onClose}>
    <form onSubmit={e=>{e.preventDefault();onCreate({name,time,places:chosen(choices.places),vehicles:chosen(choices.vehicles)});}}>
      <label>Name <input required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
      <label>Time <select value={time} onChange={e=>setTime(e.target.value)}><option value="night">Night</option><option value="afternoon">Afternoon</option><option value="morning">Morning</option><option value="day">Day</option></select></label>
      {boxes('Buildings',choices.places)}{boxes('Vehicles',choices.vehicles)}
      <button type="submit" disabled={busy||!name.trim()}>Create world</button>
    </form>
  </Popup>;
}

export function Worlds(){
  const [items,setItems]=useState<Item[]|null>(null),[open,setOpen]=useState<Item|null>(null),{busy,error,act}=useAction(),[choices,setChoices]=useState<Choices|null>(null);
  const look=(item:Item)=>void act('Opening the world',async()=>setOpen({...item,designs:await request<Record<string,unknown>>('/worlds/'+item.id+'/designs')}));
  const load=()=>request<Item[]>('/worlds').then(setItems);
  useEffect(()=>{void act('Loading worlds',load);},[]);
  const change=(label:string,path:string,body?:unknown,method?:string)=>void act(label,async()=>{await request(path,body,method);await load();});
  return <section className="panel" aria-label="Story worlds">
    <div className="line"><h2>Story worlds</h2><small>{items?.length??0} saved</small></div>
    <p className="muted">A world is a whole town in 3D, built from the places saved in Assets. Choose a built-in world or make your own, then assign it in Creative Studio or Scene Production.</p>
    <button type="button" disabled={!!busy} onClick={()=>void act('Reading Assets',async()=>setChoices(await request<Choices>('/worlds/choices')))}>New world</button>
    {busy&&<p role="status">{busy}…</p>}{error&&<p className="message" role="alert">{error}</p>}
    <div className="cards">{items?.map(item=><article className="library-card" key={item.id}>
      <span className="tag">{item.builtIn?'Comes with WanderHub':'Yours'}</span><strong>{item.world.name}</strong><small>{about(item.world)}</small>
      <div className="inline" style={{flexWrap:'wrap'}}>
        <button type="button" disabled={!!busy} onClick={()=>look(item)}>Look around</button>
        <button type="button" className="subtle" disabled={!!busy} onClick={()=>change('Copying','/worlds',{from:item.id})}>Make a copy</button>
        {!item.builtIn&&<>
          <button type="button" className="subtle" disabled={!!busy} onClick={()=>{const name=window.prompt('New name',item.world.name);if(name?.trim())change('Renaming','/worlds/'+item.id,{name});}}>Rename</button>
          <button type="button" className="subtle" disabled={!!busy} onClick={()=>{if(window.confirm('Delete the world “'+item.world.name+'”?'))change('Deleting','/worlds/'+item.id,undefined,'DELETE');}}>Delete</button>
        </>}
      </div>
    </article>)}</div>
    {choices&&<NewWorld choices={choices} busy={!!busy} onClose={()=>setChoices(null)} onCreate={body=>void act('Creating the world',async()=>{await request('/worlds',body);setChoices(null);await load();})}/>}
    {open&&<Viewer item={open} onClose={()=>setOpen(null)}/>}
  </section>;
}
