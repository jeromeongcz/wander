/** Read the pictures out of a ZIP in the browser: stored or deflated entries, no other library. */
export type ZipImage={name:string;type:'image/png'|'image/jpeg'|'image/webp';bytes:Uint8Array<ArrayBuffer>};

const unreadable=()=>new Error('This is not a readable ZIP file.');

function imageType(bytes:Uint8Array):ZipImage['type']|null{
  const at=(offset:number,values:number[])=>values.every((value,index)=>bytes[offset+index]===value);
  if(at(0,[0x89,0x50,0x4e,0x47]))return 'image/png';
  if(at(0,[0xff,0xd8,0xff]))return 'image/jpeg';
  if(at(0,[0x52,0x49,0x46,0x46])&&at(8,[0x57,0x45,0x42,0x50]))return 'image/webp';
  return null;
}

/** Unpacking stops as soon as an entry passes the limit, so a small ZIP cannot fill memory. */
async function inflate(data:Uint8Array<ArrayBuffer>,limit:number,name:string){
  const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts:Uint8Array[]=[];let size=0;
  for(;;){
    const {done,value}=await reader.read();if(done)break;
    size+=value.length;if(size>limit){await reader.cancel();throw tooBig(name,limit);}
    parts.push(value);
  }
  const out=new Uint8Array(size);let offset=0;for(const part of parts){out.set(part,offset);offset+=part.length;}
  return out;
}
const tooBig=(name:string,limit:number)=>new Error(`${name} is over the ${Math.round(limit/1024/1024)} MB limit.`);

export async function readZipImages(zip:Blob,{maxFileBytes=32*1024*1024,maxImages=100,maxZipBytes=256*1024*1024}={}):Promise<ZipImage[]>{
  if(zip.size>maxZipBytes)throw new Error(`Choose a ZIP under ${Math.round(maxZipBytes/1024/1024)} MB.`);
  const buffer=await zip.arrayBuffer(),view=new DataView(buffer),text=new TextDecoder();
  let end=buffer.byteLength-22;
  while(end>=0&&view.getUint32(end,true)!==0x06054b50)end--;
  if(end<0)throw unreadable();
  const count=view.getUint16(end+10,true);let at=view.getUint32(end+16,true);
  const images:ZipImage[]=[];
  for(let index=0;index<count;index++){
    if(at+46>buffer.byteLength||view.getUint32(at,true)!==0x02014b50)throw unreadable();
    const flags=view.getUint16(at+8,true),method=view.getUint16(at+10,true),packed=view.getUint32(at+20,true),size=view.getUint32(at+24,true);
    const nameLength=view.getUint16(at+28,true),local=view.getUint32(at+42,true);
    const path=text.decode(new Uint8Array(buffer,at+46,nameLength));
    at+=46+nameLength+view.getUint16(at+30,true)+view.getUint16(at+32,true);
    const name=path.split('/').pop()??'';
    if(!/\.(png|jpe?g|webp)$/i.test(name)||name.startsWith('.')||path.startsWith('__MACOSX/'))continue;
    if(flags&1)throw new Error('This ZIP is password protected. Upload one without a password.');
    if(method!==0&&method!==8)throw new Error(`${name} uses a compression this app cannot read.`);
    if(size>maxFileBytes)throw tooBig(name,maxFileBytes);
    if(images.length>=maxImages)throw new Error(`This ZIP has more than ${maxImages} pictures.`);
    if(local+30>buffer.byteLength)throw unreadable();
    const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
    if(start+packed>buffer.byteLength)throw unreadable();
    const data=new Uint8Array(buffer.slice(start,start+packed));
    const bytes=method===8?await inflate(data,maxFileBytes,name):data;
    const type=imageType(bytes);if(!type)continue;
    const extension=type==='image/jpeg'?'jpg':type.slice(6);
    images.push({name:name.replace(/\.[^.]+$/,'')+'.'+extension,type,bytes});
  }
  if(!images.length)throw new Error('This ZIP has no PNG, JPEG or WebP pictures.');
  return images.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
}
