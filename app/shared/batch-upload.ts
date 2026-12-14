/** A frame of the shot that a picture can be uploaded to. */
export type BatchFrame={key:string;label:string};
/** One chosen file, before it is matched. */
export type BatchFile={name:string;type:string;size:number};
export type BatchSource='name'|'order'|'manual';
export type BatchAssignment={file:BatchFile;frameKey:string|null;source:BatchSource|null};
export type BatchProblem={fileName:string;message:string};

export const batchAcceptTypes=['image/png','image/jpeg','image/webp'];
export const batchMaxBytes=32*1024*1024;

/** "IMAGE-2.png" or "image 2 - name.jpg" means the second frame of the shot (1-based). */
export function frameNumberFromName(name:string):number|null{
  const match=/^image[\s_-]*(\d+)/i.exec(name.trim());
  return match?Number(match[1]):null;
}

/** Match each file by its number first; files without a usable number fill the frames still free, in the order chosen. */
export function assignFiles(files:readonly BatchFile[],frames:readonly BatchFrame[]):BatchAssignment[]{
  const taken=new Set<string>();
  const byName=files.map(file=>{
    const n=frameNumberFromName(file.name);
    const frame=n!==null?frames[n-1]:undefined;
    if(frame&&!taken.has(frame.key)){taken.add(frame.key);return {file,frameKey:frame.key,source:'name' as const};}
    return {file,frameKey:null,source:null};
  });
  const free=frames.filter(frame=>!taken.has(frame.key)).map(frame=>frame.key);
  let next=0;
  return byName.map(item=>{
    if(item.frameKey)return item;
    const key=free[next++];
    return key?{file:item.file,frameKey:key,source:'order' as const}:item;
  });
}

/** Problems that block the upload. Each file that cannot be used is named. */
export function batchProblems(assignments:readonly BatchAssignment[],frames:readonly BatchFrame[]):BatchProblem[]{
  const problems:BatchProblem[]=[];
  const seen=new Map<string,string>();
  const labels=new Map(frames.map(frame=>[frame.key,frame.label]));
  for(const {file,frameKey} of assignments){
    if(!batchAcceptTypes.includes(file.type))problems.push({fileName:file.name,message:'Use a PNG, JPEG or WebP image.'});
    else if(file.size>batchMaxBytes)problems.push({fileName:file.name,message:'This image is over 32 MB.'});
    if(!frameKey){problems.push({fileName:file.name,message:'There is no frame left for this image. Remove it or choose a frame.'});continue;}
    if(!labels.has(frameKey)){problems.push({fileName:file.name,message:'That frame is not in this shot.'});continue;}
    const other=seen.get(frameKey);
    if(other)problems.push({fileName:file.name,message:`Two images go to ${labels.get(frameKey)}. Choose a different frame for one of them.`});
    else seen.set(frameKey,file.name);
  }
  return problems;
}
