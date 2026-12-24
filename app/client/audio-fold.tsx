import type {ReactNode} from 'react';
import {Music} from 'lucide-react';

/** One saved voice as a row that opens on a tap, like the files in Assets. Elsewhere, where the voices are worked on, it stays open. */
export function AudioFold({folded,name,pills,className,children}:{folded:boolean;name:string;pills:ReactNode;className?:string;children:ReactNode}){
  if(!folded)return <>{className&&<div className={className}><strong>{name}</strong>{pills}</div>}{children}</>;
  return <details className="audio-entry"><summary className="audio-entry-head"><i className="audio-group-icon" aria-hidden="true"><Music size={17}/></i><strong>{name}</strong>{pills}</summary>{children}</details>;
}
