import {spawn} from 'node:child_process';
import {providerEnvironment,providerLaunch} from './provider-launch.mjs';

// Only Claude's own sign-in page is ever shown as a link.
const page=text=>{
  const found=/https:\/\/\S+/.exec(text)?.[0];
  try{return /^(.+\.)?(claude\.com|claude\.ai|anthropic\.com)$/.test(new URL(found).hostname)?found:null;}catch{return null;}
};
/**
 * Signs Claude Code in from any device: the sign-in page opens where the person is, and the code it shows comes back here.
 * The code goes straight to Claude Code. It is never saved, logged or repeated in an answer.
 */
export function createClaudeSignIn({refuse,launch=()=>providerLaunch('claude'),linkMs=20_000,finishMs=60_000,openMs=10*60_000}){
  let open=null;
  const run=(args,stdin)=>{const {bin,args:first}=launch();
    return spawn(bin,[...first,'auth',...args],{env:providerEnvironment(),shell:false,windowsHide:true,stdio:[stdin,'pipe','pipe']});};
  /** False only when Claude Code itself says that it is signed out. A version that cannot tell does not block anything. */
  async function signedIn(){
    let out='';
    await new Promise(resolve=>{
      const child=run(['status'],'ignore'),timer=setTimeout(()=>child.kill(),10_000);
      child.stdout.on('data',d=>{if(out.length<10_000)out+=d;});child.stderr.resume();
      child.once('error',()=>{clearTimeout(timer);resolve();});child.once('close',()=>{clearTimeout(timer);resolve();});
    });
    try{return JSON.parse(out).loggedIn!==false;}catch{return true;}
  }
  function close(){open?.child.kill();open=null;}
  /** Starts a sign-in and gives the address of its page. An earlier one that was not finished ends. */
  async function start(){
    close();
    const child=run(['login'],'pipe'),mine=open={child,text:'',busy:false};
    mine.done=new Promise(resolve=>{child.once('error',()=>resolve(null));child.once('close',code=>resolve(code));});
    child.stdin.on('error',()=>{});
    const expires=setTimeout(()=>child.kill(),openMs);
    void mine.done.then(()=>clearTimeout(expires));
    const url=await new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(null),linkMs),end=v=>{clearTimeout(timer);resolve(v);};
      const read=d=>{if(mine.text.length<20_000)mine.text+=d;const link=/https:\/\/\S+(?=\s)/.exec(mine.text);if(link)end(page(link[0]));};
      child.stdout.on('data',read);child.stderr.on('data',read);void mine.done.then(()=>end(null));
    });
    if(url)return {url};
    child.kill();if(open===mine)open=null;
    throw refuse(503,'The Claude sign-in did not start. Check that Claude Code is installed on the WanderHub computer.');
  }
  async function finish(code){
    const value=typeof code==='string'?code.trim():'';
    if(!/^[\w#~.%+/=-]{4,2000}$/.test(value))throw refuse(400,'Paste the whole code that the Claude page shows.');
    const mine=open;
    if(!mine)throw refuse(409,'This sign-in is no longer open. Press Sign in to start again.');
    if(mine.busy)throw refuse(409,'This code is already being checked.');
    mine.busy=true;
    const timer=setTimeout(()=>mine.child.kill(),finishMs);
    mine.child.stdin.write(value+'\n');
    const result=await mine.done;clearTimeout(timer);if(open===mine)open=null;
    // Approved on the computer itself: Claude Code ends well without needing the code.
    if(result!==0)throw refuse(400,'Claude did not accept this code. It may be incomplete, too old or already used. Press Sign in to get a new one.');
  }
  return {signedIn,start,finish,close};
}
