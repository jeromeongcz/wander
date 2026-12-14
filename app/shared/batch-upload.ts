import {parseReferenceFileName,referenceSuffix,type ReferenceType} from './reference-request.ts';
import {referenceFileName} from './shot-references.ts';
import {parseFrameFileName,suffixMatches,type ShotFileId} from './shot-file-names.ts';

/** A shot frame or a reference that a picture can be uploaded to. `keep` marks an approved frame: only a file that names it goes there.
 *  `approved` says it already has an approved picture.
 *  `reference` marks a reference rather than a frame: only a file naming it goes to it, and it has no image number. */
export type BatchFrame={key:string;label:string;keep?:boolean;approved?:boolean;reference?:{id:string;type:ReferenceType;name:string};
  /** Set on a scene upload, where an image number alone does not say which shot it belongs to. */
  at?:{scene:number;shot:number;number:number}};
/** Why a file naming a reference could not be placed. */
export type NameIssue='ambiguous'|'other-project'|'unknown';
/** One chosen file, before it is matched. */
export type BatchFile={name:string;type:string;size:number};
export type BatchSource='name'|'order'|'manual';
export type BatchAssignment={file:BatchFile;frameKey:string|null;source:BatchSource|null;issue?:NameIssue};
/** Chosen by hand for a file that is not to be uploaded. */
export const SKIP='skip';
export type BatchProblem={fileName:string;message:string};

export const batchAcceptTypes=['image/png','image/jpeg','image/webp'];
export const referenceMaxBytes=16*1024*1024;
export const batchMaxBytes=32*1024*1024;

/** The frame number (1-based) a filename asks for, or null. */
export const frameNumberFromName=(name:string)=>parseFrameFileName(name)?.number??null;

const compact=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');
const stem=(name:string)=>compact(name.replace(/\.[^.]*$/,'').replace(/\s*\(\d+\)$/,''));

/** Which reference a filename is for: by the ID ending in a reference filename, or by the reference's plain name.
 *  Null when the name is not about a reference. It never picks between two that fit. */
export function matchReference(fileName:string,frames:readonly BatchFrame[],projectId?:string):BatchFrame|NameIssue|null{
  const targets=frames.filter(frame=>frame.reference);
  const parsed=parseReferenceFileName(fileName);
  if(parsed&&projectId&&!suffixMatches(projectId,parsed.project))return 'other-project';
  const fits=parsed?targets.filter(frame=>frame.reference!.type===parsed.type&&referenceSuffix(frame.reference!.id)===parsed.suffix)
    :targets.filter(frame=>stem(referenceFileName(frame.reference!.name))===stem(fileName));
  return fits.length===1?fits[0]!:fits.length?'ambiguous':parsed?'unknown':null;
}

/** A file naming a reference goes to it, and a numbered file to its own frame or to none.
 *  Only other files fill the shot frames still free, in the order chosen. */
export function assignFiles(files:readonly BatchFile[],frames:readonly BatchFrame[],projectId?:string):BatchAssignment[]{
  const shots=frames.filter(frame=>!frame.reference);
  const taken=new Set<string>();
  const byName=files.map(file=>{
    const named=matchReference(file.name,frames,projectId);
    if(typeof named==='string')return {file,frameKey:null,source:null,issue:named,claimed:true};
    const number=named?null:frameNumberFromName(file.name);
    const made=parseFrameFileName(file.name)?.shot;
    const frame=named??(number===null?undefined:shots.some(item=>item.at)
      ?made&&(!projectId||suffixMatches(projectId,made.suffix))?shots.find(item=>item.at?.scene===made.scene&&item.at.shot===made.shot&&item.at.number===number):undefined
      :shots[number-1]);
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
export function archiveProblem(name:string,shot?:ShotFileId,projectId=shot?.projectId):string|null{
  const named=/^([a-z0-9]{5,})-scene(\d+)-shot(\d+)/i.exec(name.trim());
  const set=/^([a-z0-9]{5,})-references\.zip$/i.exec(name.trim());
  if(set&&projectId&&!suffixMatches(projectId,set[1]!))return `${name} is named for project ${set[1]}, not this one.`;
  if(!shot||!named||suffixMatches(shot.projectId,named[1]!)&&Number(named[2])===shot.scene&&Number(named[3])===shot.shot)return null;
  return `${name} is named for scene ${named[2]} shot ${named[3]} of project ${named[1]}, not this shot.`;
}

/** Problems that block the upload. Each file that cannot be used is named. */
export function batchProblems(assignments:readonly BatchAssignment[],frames:readonly BatchFrame[],shot?:ShotFileId,scene?:{projectId:string;scene:number}):BatchProblem[]{
  const problems:BatchProblem[]=[];
  const seen=new Map<string,string>();
  const labels=new Map(frames.map(frame=>[frame.key,frame.label]));
  const referencesOnly=frames.every(frame=>frame.reference);
  for(const {file,frameKey,issue} of assignments){
    if(frameKey===SKIP)continue;
    if(!batchAcceptTypes.includes(file.type))problems.push({fileName:file.name,message:'Use a PNG, JPEG or WebP image.'});
    else if(file.size>batchMaxBytes)problems.push({fileName:file.name,message:'This image is over 32 MB.'});
    else if(file.size>referenceMaxBytes&&frames.some(frame=>frame.key===frameKey&&frame.reference))problems.push({fileName:file.name,message:'A reference image must be 16 MB or less.'});
    const named=parseFrameFileName(file.name)?.shot;
    if(shot&&named&&(!suffixMatches(shot.projectId,named.suffix)||named.scene!==shot.scene||named.shot!==shot.shot))
      problems.push({fileName:file.name,message:`This picture is named for scene ${named.scene} shot ${named.shot} of project ${named.suffix}, not this shot.`});
    if(scene&&named&&(!suffixMatches(scene.projectId,named.suffix)||named.scene!==scene.scene))
      problems.push({fileName:file.name,message:`This picture is named for scene ${named.scene} of project ${named.suffix}, not this scene.`});
    if(!frameKey&&scene&&!issue&&frameNumberFromName(file.name)!==null){
      problems.push({fileName:file.name,message:named?'No frame here has this name, or another file already has it. Choose a frame or leave it out.':'This name does not say which shot it is for. Choose a frame.'});
      continue;
    }
    if(!frameKey&&(issue||referencesOnly)){
      problems.push({fileName:file.name,message:issue==='ambiguous'?'Several references fit this name. Choose one.'
        :issue==='other-project'?'This picture is named for another project.'
        :issue==='unknown'?'No reference here matches this name. Choose one or leave it out.'
        :'Not matched to a reference. Choose one or leave it out.'});
      continue;
    }
    if(!frameKey){
      const number=frameNumberFromName(file.name);
      problems.push({fileName:file.name,message:number===null?'There is no frame left for this image. Remove it or choose a frame.'
        :number<1||number>frames.filter(frame=>!frame.reference).length?`This shot has no image ${number}. Remove it or choose a frame.`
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
