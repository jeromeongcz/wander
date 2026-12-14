import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { ImageError } from './png.mjs';

/** PNG decoding and encoding for 8-bit images. */
const samples={0:1,2:3,4:2,6:4};

export function decodePng(buffer){
  let at=8,header=null;const data=[];
  while(at+12<=buffer.length){
    const length=buffer.readUInt32BE(at),type=buffer.toString('latin1',at+4,at+8),body=buffer.subarray(at+8,at+8+length);
    if(type==='IHDR')header={width:body.readUInt32BE(0),height:body.readUInt32BE(4),depth:body[8],color:body[9]};
    else if(type==='IDAT')data.push(body);
    else if(type==='IEND')break;
    at+=12+length;
  }
  if(!header)throw new ImageError('The PNG header is missing.');
  const {width,height,depth,color}=header;
  if(depth!==8||!(color in samples))throw new ImageError('Only 8-bit RGB or RGBA images can have their background removed.');
  const bpp=samples[color],row=width*bpp;
  const raw=inflateSync(Buffer.concat(data));
  const out=Buffer.alloc(row*height);
  for(let y=0;y<height;y++){
    const filter=raw[y*(row+1)],src=y*(row+1)+1,dst=y*row;
    for(let x=0;x<row;x++){
      const v=raw[src+x],a=x>=bpp?out[dst+x-bpp]:0,b=y?out[dst-row+x]:0,c=x>=bpp&&y?out[dst-row+x-bpp]:0;
      let p=0;
      if(filter===1)p=a;else if(filter===2)p=b;else if(filter===3)p=(a+b)>>1;
      else if(filter===4){const q=a+b-c,pa=Math.abs(q-a),pb=Math.abs(q-b),pc=Math.abs(q-c);p=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
      out[dst+x]=(v+p)&255;
    }
  }
  const rgba=Buffer.alloc(width*height*4);
  for(let i=0;i<width*height;i++){
    const s=i*bpp,d=i*4;
    if(color===0||color===4){rgba[d]=rgba[d+1]=rgba[d+2]=out[s];rgba[d+3]=color===4?out[s+1]:255;}
    else{rgba[d]=out[s];rgba[d+1]=out[s+1];rgba[d+2]=out[s+2];rgba[d+3]=color===6?out[s+3]:255;}
  }
  return {width,height,rgba};
}

export function encodePng({width,height,rgba}){
  const row=width*4,raw=Buffer.alloc((row+1)*height);
  for(let y=0;y<height;y++)rgba.copy(raw,y*(row+1)+1,y*row,(y+1)*row);
  const chunk=(type,body)=>{
    const head=Buffer.alloc(8);head.writeUInt32BE(body.length,0);head.write(type,4,'latin1');
    const tail=Buffer.alloc(4);tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4),body])),0);
    return Buffer.concat([head,body,tail]);
  };
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width,0);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=6;
  return Buffer.concat([Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw,{level:6})),chunk('IEND',Buffer.alloc(0))]);
}
