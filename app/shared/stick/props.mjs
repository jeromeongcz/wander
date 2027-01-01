/** Shots sometimes name an object in words instead of a design. It gets the matching design, or a plain drawing. */
const shape=(type,color,points)=>({type,color,points,width:0,glow:false});
const oval=(color,x,y,rx,ry)=>shape('ellipse',color,[x,y,rx,ry]);
const egg=(x,y)=>[oval('#fffdf5',x,y,.3,.14),oval('#f2a93b',x+.03,y+.04,.11,.08)];
const builtIn={
  plate:text=>[oval('#f4f1ea',0,.14,.8,.16),oval('#dcd7cc',0,.17,.58,.09),...(/rice/.test(text)?[oval('#fffdf8',-.14,.3,.36,.17)]:[]),...(/egg/.test(text)?egg(.26,.28):[])],
  bowl:()=>[oval('#f4f1ea',0,.55,.62,.13),shape('polygon','#4f7f8f',[-.62,.55,.62,.55,.36,.05,-.36,.05])],
  cup:()=>[shape('rect','#c8704a',[-.25,0,.25,.6]),oval('#e6d3bd',0,.6,.25,.07)],
  egg:text=>(/two|eggs/.test(text)?[-.3,.3]:[0]).flatMap(x=>[oval('#f6e7cf',x,.24,.2,.25)])
};
const words={plate:/\bplates?\b/,bowl:/\bbowls?\b/,cup:/\b(cup|mug)/,egg:/\beggs?\b/};
const noun=name=>name.toLowerCase().split(/[^a-z]+/).filter(Boolean).at(-1)?.replace(/s$/,'');
const isPlace=model=>model.shapes.some(s=>s.type==='rect'&&Math.abs(s.points[2]-s.points[0])>=10);

/** Close-ups may name a design in words too. One that matches nothing is shown without a picture, not as an empty card. */
export function resolveInserts(inserts,models=[],props=[]){
  return (inserts??[]).map(o=>{
    if(o.preset==='phone'&&o.device){
      const prop=props.find(p=>(p.instance??p.model)===o.device),model=models.find(m=>m.id===prop?.model),
        body=model?.shapes?.find(s=>['rect','polygon'].includes(s.type)&&/^#[0-9a-f]{6}$/i.test(s.color));
      if(body)o={...o,frameColor:body.color};
    }
    if(!o.model||models.some(m=>m.id===o.model))return o;
    const id=resolveProps([{model:o.model}],models).props[0].model;
    if(models.some(m=>m.id===id))return {...o,model:id};
    const {model,...rest}=o;return rest;
  });
}
export function resolveProps(props,models=[]){
  const all=[...models],missing=[];
  const designs=models.filter(m=>noun(m.name??'')&&!isPlace(m));
  const out=props.map(p=>{
    if(models.some(m=>m.id===p.model))return p;
    const text=String(p.model).toLowerCase().replaceAll('_',' ');
    // Whatever is named first is what the object is; a design wins a tie with a plain drawing.
    const found=[...designs.map(m=>({at:text.search(new RegExp(`\\b${noun(m.name)}`)),id:m.id})),
      ...Object.entries(words).map(([kind,match])=>({at:text.search(match),kind}))].filter(f=>f.at>=0).sort((a,b)=>a.at-b.at)[0];
    if(!found){missing.push(p.model);return p}
    if(found.id)return {...p,model:found.id};
    const id=`app:${found.kind}:${text}`;
    if(!all.some(m=>m.id===id))all.push({id,name:found.kind,category:'object',shapes:builtIn[found.kind](text),parts:[],seats:[]});
    return {...p,model:id};
  });
  return {props:out,models:all,missing};
}
