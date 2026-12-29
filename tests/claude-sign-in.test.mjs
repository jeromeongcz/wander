import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClaudeSignIn} from '../app/server/creative/claude-sign-in.mjs';
import {CreativeError} from '../app/server/creative/providers.mjs';
import {start} from '../app/server/index.mjs';

// Stands in for Claude Code: same words, no account and no network.
const cli=`import {existsSync,writeFileSync} from 'node:fs';import {createInterface} from 'node:readline';
const [,,signed,address,,what]=process.argv;
if(what==='status'){console.log(JSON.stringify({loggedIn:existsSync(signed)}));process.exit(existsSync(signed)?0:1);}
console.log('Opening browser to sign in…\\nIf the browser didn\\'t open, visit: '+address);process.stdout.write('Paste code here if prompted > ');
createInterface({input:process.stdin}).on('line',l=>{if(l==='good#code'){writeFileSync(signed,'yes');process.exit(0);}console.error("Couldn't log in: "+l);process.exit(1);});`;
const link='https://claude.com/cai/oauth/authorize?code=true&state=abc';
async function setup(t,address=link){
  const dir=await mkdtemp(join(tmpdir(),'claude-sign-in-')),signed=join(dir,'signed');await writeFile(join(dir,'cli.mjs'),cli);
  const signIn=createClaudeSignIn({refuse:(status,message)=>new CreativeError(status,message),launch:()=>({bin:process.execPath,args:[join(dir,'cli.mjs'),signed,address]})});
  const last=[];t.after(async()=>{for(const f of last)await f();signIn.close();await rm(dir,{recursive:true,force:true,maxRetries:20,retryDelay:100});});
  return {dir,signed,signIn,last};
}
const refused=(status,words)=>e=>e.status===status&&words.test(e.message);

test('a code from another device signs Claude Code in',async t=>{
  const {signIn}=await setup(t);
  assert.equal(await signIn.signedIn(),false);
  assert.deepEqual(await signIn.start(),{url:link});
  await signIn.finish('  good#code\n');
  assert.equal(await signIn.signedIn(),true);
  await assert.rejects(signIn.finish('good#code'),refused(409,/no longer open/));
});
test('a wrong code is refused without repeating it, and ends that sign-in',async t=>{
  const {signIn}=await setup(t);await signIn.start();
  await assert.rejects(signIn.finish('two\nlines'),refused(400,/whole code/));
  await assert.rejects(signIn.finish('secret-wrong#code'),e=>refused(400,/did not accept/)(e)&&!e.message.includes('secret'));
  await assert.rejects(signIn.finish('good#code'),refused(409,/no longer open/));
  await signIn.start();const second=await signIn.start();assert.equal(second.url,link);await signIn.finish('good#code');
});
test('only Claude’s own address is passed on, and a missing program is reported',async t=>{
  for(const address of ['https://claude.com.example.org/login','https://example.org/?x=claude.com'])
    await assert.rejects((await setup(t,address)).signIn.start(),refused(503,/did not start/));
  const none=createClaudeSignIn({refuse:(s,m)=>new CreativeError(s,m),launch:()=>({bin:join(tmpdir(),'no-such-claude'),args:[]})});
  await assert.rejects(none.start(),refused(503,/installed/));assert.equal(await none.signedIn(),true);
});
test('Check status says when Claude is signed out, and the page finishes the sign-in',async t=>{
  const {dir,signed,signIn,last}=await setup(t),models=[{id:'claude-a',label:'A',reasoning:['default']}];
  const off=async()=>{throw new Error('not used');};
  const {createProviders}=await import('../app/server/creative/providers.mjs');
  const creativeAdapters={...createProviders({claudeSignIn:signIn})};
  creativeAdapters['Claude Code']={...creativeAdapters['Claude Code'],catalog:async()=>models,generate:off};
  const s=await start({port:0,dir:join(dir,'work'),creativeAdapters});last.push(()=>s.close());
  const post=async(path,body)=>{const r=await fetch(`http://127.0.0.1:${s.port}/api/ai/${path}`,{method:'POST',headers:{'content-type':'application/json','x-wanderer':'1'},body:JSON.stringify({provider:'Claude Code',...body})});return [r.status,await r.json()];};
  const [status,answer]=await post('catalog',{test:true});assert.equal(status,503);assert.equal(answer.signedOut,true);
  assert.deepEqual(await post('signin'),[202,{started:true,url:link}]);
  assert.deepEqual(await post('signin/finish',{code:'good#code'}),[200,{signedIn:true}]);
  assert.deepEqual(await post('catalog',{test:true}),[200,{models}]);
  assert.equal((await post('signin/finish',{provider:'Codex',code:'good#code'}))[0],400);
  assert.equal(await readFile(signed,'utf8'),'yes');
});
