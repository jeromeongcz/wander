/** Approve pictures that were just uploaded: the references, then the opening frame, then the keyframes.
 *  Each goes through the same prepare and approve requests as the buttons on its card. A failed picture does not stop the rest,
 *  except that keyframes wait when the opening frame sent with them was not approved. */
export type UploadedPicture={key:string;id:string};
export type ApproveOptions={projectId:string;openingKey?:string;
  request:<T>(path:string,body?:unknown)=>Promise<T>;
  report:(key:string,text:string)=>void;
  wait?:()=>Promise<unknown>};
type Job={id:string;state:string;detail?:string|null};

const reason=(error:unknown)=>(error as Error)?.message||'Not approved';

export async function approveUploaded(pictures:readonly UploadedPicture[],{projectId,openingKey,request,report,wait=()=>new Promise(resolve=>setTimeout(resolve,500))}:ApproveOptions){
  let approved=0,failed=0;
  const done=(key:string)=>{approved++;report(key,'Approved');};
  const fail=(key:string,text:string)=>{failed++;report(key,'Saved, not approved: '+text);};
  for(const {key,id} of pictures.filter(item=>item.key.startsWith('ref:'))){
    report(key,'Approving…');
    try{await request('/asset-list/'+key.slice(4)+'/approve',{resultId:id});done(key);}
    catch(error){fail(key,reason(error));}
  }
  const frames=pictures.filter(item=>!item.key.startsWith('ref:')).sort((a,b)=>Number(b.key===openingKey)-Number(a.key===openingKey));
  if(!frames.length)return {approved,failed};
  const base='/projects/'+projectId+'/sequences';
  for(const {key} of frames)report(key,'Preparing…');
  try{
    const {id}=await request<{id:string}>(base+'/prepare',{selections:frames.map(item=>({fingerprint:item.key,candidateId:item.id}))});
    // A picture that failed to prepare is refused by its own approval below.
    for(let tries=0;;tries++){
      const job=(await request<{jobs:Job[]}>('/state')).jobs.find(item=>item.id===id);
      if(job&&job.state!=='running'&&job.state!=='queued')break;
      if(tries>=600)throw new Error('Preparation is taking too long. See Jobs, then approve on the frame’s card.');
      await wait();
    }
  }catch(error){for(const {key} of frames)fail(key,reason(error));return {approved,failed};}
  let openingMissed=false;
  for(const {key,id} of frames){
    if(openingMissed){fail(key,'the opening frame was not approved.');continue;}
    report(key,'Approving…');
    try{
      const result=await request<{approved:number}>(base+'/approve-frames',{fingerprint:key,candidateId:id});
      if(!result.approved)throw new Error('Not approved. Review it on the frame’s card.');
      done(key);
    }catch(error){fail(key,reason(error));openingMissed=key===openingKey;}
  }
  return {approved,failed};
}
