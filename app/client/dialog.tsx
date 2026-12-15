import {useEffect,useRef} from 'react';
import type {ReactNode} from 'react';
import {X} from 'lucide-react';

/** The app's modal dialog. Closes with its × button or Escape. */
export function Dialog({title,close,children}:{title:string;close:()=>void;children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current; el?.showModal();return()=>el?.close();},[]);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault();close();}}>
    <div className="dialog-title"><h2 id="dialog-title">{title}</h2><button className="icon" aria-label="Close" onClick={close}><X/></button></div>
    {children}
  </dialog>;
}
