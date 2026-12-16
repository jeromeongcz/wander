import {open, mkdir, lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, join} from 'node:path';
import {validateManifest, portablePath, TransferError} from './package.mjs';
const MAGIC=Buffer.from('WHUBPK1\n'), MAX_HEADER=32*1024**2;
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
async function exact(handle,length,position){const b=Buffer.alloc(length);let at=0;while(at<length){const r=await handle.read(b,at,length-at,position+at);if(!r.bytesRead)throw new TransferError(422,'Package is incomplete.');at+=r.bytesRead;}return b;}
export async function copyChecked(input,output,{signal,onBytes=()=>{}}={}){
  const before=await lstat(input);if(!before.isFile()||before.isSymbolicLink())throw new TransferError(422,'Only regular content files can travel in a package.');
  const src=await open(input,constants.O_RDONLY|(constants.O_NOFOLLOW??0));let dst;
  try{
    const opened=await src.stat();if(opened.ino!==before.ino||opened.dev!==before.dev)throw new TransferError(409,'Content changed during transfer.');
    await mkdir(dirname(output),{recursive:true,mode:0o700});dst=await open(output,'wx',0o600);
    const hash=createHash('sha256'),buf=Buffer.alloc(1024**2);let count=0;
    for(;;){signal?.throwIfAborted();const {bytesRead}=await src.read(buf,0,buf.length,null);if(!bytesRead)break;const chunk=buf.subarray(0,bytesRead);hash.update(chunk);await dst.writeFile(chunk);count+=bytesRead;onBytes(bytesRead);}
    const after=await src.stat();if(after.size!==opened.size||after.mtimeMs!==opened.mtimeMs||count!==opened.size)throw new TransferError(409,'Content changed during transfer.');
    await dst.sync();return {bytes:count,sha256:hash.digest('hex')};
  }finally{await src.close();await dst?.close();}
}
export async function writePackage(file,manifest,root,{signal,onBytes=()=>{}}={}){
  validateManifest(manifest);const header=Buffer.from(JSON.stringify(manifest));if(header.length>MAX_HEADER)throw new TransferError(413,'Package manifest is too large.');
  const output=await open(file,'wx',0o600);
  try{
    const len=Buffer.alloc(4);len.writeUInt32BE(header.length);await output.writeFile(Buffer.concat([MAGIC,len,header]));
    for(const entry of manifest.files){signal?.throwIfAborted();const path=portablePath(entry.path),input=await open(join(root,path),'r');
      try{const hash=createHash('sha256'),buf=Buffer.alloc(1024**2);let count=0;
        for(;;){signal?.throwIfAborted();const {bytesRead}=await input.read(buf,0,buf.length,null);if(!bytesRead)break;const chunk=buf.subarray(0,bytesRead);hash.update(chunk);await output.writeFile(chunk);count+=bytesRead;onBytes(bytesRead);}
        if(count!==entry.bytes||hash.digest('hex')!==entry.sha256)throw new TransferError(409,'Staged content changed during packaging.');
      }finally{await input.close();}
    }await output.sync();
  }finally{await output.close();}
}
/** Uncompressed, length-framed data: no executable archive metadata, links or decompression bombs. */
export async function readPackage(file,root,{signal,onBytes=()=>{}}={}){
  const input=await open(file,'r');
  try{
    if(!(await exact(input,8,0)).equals(MAGIC))throw new TransferError(422,'Choose a WanderHub V1 package.');
    const n=(await exact(input,4,8)).readUInt32BE();if(!n||n>MAX_HEADER)throw new TransferError(413,'Package manifest exceeds the limit.');
    let manifest;try{manifest=JSON.parse((await exact(input,n,12)).toString('utf8'));}catch(e){if(e instanceof TransferError)throw e;throw new TransferError(422,'Invalid package manifest.');}
    const summary=validateManifest(manifest);if((await input.stat()).size!==12+n+summary.bytes)throw new TransferError(422,'Package size does not match its manifest.');
    let position=12+n;
    for(const entry of manifest.files){signal?.throwIfAborted();const path=portablePath(entry.path);if(!/^(data|media|exports|story-dna)\//.test(path))throw new TransferError(422,'Package contains an unsupported content location.');
      await mkdir(dirname(join(root,path)),{recursive:true,mode:0o700});const out=await open(join(root,path),'wx',0o600);
      try{const hash=createHash('sha256');let left=entry.bytes;
        while(left){signal?.throwIfAborted();const b=await exact(input,Math.min(left,1024**2),position);hash.update(b);await out.writeFile(b);position+=b.length;left-=b.length;onBytes(b.length);}
        if(hash.digest('hex')!==entry.sha256)throw new TransferError(422,'Package file checksum failed.');await out.sync();
      }finally{await out.close();}
    }return manifest;
  }finally{await input.close();}
}
