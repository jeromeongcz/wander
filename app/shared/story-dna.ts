/** Story DNA: what the server and the screen share. */
export const dnaLimits={name:80,description:500,title:200,text:100_000,guidance:10_000,doNotCopy:60,references:100} as const;
export type DnaStatus='draft'|'processing'|'ready'|'needs-update'|'failed'|'archived';
export type DnaSummary={id:string;name:string;description:string;references:number;version:number|null;status:DnaStatus};
/** The only languages local transcription offers. */
export const dnaLanguages=['English','Filipino'] as const;
export type DnaLanguage=typeof dnaLanguages[number];
export type DnaMedia={kind:'video'|'audio';state:'queued'|'transcribing'|'ready'|'failed'|'cancelled';detail:string|null;language:DnaLanguage;duration:number;hasFile:boolean;lines:{start:number;text:string}[]};
export type DnaReference={id:string;title:string;text:string;original:string;edited:boolean;excluded:boolean;error:string|null;analyzed:boolean;media:DnaMedia|null};
export type DnaRevision={id:string;number:number;guidance:string;doNotCopy:string[];origin:'ai'|'edited'|'restored';created:number};
export type DnaProfile={id:string;name:string;description:string;status:DnaStatus;references:DnaReference[];revision:DnaRevision|null;revisions:DnaRevision[];
  job:{id:string;state:string;stage:string;detail:string|null;done:number;total:number}|null};
/** One pasted text or file may hold several stories under "## " headings. Offered as separate references; nothing is dropped. */
export function splitReferences(title:string,text:string):{title:string;text:string}[]{
  const parts=text.split(/^##[ \t]+(.+)$/m);
  if(parts.length<5)return [{title,text}];
  const found:{title:string;text:string}[]=[];
  for(let i=1;i<parts.length;i+=2)if(parts[i+1]!.trim())found.push({title:parts[i]!.trim(),text:parts[i+1]!.trim()});
  return found.length>1?found:[{title,text}];
}
