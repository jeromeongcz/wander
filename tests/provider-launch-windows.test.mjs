import test from 'node:test';
import assert from 'node:assert/strict';
import {providerLaunch,providerEnvironment} from '../app/server/creative/provider-launch.mjs';

test('Windows npm provider shims launch the declared JS entry without a shell',()=>{
  const dir='C:\\Users\\Administrator\\AppData\\Roaming\\npm';
  for(const [name,pkg,entry] of [['codex','@openai/codex','bin/codex.js'],['claude','@anthropic-ai/claude-code','cli.js']]){
    const root=dir+'\\node_modules\\'+pkg.replaceAll('/','\\');
    const launch=providerLaunch(name,{platform:'win32',path:dir,node:'C:\\node.exe',
      read:p=>{assert.equal(p,root+'\\package.json');return JSON.stringify({name:pkg,bin:{[name]:entry}});},
      exists:p=>p===root+'\\'+entry.replaceAll('/','\\')});
    assert.deepEqual(launch,{bin:'C:\\node.exe',args:[root+'\\'+entry.replaceAll('/','\\')]});
  }
});

test('an npm package that installs a program is started directly, not with Node',()=>{
  const root='C:\\npm\\node_modules\\@anthropic-ai\\claude-code',program=root+'\\bin\\claude.exe';
  assert.deepEqual(providerLaunch('claude',{platform:'win32',path:'C:\\npm',node:'C:\\node.exe',exists:p=>p===program,
    read:()=>JSON.stringify({name:'@anthropic-ai/claude-code',bin:{claude:'bin/claude.exe'}})}),{bin:program,args:[]});
});

test('Windows prefers a native executable and rejects package entry traversal',()=>{
  assert.deepEqual(providerLaunch('codex',{platform:'win32',path:'C:\\tools',exists:p=>p==='C:\\tools\\codex.exe'}),
    {bin:'C:\\tools\\codex.exe',args:[]});
  assert.deepEqual(providerLaunch('codex',{platform:'win32',path:'C:\\tools',exists:p=>p.endsWith('.js'),
    read:()=>JSON.stringify({name:'@openai/codex',bin:'../../outside.js'})}),{bin:'codex',args:[]});
});

test('provider environment preserves Windows case variants and excludes secrets',()=>{
  assert.deepEqual(providerEnvironment({Path:'C:\\tools',ComSpec:'cmd.exe',UserProfile:'C:\\Users\\me',
    OPENAI_API_KEY:'secret',ANTHROPIC_API_KEY:'secret'}),{Path:'C:\\tools',ComSpec:'cmd.exe',UserProfile:'C:\\Users\\me'});
});
