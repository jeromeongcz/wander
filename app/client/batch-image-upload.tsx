import {useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import {assignFiles,batchAcceptTypes,batchProblems,type BatchAssignment,type BatchFrame} from '../shared/batch-upload.ts';

/** Choose several pictures, check where each one goes, then upload them one at a time. A failed file does not stop the rest. */
export function BatchImageUploadDialog({frames,upload,close}:{frames:BatchFrame[];upload:(frameKey:string,file:File)=>Promise<unknown>;close:(uploadedCount:number)=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [files,setFiles]=useState<File[]>([]);
  const [overrides,setOverrides]=useState<Record<string,string>>({});
  const [results,setResults]=useState<Record<string,string>>({});
  const [running,setRunning]=useState(false);
  const [done,setDone]=useState(0);
  const assignments:BatchAssignment[]=useMemo(()=>{
    const base=assignFiles(files.map(file=>({name:file.name,type:file.type,size:file.size})),frames);
    return base.map((item,index)=>{const key=files[index]?.name+'#'+index;const picked=overrides[key];return picked?{...item,frameKey:picked,source:'manual' as const}:item;});
  },[files,frames,overrides]);
  const problems=batchProblems(assignments,frames);
  const labelOf=(key:string|null)=>frames.find(frame=>frame.key===key)?.label??'Choose a frame';
  function pick(list:FileList|null){
    if(!list)return;
    setFiles(Array.from(list));setOverrides({});setResults({});setDone(0);
  }
  async function start(){
    if(problems.length||running)return;
    setRunning(true);setResults({});setDone(0);
    let count=0;
    for(const [index,item] of assignments.entries()){
      const file=files[index];if(!file||!item.frameKey)continue;
      const key=file.name+'#'+index;
      setResults(current=>({...current,[key]:'Uploading…'}));
      try{await upload(item.frameKey,file);count++;setResults(current=>({...current,[key]:'Saved as a candidate'}));}
      catch(e){setResults(current=>({...current,[key]:(e as Error).message||'Upload failed'}));}
      setDone(index+1);
    }
    setRunning(false);
    close(count);
  }
  return createPortal(<dialog ref={ref} className="video-upload-dialog batch-upload-dialog" aria-labelledby="batch-upload-title" open onCancel={e=>{e.preventDefault();if(!running)close(0);}}>
    <div className="dialog-title"><h2 id="batch-upload-title">Upload Images to This Shot</h2><button type="button" className="icon" aria-label="Close" disabled={running} onClick={()=>close(0)}><X/></button></div>
    <div className="form dialog-form upload-dialog">
      <label>Choose images<input type="file" multiple accept={batchAcceptTypes.join(',')} disabled={running} onChange={e=>{pick(e.target.files);e.target.value='';}}/></label>
      <small className="dialog-meta">Name a file IMAGE-2 to put it in the second frame. Other files fill the frames still free, in the order chosen. Check each frame before uploading.</small>
      {files.length>0&&<ul className="batch-list" aria-label="Chosen images">{assignments.map((item,index)=>{
        const key=(files[index]?.name??'')+'#'+index;
        return <li key={key}>
          <span className="batch-name">{item.file.name}</span>
          <select aria-label={`Frame for ${item.file.name}`} value={item.frameKey??''} disabled={running} onChange={e=>setOverrides(current=>({...current,[key]:e.target.value}))}>
            <option value="">Choose a frame</option>{frames.map(frame=><option key={frame.key} value={frame.key}>{frame.label}</option>)}
          </select>
          <small className="batch-source">{item.source==='name'?'from name':item.source==='order'?'by order':item.source==='manual'?'chosen':''}</small>
          {results[key]&&<small role="status">{results[key]}</small>}
        </li>;
      })}</ul>}
      {problems.map(problem=><p key={problem.fileName+problem.message} role="alert" className="warn-text dialog-error">{problem.fileName}: {problem.message}</p>)}
      {running&&<p role="status">Uploading {done} of {files.length}…</p>}
    </div>
    <div className="dialog-actions">
      <button type="button" disabled={running} onClick={()=>close(0)}>Cancel</button>
      <button type="button" className="primary" disabled={!files.length||problems.length>0||running} onClick={()=>void start()}>Upload {files.length||''} {files.length===1?'image':'images'}</button>
    </div>
  </dialog>,document.body);
}
