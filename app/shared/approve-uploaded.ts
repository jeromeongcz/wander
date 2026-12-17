/** Approve pictures that were just uploaded: the references, then the opening frame, then the keyframes.
 *  Each goes through the same prepare and approve requests as the buttons on its card. A failed picture does not stop the rest,
 *  except that keyframes wait when the opening frame sent with them was not approved. */
export type UploadedPicture={key:string;id:string};
export type ApproveOptions={projectId:string;openingKey?:string;
  /** For pictures of several shots: each frame's own opening frame. */
  openings?:Readonly<Record<string,string>>;
  request:<T>(path:string,body?:unknown)=>Promise<T>;
  report:(key:string,text:string)=>void;
  /** One step per reference approval, and two per frame: prepared, then approved. */
  progress?:(done:number,total:number,label:string)=>void;
  wait?:()=>Promise<unknown>};
type Job={id:string;state:string;detail?:string|null;done?:number|null};

const reason=(error:unknown)=>(error as Error)?.message||'Not approved';
/** What the server says when every picture was already prepared. A retried approval carries on from there. */
export const nothingToPrepare='No generated frames in this scope need preparation.';

export async function approveUploaded(pictures:readonly UploadedPicture[],{projectId,openingKey,openings,request,report,progress=()=>{},wait=()=>new Promise(resolve=>setTimeout(resolve,500))}:ApproveOptions){
  let approved=0,failed=0;
  const done=(key:string)=>{approved++;report(key,'Approved');};
  const fail=(key:string,text:string)=>{failed++;report(key,'Saved, not approved: '+text);};
  const references=pictures.filter(item=>item.key.startsWith('ref:'));
  const openingOf=(key:string)=>openings?.[key]??openingKey;
  const isOpening=(key:string)=>openingOf(key)===key;
  const frames=pictures.filter(item=>!item.key.startsWith('ref:')).sort((a,b)=>Number(isOpening(b.key))-Number(isOpening(a.key)));
  const total=references.length+frames.length*2,count=references.length+frames.length;
  const approving=(steps:number,n:number)=>progress(steps,total,`Approving ${n} of ${count}…`);
  for(const [index,{key,id}] of references.entries()){
    approving(index,index+1);
    report(key,'Approving…');
    try{await request('/asset-list/'+key.slice(4)+'/approve',{resultId:id});done(key);}
    catch(error){fail(key,reason(error));}
  }
  const finished=()=>{progress(total,total,`Approved ${approved} of ${count}`);return {approved,failed};};
  if(!frames.length)return finished();
  const preparing=(ready:number)=>progress(references.length+ready,total,`Preparing ${Math.min(ready+1,frames.length)} of ${frames.length}…`);
  const base='/projects/'+projectId+'/sequences';
  for(const {key} of frames)report(key,'Preparing…');
  preparing(0);
  try{
    const {id}=await request<{id:string}>(base+'/prepare',{selections:frames.map(item=>({fingerprint:item.key,candidateId:item.id}))});
    // A picture that failed to prepare is refused by its own approval below.
    for(let tries=0;;tries++){
      const job=(await request<{jobs:Job[]}>('/state')).jobs.find(item=>item.id===id);
      if(job&&job.state!=='running'&&job.state!=='queued')break;
      if(job)preparing(Math.min(job.done??0,frames.length));
      if(tries>=600)throw new Error('Preparation is taking too long. See Jobs, then approve on the frame’s card.');
      await wait();
    }
  }catch(error){
    // The server has nothing left to prepare when an earlier attempt already did: carry on to approval.
    if(!reason(error).includes(nothingToPrepare)){for(const {key} of frames)fail(key,reason(error));return finished();}
  }
  for(const {key} of frames)report(key,'Waiting');
  const missed=new Set<string>();
  for(const [index,{key,id}] of frames.entries()){
    approving(references.length+frames.length+index,references.length+index+1);
    if(missed.has(openingOf(key)??'')){fail(key,'the opening frame was not approved.');continue;}
    report(key,'Approving…');
    try{
      const result=await request<{approved:number}>(base+'/approve-frames',{fingerprint:key,candidateId:id});
      if(!result.approved)throw new Error('Not approved. Review it on the frame’s card.');
      done(key);
    }catch(error){fail(key,reason(error));if(isOpening(key))missed.add(key);}
  }
  return finished();
}
