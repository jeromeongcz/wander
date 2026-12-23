/** Inserts a person edited stay put when the scene is planned again; the new plan's inserts wait beside them for review. */
import {validateInserts} from '../../shared/stick/inserts.mjs';

const plain=({edited,...rest})=>rest;
/** Flags the inserts that differ from what the plan proposed (or were already flagged), so a later plan cannot overwrite them. */
export const markEdited=(inserts,planned)=>Array.isArray(inserts)?inserts.map((x,i)=>{
  const p=planned?.[i];
  return x?.edited||!p||JSON.stringify(plain(x))!==JSON.stringify(plain(p))?{...plain(x),edited:true}:plain(x);
}):inserts;

/** A shot whose plan changed after a hand edit: the edited inserts are kept if they still fit, and the new plan's inserts are offered as `insertReview`. */
export function keepEditedInserts(shot,saved){
  const mine=(saved?.inserts??[]).filter(x=>x.edited),proposed=shot.stage?.inserts??[];
  if(!mine.length)return shot;
  try{
    const kept=validateInserts(mine,{seconds:shot.seconds,title:shot.title});
    return {...shot,stage:{...shot.stage,inserts:kept},insertReview:{kept:true,proposed}};
  }catch(e){return {...shot,insertReview:{kept:false,reason:e.message,yours:mine,proposed}};}
}
