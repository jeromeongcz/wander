/** A small uncompressed ZIP writer for downloading several pictures at once. */
export type ZipFile={name:string;bytes:Uint8Array<ArrayBuffer>};
const crcTable=(()=>{const table=new Uint32Array(256);for(let n=0;n<256;n++){let value=n;for(let bit=0;bit<8;bit++)value=value&1?0xedb88320^(value>>>1):value>>>1;table[n]=value>>>0;}return table;})();
function crc32(bytes:Uint8Array){let value=0xffffffff;for(const byte of bytes)value=(crcTable[(value^byte)&255]??0)^(value>>>8);return (value^0xffffffff)>>>0;}
export function zipFiles(files:ZipFile[]){
 const encoder=new TextEncoder(),parts:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0;
 const header=(signature:number,size:number)=>{const out=new Uint8Array(size),view=new DataView(out.buffer);view.setUint32(0,signature,true);return {out,view};};
 for(const file of files){
  const name=encoder.encode(file.name),crc=crc32(file.bytes),{out:local,view:lv}=header(0x04034b50,30);
  lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);lv.setUint32(14,crc,true);lv.setUint32(18,file.bytes.length,true);lv.setUint32(22,file.bytes.length,true);lv.setUint16(26,name.length,true);
  parts.push(local,name,file.bytes);
  const {out:directory,view:dv}=header(0x02014b50,46);dv.setUint16(4,20,true);dv.setUint16(6,20,true);dv.setUint16(8,0x0800,true);dv.setUint16(10,0,true);dv.setUint32(16,crc,true);dv.setUint32(20,file.bytes.length,true);dv.setUint32(24,file.bytes.length,true);dv.setUint16(28,name.length,true);dv.setUint32(42,offset,true);
  central.push(directory,name);offset+=local.length+name.length+file.bytes.length;
 }
 const centralBytes=central.reduce((size,part)=>size+part.length,0),{out:end,view:ev}=header(0x06054b50,22);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralBytes,true);ev.setUint32(16,offset,true);
 const blobParts=[...parts,...central,end].map(part=>part.buffer.slice(part.byteOffset,part.byteOffset+part.byteLength) as ArrayBuffer);
 return new Blob(blobParts,{type:'application/zip'});
}
