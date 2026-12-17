import {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CircleAlert,CircleCheck,Clock3,LoaderCircle,X} from 'lucide-react';
import {archiveProblem,assignFiles,batchAcceptTypes,batchProblems,SKIP,type BatchAssignment,type BatchFrame} from '../shared/batch-upload.ts';
import type {ShotFileId} from '../shared/shot-file-names.ts';
import {readZipImages} from '../shared/zip-read.ts';
import {approveUploaded,type UploadedPicture} from '../shared/approve-uploaded.ts';
import {request} from './api.ts';
import {Progress} from './progress.tsx';

const isZip=(file:File)=>/\.zip$/i.test(file.name)||file.type==='application/zip';

/** Where one picture has got to. Work in progress ends in an ellipsis; anything unexpected is a problem to read. */
function BatchState({text}:{text:string}){
  const state=text==='Waiting'?'waiting':text.endsWith('…')?'working':text==='Saved as a candidate'||text==='Approved'?'done':'failed';
  const Icon={waiting:Clock3,working:LoaderCircle,done:CircleCheck,failed:CircleAlert}[state];
  return <small className="batch-state" data-state={state} role="status"><Icon size={16} aria-hidden="true"/>{text}</small>;
}

/** Choose several pictures or a ZIP of them, check where each one goes, then upload them one at a time. A failed file does not stop the rest. */
export function BatchImageUploadDialog({frames,shot,scene,projectId=shot?.projectId??scene?.projectId,openingKey,openings,upload,close}:{frames:BatchFrame[];shot?:ShotFileId;
  /** A whole scene's frames, and each frame's own opening frame. */
  scene?:{projectId:string;scene:number};openings?:Record<string,string>;
  /** Needed to refuse another project's files; taken from `shot` when there is one. */
  projectId?:string;openingKey?:string;upload:(frameKey:string,file:File)=>Promise<unknown>;close:(uploadedCount:number,approvedCount:number)=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [files,setFiles]=useState<File[]>([]);
  const [overrides,setOverrides]=useState<Record<string,string>>({});
  const [results,setResults]=useState<Record<string,string>>({});
  const [running,setRunning]=useState(false);
  const [done,setDone]=useState(0);
  const [reading,setReading]=useState(false),[pickError,setPickError]=useState(''),[dragOver,setDragOver]=useState(false);
  // Set once an upload has run and left something to read, so the dialog stays until it is closed.
  const [saved,setSaved]=useState<{uploaded:number;approved:number}|null>(null);
  const [approving,setApproving]=useState<{done:number;total:number;label:string}|null>(null);
  // Modal, so it opens over the screen. A plain open dialog is placed at the far end of the page.
  useEffect(()=>{const el=ref.current;el?.showModal();return()=>el?.close();},[]);
  const referencesOnly=frames.every(frame=>frame.reference);
  const [previews,setPreviews]=useState<string[]>([]);
  useEffect(()=>{const urls=files.map(file=>URL.createObjectURL(file));setPreviews(urls);return()=>urls.forEach(url=>URL.revokeObjectURL(url));},[files]);
  const assignments:BatchAssignment[]=useMemo(()=>{
    const base=assignFiles(files.map(file=>({name:file.name,type:file.type,size:file.size})),frames,projectId);
    return base.map((item,index)=>{const key=files[index]?.name+'#'+index;const picked=overrides[key];return picked?{...item,frameKey:picked,source:'manual' as const,issue:undefined}:item;});
  },[files,frames,overrides,projectId]);
  const problems=batchProblems(assignments,frames,shot,scene);
  const sending=assignments.filter(item=>item.frameKey!==SKIP).length;
  const replacing=assignments.filter(item=>frames.some(frame=>frame.key===item.frameKey&&frame.approved)).length;
  const finish=()=>close(saved?.uploaded??0,saved?.approved??0);
  async function pick(chosen:File[]){
    if(!chosen.length||running||reading||saved!==null)return;
    setReading(true);setPickError('');setFiles([]);setOverrides({});setResults({});setDone(0);setSaved(null);
    try{
      const pictures:File[]=[];
      for(const file of chosen){
        const wrong=isZip(file)?archiveProblem(file.name,shot,projectId):null;
        if(wrong)throw new Error(wrong);
        if(isZip(file))pictures.push(...(await readZipImages(file)).map(image=>new File([image.bytes],image.name,{type:image.type})));
        else pictures.push(file);
      }
      setFiles(pictures);
    }catch(e){setPickError((e as Error).message);}
    finally{setReading(false);}
  }
  async function start(approve:boolean){
    if(problems.length||running)return;
    setRunning(true);setResults({});setDone(0);
    let count=0,failed=0,processed=0;
    const pictures:UploadedPicture[]=[],rows=new Map<string,string>();
    for(const [index,item] of assignments.entries()){
      const file=files[index];if(!file||!item.frameKey||item.frameKey===SKIP)continue;
      const key=file.name+'#'+index;
      setResults(current=>({...current,[key]:'Uploading…'}));
      try{
        // A frame upload answers with `id`, a reference upload with `resultId`.
        const saved=await upload(item.frameKey,file) as {id?:string;resultId?:string}|undefined;
        const id=saved?.id??saved?.resultId;
        if(id){pictures.push({key:item.frameKey,id});rows.set(item.frameKey,key);}
        count++;setResults(current=>({...current,[key]:'Saved as a candidate'}));
      }
      catch(e){failed++;setResults(current=>({...current,[key]:(e as Error).message||'Upload failed'}));}
      setDone(++processed);
    }
    let approved=0;
    if(approve&&pictures.length&&projectId){
      setApproving({done:0,total:1,label:'Approving the uploaded pictures…'});
      const report=(frameKey:string,text:string)=>setResults(current=>({...current,[rows.get(frameKey)!]:text}));
      const outcome=await approveUploaded(pictures,{projectId,openingKey,openings,request,report,progress:(done,total,label)=>setApproving({done,total,label})});
      approved=outcome.approved;failed+=outcome.failed;
      setApproving(null);
    }
    setRunning(false);
    if(failed)setSaved({uploaded:count,approved});else close(count,approved);
  }
  return createPortal(<dialog ref={ref} className="video-upload-dialog batch-upload-dialog unified-upload-dialog" aria-labelledby="batch-upload-title" onCancel={e=>{e.preventDefault();if(!running)finish();}}>
    <div className="dialog-title"><h2 id="batch-upload-title">{referencesOnly?'Upload References':scene?'Upload Scene Artwork':'Upload Images to This Shot'}</h2><button type="button" className="icon" aria-label="Close" disabled={running} onClick={finish}><X/></button></div>
    <div className="form dialog-form upload-dialog">
      <div className={'upload-dropzone'+(dragOver?' is-drag':'')} onDragOver={e=>{e.preventDefault();if(!running&&!reading&&saved===null)setDragOver(true);}} onDragLeave={()=>setDragOver(false)} onDrop={e=>{e.preventDefault();setDragOver(false);void pick(Array.from(e.dataTransfer.files));}}>
        <p>{files.length?files.length+' images selected':'Drag and drop images or a ZIP here'}</p>
        <label className="upload-browse"><input type="file" aria-label="Choose images or a ZIP" multiple accept={[...batchAcceptTypes,'.zip','application/zip'].join(',')} disabled={running||reading||saved!==null} onChange={e=>{const chosen=Array.from(e.target.files??[]);e.target.value='';void pick(chosen);}}/>Browse Files</label>
      </div>
      <small className="dialog-meta">{referencesOnly
        ?'A file goes to a reference by its assigned filename, or by the reference’s exact name. Upload saves candidates for you to review and leaves approved artwork in place.'
        :scene?'Each picture goes to the shot and frame its filename names, as the scene prompt names it. A picture named for one of the scene’s references goes to that reference. Upload saves candidates for you to review and leaves approved artwork in place.'
        :'A file named IMAGE-2, or ending img-2 as the shot prompt names it, goes to the second frame. A picture named for one of the shot’s references goes to that reference. Upload saves candidates for you to review and leaves approved artwork in place. Other files fill the frames still free, in the order chosen.'}</small>
      {reading&&<p role="status">Reading the ZIP…</p>}
      {pickError&&<p role="alert" className="warn-text dialog-error">{pickError}</p>}
      {saved!==null&&<p role="status">{saved.uploaded} of {files.length} uploaded{saved.approved?`, ${saved.approved} approved`:''}. See the reason beside each picture that failed.</p>}
      {files.length>0&&<ul className="batch-list" aria-label="Chosen images">{assignments.map((item,index)=>{
        const key=(files[index]?.name??'')+'#'+index;
        const problem=problems.find(other=>other.fileName===item.file.name);
        return <li key={key}>
          {previews[index]&&<img src={previews[index]} alt=""/>}
          <span className="batch-name">{item.file.name}</span>
          <select aria-label={`${referencesOnly?'Reference':'Frame'} for ${item.file.name}`} value={item.frameKey??''} disabled={running} onChange={e=>setOverrides(current=>({...current,[key]:e.target.value}))}>
            <option value="">{referencesOnly?'Choose a reference':'Choose a frame'}</option><option value={SKIP}>Do not upload</option>{frames.map(frame=><option key={frame.key} value={frame.key}>{frame.label}</option>)}
          </select>
          <small className={'batch-source'+(problem?' warn-text':'')}>{item.frameKey===SKIP?'Left out':problem?'Needs attention':item.source==='name'?'Ready · from name':item.source==='order'?'Ready · by order':'Ready · chosen'}</small>
          {results[key]?<BatchState text={results[key]!}/>:running&&item.frameKey&&item.frameKey!==SKIP&&<BatchState text="Waiting"/>}
        </li>;
      })}</ul>}
      {problems.map(problem=><p key={problem.fileName+problem.message} role="alert" className="warn-text dialog-error">{problem.fileName}: {problem.message}</p>)}
      {files.length>0&&saved===null&&<small className="dialog-meta">Upload &amp; Approve All requests approval for the uploaded candidates using the existing review and approval rules.{replacing>0?` ${replacing} of them ${replacing===1?'replaces an approved picture':'replace approved pictures'}.`:''}</small>}
    </div>
    <div className="dialog-actions">
      {/* Beside the buttons, which stay in view however far the list is scrolled. */}
      {running&&<div className="batch-progress">{approving
        ?<Progress label={approving.label} done={approving.done} total={approving.total}/>
        :<Progress label={`Uploading ${Math.min(done+1,sending)} of ${sending}…`} done={done} total={sending}/>}</div>}
      <button type="button" disabled={running} onClick={finish}>{saved===null?'Cancel':'Done'}</button>
      <button type="button" disabled={!sending||problems.length>0||running||saved!==null} onClick={()=>void start(false)}>Upload {sending||''} {sending===1?'image':'images'}</button>
      <button type="button" className="primary" disabled={!sending||problems.length>0||running||saved!==null} onClick={()=>void start(true)}>Upload &amp; Approve All</button>
    </div>
  </dialog>,document.body);
}
