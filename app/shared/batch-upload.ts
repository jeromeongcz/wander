import {parseFrameFileName,suffixMatches,type ShotFileId} from './shot-file-names.ts';

/** A frame of the shot that a picture can be uploaded to. `keep` marks an approved frame: only a file that names it goes there. */
export type BatchFrame={key:string;label:string;keep?:boolean};
/** One chosen file, before it is matched. */
export type BatchFile={name:string;type:string;size:number};
export type BatchSource='name'|'order'|'manual';
export type BatchAssignment={file:BatchFile;frameKey:string|null;source:BatchSource|null};
export type BatchProblem={fileName:string;message:string};

export const batchAcceptTypes=['image/png','image/jpeg','image/webp'];
export const batchMaxBytes=32*1024*1024;

/** The frame number (1-based) a filename asks for, or null. */
export const frameNumberFromName=(name:string)=>parseFrameFileName(name)?.number??null;

/** A numbered file goes to its own frame or to none. Only files without a number fill the frames still free, in the order chosen. */
export function assignFiles(files:readonly BatchFile[],frames:readonly BatchFrame[]):BatchAssignment[]{
  const taken=new Set<string>();
  const byName=files.map(file=>{
    const number=frameNumberFromName(file.name);
    const frame=number===null?undefined:frames[number-1];
    if(frame&&!taken.has(frame.key)){taken.add(frame.key);return {file,frameKey:frame.key,source:'name' as const,number};}
    return {file,frameKey:null,source:null,number};
  });
  const free=frames.filter(frame=>!taken.has(frame.key)&&!frame.keep).map(frame=>frame.key);
  let next=0;
  return byName.map(({number,...item})=>{
    if(item.frameKey||number!==null)return item;
    const key=free[next++];
    return key?{file:item.file,frameKey:key,source:'order' as const}:item;
  });
}

/** Problems that block the upload. Each file that cannot be used is named. */
export function batchProblems(assignments:readonly BatchAssignment[],frames:readonly BatchFrame[],shot?:ShotFileId):BatchProblem[]{
  const problems:BatchProblem[]=[];
  const seen=new Map<string,string>();
  const labels=new Map(frames.map(frame=>[frame.key,frame.label]));
  for(const {file,frameKey} of assignments){
    if(!batchAcceptTypes.includes(file.type))problems.push({fileName:file.name,message:'Use a PNG, JPEG or WebP image.'});
    else if(file.size>batchMaxBytes)problems.push({fileName:file.name,message:'This image is over 32 MB.'});
    const named=parseFrameFileName(file.name)?.shot;
    if(shot&&named&&(!suffixMatches(shot.projectId,named.suffix)||named.scene!==shot.scene||named.shot!==shot.shot))
      problems.push({fileName:file.name,message:`This picture is named for scene ${named.scene} shot ${named.shot} of project ${named.suffix}, not this shot.`});
    if(!frameKey){
      const number=frameNumberFromName(file.name);
      problems.push({fileName:file.name,message:number===null?'There is no frame left for this image. Remove it or choose a frame.'
        :number<1||number>frames.length?`This shot has no image ${number}. Remove it or choose a frame.`
        :`Another picture is already named image ${number}. Remove one or choose a frame.`});
      continue;
    }
    if(!labels.has(frameKey)){problems.push({fileName:file.name,message:'That frame is not in this shot.'});continue;}
    const other=seen.get(frameKey);
    if(other)problems.push({fileName:file.name,message:`Two images go to ${labels.get(frameKey)}. Choose a different frame for one of them.`});
    else seen.set(frameKey,file.name);
  }
  return problems;
}
