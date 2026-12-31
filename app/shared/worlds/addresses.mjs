/** Stable names for the shipped San Isidro layout. Names are stored on each item in the world data. */
const gems=['Diamond','Opal','Ruby','Sapphire','Emerald','Pearl','Topaz','Amethyst','Jade','Garnet','Onyx','Turquoise','Quartz','Amber','Aquamarine','Moonstone','Peridot','Citrine','Obsidian'];
const segmentDistance=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);};
const roadDistance=(house,road)=>{
  const points=road.points??(road.w>=road.d?[[road.x-road.w/2,road.z],[road.x+road.w/2,road.z]]:[[road.x,road.z-road.d/2],[road.x,road.z+road.d/2]]);
  return Math.min(...points.slice(1).map((p,i)=>segmentDistance(house.x,house.z,points[i],p)));
};
export function nameSanIsidro(world){
  const roads=world.items.filter(i=>i.type==='road');
  if(roads.length>gems.length)throw new Error('San Isidro needs more street names.');
  roads.forEach((road,i)=>{road.label=gems[i]+' Street';});
  const grouped=roads.map(()=>[]);
  for(const house of world.items.filter(i=>i.type==='house')){
    if(house.story){house.label=house.old?'Old House':'Green Story House';continue;}
    let best=0;for(let i=1;i<roads.length;i++)if(roadDistance(house,roads[i])<roadDistance(house,roads[best]))best=i;
    grouped[best].push(house);
  }
  grouped.forEach((houses,i)=>houses.sort((a,b)=>a.z-b.z||a.x-b.x).forEach((house,n)=>{house.label=gems[i]+' '+(n+1);house.street=roads[i].label;}));
  return world;
}
