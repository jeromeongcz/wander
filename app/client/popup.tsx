import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import type {ReactNode} from 'react';

/** A modal popup for details that used to open inline. Closes with its × button or Escape. */
export function Popup({title,onClose,children,className=''}:{title:string;onClose:()=>void;children:ReactNode;className?:string}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    // The dialog is already out of the page when this cleanup runs, so the browser cannot return focus. Do it explicitly.
    const el=ref.current,opener=document.activeElement instanceof HTMLElement?document.activeElement:null;
    el?.showModal();
    return()=>{el?.close();if(opener?.isConnected)opener.focus({preventScroll:true});};
  },[]);
  return createPortal(<dialog ref={ref} className={'artwork-results popup '+className} aria-label={title} onCancel={e=>{e.preventDefault();if(e.target===e.currentTarget)onClose();}}>
    <div className="dialog-title"><h2>{title}</h2><button type="button" className="icon" aria-label="Close" onClick={onClose}><X/></button></div>
    <div className="artwork-results-body">{children}</div>
  </dialog>,document.body);
}

/** A picture that opens large when clicked. `children` draws it, small for the card and large for the popup. */
export function Enlarge({name,children}:{name:string;children:(large:boolean)=>ReactNode}){
  const [open,setOpen]=useState(false);
  return <><button type="button" className="ref-zoom" aria-label={'Enlarge '+name} onClick={()=>setOpen(true)}>{children(false)}</button>
    {open&&<Popup title={name} className="enlarged" onClose={()=>setOpen(false)}><div className="ref-large">{children(true)}</div></Popup>}</>;
}
