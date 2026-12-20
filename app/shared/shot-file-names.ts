/** Names for a shot's generated pictures: <project suffix>-scene1-shot1-img-2.png. */
export type ShotFileId={projectId:string;scene:number;shot:number};
/** What a filename says about the shot it was made for. */
export type NamedShot={suffix:string;scene:number;shot:number};

const compact=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');
const SUFFIX_LENGTH=5;

/** The short project name used in filenames: the last five characters of the project's ID. It only names files; the app keeps using the whole ID. */
export const projectSuffix=(projectId:string)=>compact(projectId).slice(-SUFFIX_LENGTH);
export const shotFileStem=({projectId,scene,shot}:ShotFileId)=>`${projectSuffix(projectId)}-scene${scene}-shot${shot}`;

/** Reference bundles use a longer project identifier to distinguish downloads. */
export const referenceBundleFileName=({projectId,scene,shot}:ShotFileId)=>
  `${compact(projectId).slice(-12)}-scene${scene}-shot${shot}-references.zip`;

/** True for this project's short suffix, and for the longer endings of its ID that earlier prompts used. */
export const suffixMatches=(projectId:string,suffix:string)=>suffix.length>=SUFFIX_LENGTH&&compact(projectId).endsWith(suffix.toLowerCase());

/** Read the image number from a filename, and the shot it was made for when the name says. "IMAGE-2.png" gives the number only. */
export function parseFrameFileName(name:string):{number:number;shot:NamedShot|null}|null{
  const full=/^([a-z0-9]+)-scene(\d+)-shot(\d+)-img[\s_-]*(\d+)/i.exec(name.trim());
  if(full)return {number:Number(full[4]),shot:{suffix:(full[1]??'').toLowerCase(),scene:Number(full[2]),shot:Number(full[3])}};
  const short=/^(?:image|img)[\s_-]*(\d+)/i.exec(name.trim());
  return short?{number:Number(short[1]),shot:null}:null;
}
