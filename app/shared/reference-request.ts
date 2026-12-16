/** One builder for reference generation requests, used by the References section and by the entire-shot prompt. */
import {projectSuffix} from './shot-file-names.ts';

export type ReferenceType='environment'|'character'|'object'|'face';
/** `prompt` is the reference's saved reference prompt; it is never written here. */
export type ReferenceRequest={id:string;name:string;type:ReferenceType;file:string;prompt:string;aspectRatio?:string;dependencies?:string};

const compact=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');
const slug=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'reference';

export const referenceType=(row:{kind:string;face_of?:string|null}):ReferenceType=>row.face_of?'face':row.kind==='background'?'environment':row.kind==='character'?'character':'object';
/** The last five characters of the reference's ID keep two references with one name apart. */
export const referenceSuffix=(id:string)=>compact(id).slice(-5);

/** <project>-ref-<type>-<name>-<reference>.png */
export const referenceRequestFile=(projectId:string,reference:{id:string;name:string;type:ReferenceType})=>
  `${projectSuffix(projectId)}-ref-${reference.type}-${slug(reference.name)}-${referenceSuffix(reference.id)}.png`;

export function parseReferenceFileName(name:string):{project:string;type:ReferenceType;suffix:string}|null{
  const match=/^([a-z0-9]{5,})-ref-(environment|character|object|face)-.*-([a-z0-9]{1,5})(?:\s*\(\d+\))?\.[a-z]+$/i.exec(name.trim());
  return match?{project:match[1]!.toLowerCase(),type:match[2]!.toLowerCase() as ReferenceType,suffix:match[3]!.toLowerCase()}:null;
}

export function referenceBlock(item:ReferenceRequest,index:number):string[]{
  return [`REFERENCE ${index+1} — ${item.name.replace(/\s+/g,' ').trim()}`,`Reference type: ${item.type}`,`Reference identifier: ${item.id}`,`Filename: ${item.file}`,
    ...(item.aspectRatio?[`Aspect ratio: ${item.aspectRatio}`]:[]),'Generation instructions:',item.prompt.trim(),'Dependencies:',item.dependencies?.trim()||'None.'];
}

export type ReferenceSetOptions={projectId:string;projectName?:string;aspectRatio?:string;renderingStyle?:string;artisticDirection?:string;approved?:readonly {file:string;name:string;type:ReferenceType}[]};
export const REFERENCE_PROMPT_TITLE='Reference Artwork — Interactive Sequential Generation';

const clean=(value?:string)=>(value??'').replace(/\s+/g,' ').trim();
const list=(items:string[])=>items.map(item=>'- '+item);

/** The prompt for making references on their own, from saved data only. Empty when nothing is requested. */
export function referenceSetPrompt(requests:readonly ReferenceRequest[],options:ReferenceSetOptions):string{
  if(!requests.length)return '';
  const set=(value?:string)=>clean(value)||'Not set in the project';
  const zip=`${projectSuffix(options.projectId)}-references.zip`;
  const approved=options.approved??[];
  const sections:[string,readonly string[]][]=[
    ['Project Settings',[`Project: ${set(options.projectName)}`,`Project suffix: ${projectSuffix(options.projectId)}`,`Aspect ratio: ${clean(options.aspectRatio)||clean(requests.find(item=>item.aspectRatio)?.aspectRatio)||'Not set in the project'}`,`Rendering style: ${set(options.renderingStyle)}`,`Requested references: ${requests.length}`]],
    ['Artistic Direction',[set(options.artisticDirection)]],
    ['Reference Requirements',['Existing approved references:',...(approved.length?approved.map(item=>`- ${item.file} — ${clean(item.name)} (${item.type} reference)`):['None.']),'',
      'Reuse relevant approved references to maintain appearance and identity consistency.',
      'Do not regenerate existing approved references unless explicitly included in the generation requests.',
      ...(approved.length?['If a relevant approved reference is not attached, ask me for it.']:[])]],
    ['Reference Generation Requests',[...requests.flatMap((item,index)=>[...(index?['']:[]),...referenceBlock(item,index)]),'',
      'Follow each request\'s assigned filename, reference type, description, composition, aspect ratio, and visual requirements.',
      'Generate only the current requested reference.','Generate exactly one standalone image per operation.',
      'Do not combine multiple reference requests into a collage, grid, or contact sheet.']],
    ['Interactive Execution',['After generating each reference:','',...list(['Display the generated image.','Identify its reference name, type, and assigned filename.','Briefly report noticeable issues.','Stop and wait for my command.']),'',
      'Recognize:','',...list([
        'NEXT / MOVE ON / 👍 — Accept and generate the next reference. If this is the final reference, accept it and export the ZIP.',
        'ACCEPT — Accept without advancing.','RETRY / 👎 — Regenerate the current reference.','CORRECT: [instructions] — Correct the current reference.',
        'STATUS — Report accepted and remaining references.','EXPORT — Package accepted references into the ZIP.']),'',
      'Never advance or retry automatically.','Never regenerate accepted references without authorization.','Use previously accepted references as consistency anchors where relevant.']],
    ['Visual Continuity Rules',['Keep one character, place or object identical across every picture it appears in.',
      'Keep lighting, color palette and rendering style consistent across the set.','Preserve authored character identities, costumes, accessories, environmental designs, object appearances, and project artistic direction.',
      'Follow each reference\'s required composition, aspect ratio, and background requirements.',
      'Do not introduce unrelated characters, objects, text, borders, or watermarks.']],
    ['Output Specifications',['Generate one standalone image per requested reference.','Use each request\'s exact assigned filename.','Preserve generated dimensions and required transparency settings.',
      'Package accepted references into:',zip,'Include only accepted requested reference images.','Exclude rejected candidates and unrelated assets.','Provide the ZIP download link when packaging is supported.']],
    ['Begin Execution',['Generate the first requested reference only.','Display the result and wait for my command.','Begin now.']],
  ];
  return [REFERENCE_PROMPT_TITLE,'Generate the supplied reference images individually according to their authored instructions and project artistic direction.','',
    ...sections.flatMap(([title,lines])=>[title,...lines,''])].join('\n').trimEnd()+'\n';
}
