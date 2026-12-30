/** Several of one small thing, such as "Four plates" or "Apat na plato": drawn as one, then the prop repeats it along the table. Data only. */
const NUMBERS={one:1,a:1,an:1,two:2,dalawang:2,three:3,tatlong:3,four:4,apat:4,five:5,limang:5,six:6,anim:6};
// The one drawn thing, its size in stage units, and how far apart the copies stand.
const kinds=[[/plate|plato|pinggan/i,{shapes:[{type:'ellipse',color:'#f4f1ea',points:[-.25,0,.25,.16],width:0,glow:false},{type:'ellipse',color:'#dcd7cc',points:[-.17,.03,.17,.13],width:0,glow:false}],spacing:.3}],
  [/glass|baso|\bcups?\b|\bmugs?\b|tasa/i,{shapes:[{type:'rect',color:'#c8704a',points:[-.08,0,.08,.3],width:0,glow:false}],spacing:.2}],
  [/spoon|kutsara/i,{shapes:[{type:'rect',color:'#c0c0c8',points:[-.03,0,.03,.4],width:0,glow:false}],spacing:.12}]];
/** The number and the kind of thing a name such as "Four plates" names, or null. */
export function countOf(name=''){
  const m=/^\s*(one|two|three|four|five|six|dalawang|tatlong|apat|limang|anim|a|an|\d+)\s+(?:na\s+)?([a-z]+)/i.exec(name);
  if(!m)return null;
  const word=m[1].toLowerCase(),n=/^\d+$/.test(word)?Number(word):NUMBERS[word],kind=kinds.find(([re])=>re.test(m[2]))?.[1];
  return n>1&&kind?{n,...kind}:null;
}
/** Each counted design becomes one drawn thing, and its prop that many copies in a row. A prop that is held stays one thing. */
export function countedThings(things){
  const models=[...(things.models??[])],extra=[];
  const props=(things.props??[]).map(p=>{
    const model=models.find(m=>m.id===p.model),c=countOf(model?.name??'');
    if(!c)return p;
    const id=model.id+'-one';if(!extra.some(m=>m.id===id))extra.push({...model,id,name:model.name.replace(/^\s*\S+\s+(na\s+)?/i,''),shapes:c.shapes});
    return {...p,model:id,repeat:c.n,toX:p.x+(p.holder?0:c.spacing*(c.n-1)*(p.scale??1))};
  });
  return {...things,models:[...models,...extra],props};
}
