import {parseFrameFileName,suffixMatches,type ShotFileId} from './shot-file-names.ts';

/** A frame of the shot that a picture can be uploaded to. `keep` marks an approved frame: only a file that names it goes there. */
/** `match` marks a reference rather than a frame: only the file of that name goes to it, and it has no image number. */
export type BatchFrame={key:string;label:string;keep?:boolean;match?:string};
/** One chosen file, before it is matched. */
export type BatchFile={name:string;type:string;size:number};
export type BatchSource='name'|'order'|'manual';
export type BatchAssignment={file:BatchFile;frameKey:string|null;source:BatchSource|null};
export type BatchProblem={fileName:string;message:string};

export const batchAcceptTypes=['image/png','image/jpeg','image/webp'];
export const referenceMaxBytes=16*1024*1024;
export const batchMaxBytes=32*1024*1024;

/** The frame number (1-based) a filename asks for, or null. */
export const frameNumberFromName=(name:string)=>parseFrameFileName(name)?.number??null;

const stem=(name:string)=>name.replace(/\.[^.]*$/,'').replace(/\s*\(\d+\)$/,'').toLowerCase().replace(/[^a-z0-9]/g,'');

/** A file named for a reference goes to it, and a numbered file to its own frame or to none.
 *  Only other files fill the frames still free, in the order chosen. */
export function assignFiles(files:readonly BatchFile[],frames:readonly BatchFrame[]):BatchAssignment[]{
  const shots=frames.filter(frame=>!frame.match);
  const taken=new Set<string>();
  const byName=files.map(file=>{
    const named=frames.find(frame=>frame.match&&stem(frame.match)===stem(file.name));
    const number=named?null:frameNumberFromName(file.name);
    const frame=named??(number===null?undefined:shots[number-1]);
    if(frame&&!taken.has(frame.key)){taken.add(frame.key);return {file,frameKey:frame.key,source:'name' as const,claimed:true};}
    return {file,frameKey:null,source:null,claimed:number!==null||!!named};
  });
  const free=shots.filter(frame=>!taken.has(frame.key)&&!frame.keep).map(frame=>frame.key);
  let next=0;
  return byName.map(({claimed,...item})=>{
    if(item.frameKey||claimed)return item;
    const key=free[next++];
    return key?{file:item.file,frameKey:key,source:'order' as const}:item;
  });
}

/** A ZIP named for another shot or project is refused: the pictures inside a reference ZIP do not say where they belong. */
export function archiveProblem(name:string,shot?:ShotFileId):string|null{
  const named=/^([a-z0-9]{5,})-scene(\d+)-shot(\d+)/i.exec(name.trim());
  if(!shot||!named||suffixMatches(shot.projectId,named[1]!)&&Number(named[2])===shot.scene&&Number(named[3])===shot.shot)return null;
  return `${name} is named for scene ${named[2]} shot ${named[3]} of project ${named[1]}, not this shot.`;
}

/** Problems that block the upload. Each file that cannot be used is named. */
export function batchProblems(assignments:readonly BatchAssignment[],frames:readonly BatchFrame[],shot?:ShotFileId):BatchProblem[]{
  const problems:BatchProblem[]=[];
  const seen=new Map<string,string>();
  const labels=new Map(frames.map(frame=>[frame.key,frame.label]));
  for(const {file,frameKey} of assignments){
    if(!batchAcceptTypes.includes(file.type))problems.push({fileName:file.name,message:'Use a PNG, JPEG or WebP image.'});
    else if(file.size>batchMaxBytes)problems.push({fileName:file.name,message:'This image is over 32 MB.'});
    else if(file.size>referenceMaxBytes&&frames.some(frame=>frame.key===frameKey&&frame.match))problems.push({fileName:file.name,message:'A reference image must be 16 MB or less.'});
    const named=parseFrameFileName(file.name)?.shot;
    if(shot&&named&&(!suffixMatches(shot.projectId,named.suffix)||named.scene!==shot.scene||named.shot!==shot.shot))
      problems.push({fileName:file.name,message:`This picture is named for scene ${named.scene} shot ${named.shot} of project ${named.suffix}, not this shot.`});
    if(!frameKey){
      const number=frameNumberFromName(file.name);
      problems.push({fileName:file.name,message:number===null?'There is no frame left for this image. Remove it or choose a frame.'
        :number<1||number>frames.filter(frame=>!frame.match).length?`This shot has no image ${number}. Remove it or choose a frame.`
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
