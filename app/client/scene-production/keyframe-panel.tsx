import {armCopy} from '../copy-text.ts';
import {Copy,Eye,History,Image as ImageIcon,MoreHorizontal,Upload} from 'lucide-react';
import {useEffect,useState} from 'react';
import {Popup} from '../popup.tsx';
import {StyleLine} from '../style-line.tsx';
import {frameVideos} from '../api.ts';
import {frameKind,promptOptions} from './frame-actions.tsx';
import {KeyframePreview} from './keyframe-preview.tsx';
import type {ShotPreviewState} from '../shot-preview.tsx';
import type {Frame,Use} from './production-types.ts';
import type {Production} from './use-production.ts';

export type KeyItem=Omit<ShotPreviewState,'seek'>&{seek?:number;row:Frame;use:Use;label:string;shotTitle:string};
export type KeyGroup={id:string;scene:string;name:string;items:KeyItem[]};
type Menu={item:KeyItem;kind:'prompt'|'upload'|'more'};

const coveredByVideo=(item:KeyItem)=>!!item.row.covered;
const approved=(item:KeyItem)=>!coveredByVideo(item)&&item.approved;
const missing=(item:KeyItem)=>!coveredByVideo(item)&&(!item.row.lifecycle.hasArtwork||item.row.lifecycle.status==='outdated');
function counts(items:KeyItem[]){
  const covered=items.filter(coveredByVideo).length,lacking=items.filter(missing).length;
  return [`${items.length} ${items.length===1?'frame':'frames'}`,`${items.filter(approved).length} approved`,
    covered?`${covered} covered by video`:'',lacking?`${lacking} missing or outdated`:''].filter(Boolean).join(' · ');
}

/** Frames with no picture can still hold an uploaded video that has not been used yet. */
function useVideoOnly(production:Production,items:KeyItem[]){
  const {project,videoRefresh}=production;
  const wanted=items.filter(item=>!item.src&&!coveredByVideo(item)&&frameKind(production,item.row)).map(item=>frameKind(production,item.row)+':'+item.row.fingerprint);
  const key=[...new Set(wanted)].join('|'),version=JSON.stringify(videoRefresh);
  const [found,setFound]=useState<Set<string>>(()=>new Set());
  useEffect(()=>{
    let live=true;
    for(const target of key?key.split('|'):[]){
      const [kind,fingerprint]=target.split(':') as ['opening'|'keyframe',string];
      void frameVideos(project.id,fingerprint,kind).then(list=>{if(live&&list.some(video=>video.state!=='discarded'))setFound(prior=>new Set(prior).add(fingerprint));}).catch(()=>{});
    }
    return()=>{live=false;};
  },[project.id,key,version]);
  return found;
}

