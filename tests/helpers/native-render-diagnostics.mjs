// Opt-in diagnostics for synthetic CI fixtures only. Application logging is unchanged.
import childProcess from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
import {basename} from 'node:path';
if(process.env.WANDERHUB_NATIVE_DIAGNOSTICS==='1'){
 const spawn=childProcess.spawn;
 // Keep enough of the stack to diagnose CI-only failures; this helper captures
 // synthetic fixture commands with the application’s cleaned environment.
 const clean=value=>value.replace(/(?:\/[\w.%-]+){2,}(?:[^\s]*)/g,'[local path]')
  .replace(/\b(?:sk|rk|ghp|github_pat)[-_][A-Za-z0-9_-]{12,}\b/gi,'[redacted credential]')
  .replace(/\b(?:bearer|authorization)\s+[^\s,;]+/gi,'[redacted credential]')
  .replace(/\s+/g,' ').trim().slice(-3000);
 childProcess.spawn=function(command,args,options){
  const child=spawn.call(this,command,args,options);let out='',err='';
  child.stdout?.on('data',data=>{out=(out+data.toString()).slice(-4000);});
  child.stderr?.on('data',data=>{err=(err+data.toString()).slice(-4000);});
  child.once('close',code=>{if(code!==0)console.error('[synthetic render diagnostic]',basename(command),'exit',code,'stderr:',clean(err),'stdout:',clean(out));});
  return child;
 };
 syncBuiltinESMExports();
}
