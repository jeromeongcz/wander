/** Names for a shot's generated pictures: <project suffix>-scene1-shot1-img-2.png. */
export type ShotFileId={suffix:string;scene:number;shot:number};

/** The short project name used in filenames: the last part of the project's ID. */
export const projectSuffix=(projectId:string)=>projectId.split('-').pop()??projectId;
export const shotFileStem=({suffix,scene,shot}:ShotFileId)=>`${suffix}-scene${scene}-shot${shot}`;

/** Read the image number from a filename, and the shot it was made for when the name says. "IMAGE-2.png" gives the number only. */
export function parseFrameFileName(name:string):{number:number;shot:ShotFileId|null}|null{
  const full=/^([a-z0-9]+)-scene(\d+)-shot(\d+)-img[\s_-]*(\d+)/i.exec(name.trim());
  if(full)return {number:Number(full[4]),shot:{suffix:(full[1]??'').toLowerCase(),scene:Number(full[2]),shot:Number(full[3])}};
  const short=/^(?:image|img)[\s_-]*(\d+)/i.exec(name.trim());
  return short?{number:Number(short[1]),shot:null}:null;
}
