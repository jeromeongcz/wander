/** One reference picture a shot needs, as the shot popup lists it. */
/** `prompt` is set only for a reference that has no saved reference prompt of its own, such as the opening frame. */
export type ShotReference={id:string;name:string;kind:'opening'|'character'|'object'|'background';prompt?:string;ready:boolean;status:string;assetId:string|null;file:string};
type Member={kind:string;name:string};
type Saved={id:string;kind:string;name:string;chosen_asset_id:string|null;referenceStatus?:string;referenceStale?:boolean;chosenMime?:string|null};

const STATUS:Record<string,string>={approved:'Approved',review:'Needs review',outdated:'Outdated',missing:'Missing',failed:'Failed'};
const key=(member:Member)=>member.kind+':'+member.name.trim().toLowerCase();

/** The filename a reference downloads as, so the prompt can name the same file. */
export function referenceFileName(name:string,mime?:string|null){
  const extension=mime?.includes('jpeg')?'jpg':mime?.includes('webp')?'webp':'png';
  return (name.replace(/[^a-z0-9_-]+/gi,'-').replace(/^-|-$/g,'')||'reference')+'.'+extension;
}

/** The shot's own opening picture, listed with its references. Frame pictures are always stored as PNG. */
export function openingReference(assetId:string,approved:boolean,prompt:string):ShotReference{
  return {id:'opening-frame',name:'Opening Frame',kind:'opening',ready:approved,status:approved?'Approved':'Not approved',assetId,file:referenceFileName('Opening Frame'),prompt};
}

/** The reference pictures for a shot's cast (its characters, objects and place), in that order. A member with no saved reference is left out. */
export function shotReferences(cast:readonly Member[],saved:readonly Saved[]):ShotReference[]{
  const rows=new Map(saved.map(row=>[key(row),row]));
  // Two members with the same name would download as one file and could not be told apart in the prompt.
  const used=new Set<string>();
  const unique=(file:string)=>{let next=file;for(let n=2;used.has(next.toLowerCase());n++)next=file.replace(/(\.[^.]+)$/,`-${n}$1`);used.add(next.toLowerCase());return next;};
  return cast.flatMap(member=>{
    const row=rows.get(key(member));
    if(!row)return [];
    const stage=row.referenceStale?'outdated':row.referenceStatus??(row.chosen_asset_id?'review':'missing');
    const kind:ShotReference['kind']=member.kind==='character'?'character':member.kind==='background'?'background':'object';
    return [{id:row.id,name:row.name,kind,ready:stage==='approved'&&!!row.chosen_asset_id,status:STATUS[stage]??stage,assetId:row.chosen_asset_id,file:unique(referenceFileName(row.name,row.chosenMime))}];
  });
}
