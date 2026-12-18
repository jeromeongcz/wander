// Opt-in diagnostics for synthetic CI fixtures only. Application logging is unchanged.
import childProcess from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
import {basename} from 'node:path';
import {safeProviderDetail} from '../../app/server/creative/providers.mjs';
if(process.env.WANDERHUB_NATIVE_DIAGNOSTICS==='1'){
 const spawn=childProcess.spawn;
 const clean=value=>safeProviderDetail(value.replace(/(?:\/[\w.%-]+){2,}(?:[^\s]*)/g,'[local path]'));
 childProcess.spawn=function(command,args,options){
  const child=spawn.call(this,command,args,options);let out='',err='';
  child.stdout?.on('data',data=>{out=(out+data.toString()).slice(-4000);});
  child.stderr?.on('data',data=>{err=(err+data.toString()).slice(-4000);});
  child.once('close',code=>{if(code!==0)console.error('[synthetic render diagnostic]',basename(command),'exit',code,'stderr:',clean(err),'stdout:',clean(out));});
  return child;
 };
 syncBuiltinESMExports();
}