/** The compact keyframe list beside the preview, used by Scene Keyframes and Scene Editor alike. */
export function KeyframePanel({production,groups,listName,single=false,onSeek,onPopup}:{production:Production;groups:KeyGroup[];listName:string;single?:boolean;onSeek:(at:number)=>void;onPopup:(open:boolean)=>void}){
  const {project,sheet,busy,upload,viewPrompt,setImageDialogFor,setVideoDialogFor,openVersionHistory}=production;
  const items=groups.flatMap(group=>group.items);
  const videoOnly=useVideoOnly(production,items);
  const [viewing,setViewing]=useState(''),[menu,setMenu]=useState<Menu|null>(null);
  useEffect(()=>onPopup(!!viewing||!!menu),[viewing,menu]);
  const locked=busy||!!upload;
  const prompt=(item:KeyItem)=>{
    const options=promptOptions(frameKind(production,item.row));
    if(options.length>1)setMenu({item,kind:'prompt'});else{armCopy();setMenu(null);void viewPrompt(item.label,item.row.fingerprint,'image');}
  };
  const addFile=(item:KeyItem)=>{
    if(frameKind(production,item.row))setMenu({item,kind:'upload'});else{setMenu(null);setImageDialogFor(item.row.fingerprint);}
  };
  const history=(item:KeyItem)=>{setMenu(null);openVersionHistory(item.row,item.use,item.label);};
  const row=(item:KeyItem)=>{
    const media=!!item.src||coveredByVideo(item)||videoOnly.has(item.row.fingerprint),ok=item.approved||coveredByVideo(item);
    return <div className="keyframe-row">
      <button type="button" className="shot-state-link" title={item.seek===undefined?'Not in the prepared preview':'Show in the preview'} disabled={item.seek===undefined} onClick={()=>onSeek(item.seek!)}>
        {item.src?<img src={item.src} alt="" loading="lazy"/>:<ImageIcon size={20} aria-hidden="true"/>}
        <span><span className="shot-state-name"><strong>{item.title}</strong><small>{item.at}s</small></span>{item.src&&<StyleLine compact meta={item.meta} selected={sheet?.renderingStyle}/>}</span>
      </button>
      <span className={'vi-pill '+(ok?'approved':'locked')} title={item.status}>{item.status}</span>
      <span className="keyframe-actions">
        <button type="button" data-action="preview" aria-label={'Preview '+item.label} title={media?'Preview':'No picture or video yet'} disabled={!media} onClick={()=>setViewing(item.key)}><Eye size={16} aria-hidden="true"/></button>
        <button type="button" data-action="prompt" aria-label={'Copy prompt for '+item.label} title="Copy prompt" disabled={locked} onClick={()=>prompt(item)}><Copy size={16} aria-hidden="true"/></button>
        <button type="button" data-action="upload" aria-label={'Upload for '+item.label} title="Upload" disabled={locked} onClick={()=>addFile(item)}><Upload size={16} aria-hidden="true"/></button>
        <button type="button" data-action="history" aria-label={'Version history for '+item.label} title="Version history" onClick={()=>history(item)}><History size={16} aria-hidden="true"/></button>
        <button type="button" data-action="more" aria-label={'More actions for '+item.label} title="More actions" onClick={()=>setMenu({item,kind:'more'})}><MoreHorizontal size={16} aria-hidden="true"/></button>
      </span>
    </div>;
  };
  const list=(group:KeyGroup)=>group.items.map(item=><li key={item.key}>{row(item)}</li>);
  const covered=items.filter(coveredByVideo).length;
  return <div className="shot-keyframes">
    <details className="keyframe-panel" open>
      <summary><h4>{single&&covered===items.length?'Video coverage':'Keyframes'}</h4><span>{items.filter(approved).length} of {items.length} approved</span></summary>
      {single?<>
        <label className="shot-artwork-progress">{covered===items.length?`Entire-shot video active · ${covered}/${items.length} states covered`:`${items.filter(approved).length}/${items.length} images approved${covered?` · ${covered} covered by video`:''}`}
          <progress max={items.length} value={items.filter(approved).length+covered}/></label>
        {covered<items.length&&<p>{items.filter(item=>!coveredByVideo(item)&&item.row.lifecycle.hasArtwork).length} with a picture · {items.filter(item=>!coveredByVideo(item)&&!item.row.lifecycle.hasArtwork).length} missing</p>}
        <ol className="keyframe-list" aria-label={listName}>{list(groups[0]!)}</ol>
      </>:<ol className="keyframe-list" aria-label={listName}>{groups.map(group=><li className="keyframe-group" key={group.id}>
        {group.scene&&<strong className="scene-group-name">{group.scene}</strong>}
        <strong className="scene-shot-name">{group.name}</strong><span className="keyframe-group-counts">{counts(group.items)}</span>
        <ol>{list(group)}</ol>
      </li>)}</ol>}
    </details>
    {viewing&&<KeyframePreview production={production} items={items} at={viewing} change={setViewing}/>}
    {menu&&<Popup className="keyframe-menu" title={(menu.kind==='prompt'?'Copy prompt':menu.kind==='upload'?'Upload':'Actions')+' · '+menu.item.label} onClose={()=>setMenu(null)}>
      {menu.kind==='prompt'&&promptOptions(frameKind(production,menu.item.row)).map(option=><button type="button" key={option.label} disabled={locked} onClick={()=>{armCopy();const item=menu.item;setMenu(null);void viewPrompt(item.label,item.row.fingerprint,option.kind,option.coverage);}}>{option.label}</button>)}
      {menu.kind==='upload'&&<>
        <button type="button" disabled={locked} onClick={()=>{setMenu(null);setImageDialogFor(menu.item.row.fingerprint);}}>Upload Image</button>
        <button type="button" disabled={locked} onClick={()=>{setMenu(null);setVideoDialogFor(menu.item.row.fingerprint);}}>Upload Video</button>
      </>}
      {menu.kind==='more'&&<>
        <button type="button" disabled={locked} onClick={()=>prompt(menu.item)}>Copy Prompt</button>
        <button type="button" disabled={locked} onClick={()=>addFile(menu.item)}>Upload</button>
        <button type="button" onClick={()=>history(menu.item)}>Version history</button>
      </>}
    </Popup>}
  </div>;
}
