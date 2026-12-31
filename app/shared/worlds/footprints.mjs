/** What each takes up on the ground, so grass stays off it. */
export const footprints={carabao:[3,2],haystack:[3,3],scarecrow:[1,1],well:[2,2],farmer:[1,1],chickens:[3,3],footbridge:[5,3],barn:[7,6],crossing:[4,6],folk:[3,3],goal:[1,4],church:[14,15],market:[15,11],hall:[14,10],school:[22,24],clinic:[9,7],police:[6,5],fire:[9,8],terminal:[20,13],busstop:[5,3],shed:[9,5],gas:[11,8],gazebo:[6,6],flag:[2,2],playground:[9,7],chapel:[8,11],lookout:[8,8],cemetery:[19,13],hut:[7,7],bridge:[5,19]};

/** A smooth line through a few points, as many close points; rivers and winding roads follow it. */
export function curve(points,step=2){
  const out=[];
  for(let i=0;i<points.length-1;i++){
    const [a,b,c,d]=[points[Math.max(0,i-1)],points[i],points[i+1],points[Math.min(points.length-1,i+2)]],n=Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/step));
    for(let k=0;k<n;k++){const t=k/n;out.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)));}
  }
  out.push([...points.at(-1)]);return out;
}
