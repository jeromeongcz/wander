/** What an AI design draws on somebody's top: stripes, a picture or letters. In the design a top is x -0.5 to 0.5 and y 0 to 0.8.
 * Its first shape is the cloth. A neck, sleeves and what is worn below are not a print. */
export function printsOf(design,top){
  if(!design.print||!top)return [];
  return design.torso.slice(design.torso.indexOf(top)+1).filter(({type,points:p,color})=>{
    if(color===design.skin)return false;
    const xs=type==='ellipse'?[p[0]]:p.filter((_,i)=>i%2===0),ys=type==='ellipse'?[p[1]]:p.filter((_,i)=>i%2),mid=v=>(Math.min(...v)+Math.max(...v))/2;
    return Math.abs(mid(xs))<=.45&&mid(ys)>.04&&mid(ys)<.78;
  });
}
