import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync,crc32} from 'node:zlib';
import {readZipImages} from '../app/shared/zip-read.ts';
import {zipFiles} from '../app/client/zip.ts';

const PNG=Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1,2,3]);
const JPG=Buffer.from([0xff,0xd8,0xff,0xe0,4,5,6]);
const bytes=buffer=>new Uint8Array(buffer);

/** A ZIP with compressed entries, as ChatGPT and Finder write them. */
function deflated(entries){
  const parts=[],central=[];let offset=0;
  for(const [name,data] of entries){
    const label=Buffer.from(name),packed=deflateRawSync(data),local=Buffer.alloc(30),directory=Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);local.writeUInt16LE(8,8);local.writeUInt32LE(crc32(data),14);local.writeUInt32LE(packed.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(label.length,26);
    directory.writeUInt32LE(0x02014b50);directory.writeUInt16LE(8,10);directory.writeUInt32LE(packed.length,20);directory.writeUInt32LE(data.length,24);directory.writeUInt16LE(label.length,28);directory.writeUInt32LE(offset,42);
    parts.push(local,label,packed);central.push(directory,label);offset+=30+label.length+packed.length;
  }
  const size=central.reduce((n,part)=>n+part.length,0),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(size,12);end.writeUInt32LE(offset,16);
  return new Blob([...parts,...central,end]);
}

test('a compressed ZIP gives its pictures in number order, typed by content, skipping everything else',async()=>{
  const zip=deflated([['shot/IMAGE-10.png',PNG],['shot/IMAGE-2.png',JPG],['shot/notes.txt',Buffer.from('hi')],['__MACOSX/shot/._IMAGE-2.png',PNG],['shot/.hidden.png',PNG]]);
  const files=await readZipImages(zip);
  assert.deepEqual(files.map(file=>[file.name,file.type]),[['IMAGE-2.jpg','image/jpeg'],['IMAGE-10.png','image/png']]);
  assert.deepEqual(files[0].bytes,bytes(JPG));
});

test('an uncompressed ZIP, like the one this app writes, reads back',async()=>{
  const files=await readZipImages(zipFiles([{name:'IMAGE-1.png',bytes:bytes(PNG)}]));
  assert.deepEqual(files[0],{name:'IMAGE-1.png',type:'image/png',bytes:bytes(PNG)});
});

test('a file that is not a ZIP, a ZIP with no pictures and an oversized picture are refused in words',async()=>{
  await assert.rejects(readZipImages(new Blob(['nope'])),/not a readable ZIP/);
  await assert.rejects(readZipImages(deflated([['a.txt',Buffer.from('x')]])),/no PNG, JPEG or WebP/);
  await assert.rejects(readZipImages(deflated([['IMAGE-1.png',Buffer.concat([PNG,Buffer.alloc(200)])]]),{maxFileBytes:100}),/IMAGE-1.png is over/);
});
