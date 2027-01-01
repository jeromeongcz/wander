import {localPoint} from './room-layout.mjs';

/** Coordinates shared by the world meshes and story placement. */
export function outdoorFeatures(world){
  const out=[];
  for(const [index,it] of (world?.items??[]).entries()){
    const root='outdoor-'+index;
    const add=(key,label,kind,x,z,y,extra={})=>{
      const [wx,wz]=localPoint(it,x,z);
      out.push({id:root+'/'+key,label,kind,x:wx,z:wz,y,...extra});
    };
    if(it.type==='civic'&&it.kind==='market'){
      for(let i=0;i<5;i++){
        const x=-5+i*2.5;
        for(const [j,dx] of [-.75,-.45,-.15,.15,.45,.75].entries())
          add('counter/'+i+'/'+j,'Market counter '+(i+1)+' · '+(j+1),'surface',x+dx,3.2,1.24,{surface:'market-counter'});
        for(let k=0;k<12;k++){
          const fx=x-.75+(k%6)*.3,fz=3.2+Math.floor(k/6)*.35;
          add('fruit/'+i+'/'+k,'Market fruit '+(i+1)+' · '+(k+1),'provided',fx,fz,1.1,{provided:'fruit',approach:localPoint(it,fx,4.5)});
        }
      }
    }
    if(it.type==='stall'){
      for(const [j,dx] of [-.8,-.4,0,.4,.8].entries())
        add('counter/'+j,'Stall counter · '+(j+1),'surface',dx,0,1.16,{surface:'market-counter'});
    }
    if(it.type==='civic'&&it.kind==='terminal'){
      for(let i=0;i<5;i++)add('bench/'+i,'Terminal bench '+(i+1),'seat',-7+i*3.5,-4.6,.55,{approach:localPoint(it,-7+i*3.5,-3.6)});
    }
    if(it.type==='civic'&&it.kind==='busstop')
      add('bench/0','Bus stop bench','seat',0,-.45,.6,{approach:localPoint(it,0,.55)});
  }
  return out;
}
export function outdoorAt(world,spot){
  if(!world||!spot)return [];
  const kinds={market:'market',terminal:'terminal',church:'church'};
  const index=spot.outdoorIndex??(kinds[spot.key]?world.items.findIndex(i=>i.type==='civic'&&i.kind===kinds[spot.key]):-1);
  if(index<0)return [];
  return outdoorFeatures(world).filter(f=>f.id.startsWith('outdoor-'+index+'/'));
}
export function providedMatches(kind,name){
  return (kind==='plate'?/\b(plate|plato|pinggan)\b/i:kind==='fruit'?/\b(fruit|orange|apple|mango|banana|grape|prutas|kahel)\b/i:/$a/).test(name);
}
