import {readFileSync,statSync} from 'node:fs';
import {win32} from 'node:path';

const file=path=>{try{return statSync(path).isFile();}catch{return false;}};
const packages={codex:'@openai/codex',claude:'@anthropic-ai/claude-code'};

/**
 * Windows npm creates .cmd shims. Node cannot spawn them directly with shell:false.
 * Resolve the installed package's declared entry point: a program runs directly, a script with Node.
 * Provider arguments and prompts never pass through cmd.exe.
 */
export function providerLaunch(name,{platform=process.platform,path=process.env.PATH??process.env.Path??'',
  node=process.execPath,exists=file,read=path=>readFileSync(path,'utf8')}={}){
  if(!Object.hasOwn(packages,name))throw new TypeError('Unknown provider executable.');
  if(platform!=='win32')return {bin:name,args:[]};
  for(const dir of path.split(';').map(s=>s.replace(/^"|"$/g,'')).filter(Boolean)){
    if(!win32.isAbsolute(dir))continue;
    const exe=win32.join(dir,name+'.exe');
    if(exists(exe))return {bin:exe,args:[]};
    const root=win32.join(dir,'node_modules',...packages[name].split('/'));
    try{
      const pkg=JSON.parse(read(win32.join(root,'package.json')));
      if(pkg.name!==packages[name])continue;
      const entry=typeof pkg.bin==='string'?pkg.bin:pkg.bin?.[name];
      if(typeof entry!=='string'||!/\.(?:c?js|mjs|exe)$/i.test(entry))continue;
      const script=win32.resolve(root,entry);
      if(!script.toLowerCase().startsWith((root+'\\').toLowerCase())||!exists(script))continue;
      return /\.exe$/i.test(script)?{bin:script,args:[]}:{bin:node,args:[script]};
    }catch{/* Not a matching npm installation in this directory. */}
  }
  return {bin:name,args:[]};
}

export function providerEnvironment(source=process.env){
  const allowed=/^(path|home|userprofile|localappdata|appdata|user|username|logname|lang|lc_[a-z]+|tmpdir|tmp|temp|systemroot|windir|comspec|pathext|homedrive|homepath|xdg_(config|cache|data)_home)$/i;
  return Object.fromEntries(Object.entries(source).filter(([key])=>allowed.test(key)));
}
