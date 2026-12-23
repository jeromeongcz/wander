/** Weather and the like in the 3D world: fog changes the haze, the rest are a fixed number of points moved by a formula of time. No randomness: the same time gives the same frame. */
export const drawn3d=['rain','snow','fog','smoke','wind','fire','embers','clouds'];
const fract=v=>v-Math.floor(v);
const hash=(i,k)=>fract(Math.sin(i*127.1+k*311.7)*43758.5453);
const spec={rain:{n:420,color:'#c9dcee',size:.07,fall:14},snow:{n:380,color:'#ffffff',size:.13,fall:1.6},wind:{n:90,color:'#e8f2f4',size:.06,fall:0},
  smoke:{n:120,color:'#8c8c96',size:.34,fall:-.9},fire:{n:70,color:'#ff9a3c',size:.18,fall:-2.2},embers:{n:90,color:'#ffb040',size:.07,fall:-1.4}};
export const fogFor=effect=>effect==='fog'?{near:6,far:30}:effect==='clouds'?{near:20,far:60}:null;
export function particlesFor(effect){
  const s=spec[effect];if(!s)return null;
  const box={x:[-12,14],y:[0,10],z:[-8,9]};
  return {key:effect,count:s.n,color:s.color,size:s.size,positions:(t,out)=>{
    for(let i=0;i<s.n;i++){
      const a=hash(i,1),b=hash(i,2),c=hash(i,3),sway=Math.sin(t*1.3+i)*(effect==='snow'?.35:effect==='wind'?0:.15);
      let x=box.x[0]+a*(box.x[1]-box.x[0]),y=box.y[0]+b*(box.y[1]-box.y[0]),z=box.z[0]+c*(box.z[1]-box.z[0]);
      if(effect==='wind'){x=box.x[0]+fract(a+t*.35+i*.013)*(box.x[1]-box.x[0]);y=.6+b*4;}
      else if(s.fall>0)y=box.y[1]-fract(b+t*s.fall/10)*(box.y[1]-box.y[0]);
      else if(effect==='smoke'||effect==='fire'||effect==='embers'){const u=fract(b+t*(.2+hash(i,4)*.2));y=.2+u*(effect==='smoke'?9:4);x=(effect==='smoke'?3:-2)+(a-.5)*(effect==='smoke'?1+u*3:2)+(effect==='smoke'?u*2:0);z=1+(c-.5)*2;}
      out[i*3]=x+sway;out[i*3+1]=y;out[i*3+2]=z;
    }
  }};
}
