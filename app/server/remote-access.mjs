import {loadEnvFile} from 'node:process';
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';

const dns='[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const hostname=new RegExp('^'+dns+'(?:\\.'+dns+')+(?::[1-9][0-9]{0,4})?$','i');
const entries=value=>value?.trim()?value.split(',').map(x=>x.trim()):[];
const fail=name=>{throw new Error('Invalid '+name+'. Use comma-separated exact DNS hosts and matching HTTPS origins.');};

export function loadLocalEnvironment(path){
  try{loadEnvFile(path);}
  catch(e){if(e?.code!=='ENOENT')throw e;}
}
export function readPort(value){
  if(value===undefined)return 4318;
  if(!/^[1-9][0-9]{0,4}$/.test(value)||Number(value)>65535)throw new Error('WANDERER_PORT must be an integer from 1 to 65535.');
  return Number(value);
}
export function readRemoteAccess(env=process.env){
  const hosts=new Set(),origins=new Set();
  const labels=entries(env.WANDERER_ALLOWED_HOSTS);
  for(const raw of labels){
    const host=raw.toLowerCase();
    if(host.length>259||!hostname.test(host))fail('WANDERER_ALLOWED_HOSTS');
    let parsed;
    try{parsed=new URL('https://'+host);}catch{fail('WANDERER_ALLOWED_HOSTS');}
    if(parsed.host!==host||parsed.hostname.length>253||/^[0-9.]+$/.test(parsed.hostname))fail('WANDERER_ALLOWED_HOSTS');
    hosts.add(host);
  }
  for(const raw of entries(env.WANDERER_ALLOWED_ORIGINS)){
    let origin;
    try{origin=new URL(raw);}catch{fail('WANDERER_ALLOWED_ORIGINS');}
    if(origin.protocol!=='https:'||origin.origin!==raw.toLowerCase()||!hosts.has(origin.host))fail('WANDERER_ALLOWED_ORIGINS');
    origins.add(origin.origin);
  }
  if(hosts.size!==origins.size)fail('WANDERER_ALLOWED_HOSTS / WANDERER_ALLOWED_ORIGINS');
  return {hosts,origins};
}

export function requestAccess({headers,method},port,development,remote){
  const host=headers.host?.toLowerCase();
  const local=host===`127.0.0.1:${port}`||host===`localhost:${port}`;
  if(!local&&!remote.hosts.has(host))return 'host';
  // CR-019: every state-changing method gets the same origin and X-Wanderer header checks. Reads need neither.
  if(!['POST','PUT','PATCH','DELETE'].includes(method))return null;
  if(headers['x-wanderer']!=='1')return 'origin';
  const origin=headers.origin;
  if(!local)return origin===`https://${host}`&&remote.origins.has(origin)?null:'origin';
  // Vite development uses a separate loopback origin. Do not let a remote origin write to loopback.
  const localOrigins=[`http://127.0.0.1:${port}`,`http://localhost:${port}`];
  if(development)localOrigins.push('http://127.0.0.1:5173','http://localhost:5173');
  return !origin||localOrigins.includes(origin)?null:'origin';
}

/** Local engine configuration must not be authorized through a reverse proxy. */
export function trustedLocalRequest({headers},port){
  const host=headers.host?.toLowerCase();
  return (host===`127.0.0.1:${port}`||host===`localhost:${port}`)&&
    !['x-forwarded-for','x-forwarded-host','x-forwarded-proto','forwarded'].some(name=>headers[name]!==undefined);
}
const COOKIE='wanderhub_remote';
const SESSION_SECONDS=30*24*60*60;
const loginPage=message=>`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Sign in · WanderHub</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui;display:grid;place-items:center;min-height:100vh;margin:0}form{display:grid;gap:12px;width:min(320px,calc(100vw - 48px))}h1{font-size:20px;margin:0}input,button{font:inherit;padding:10px;border-radius:8px;border:1px solid #8886}p{margin:0}</style>
<form method="post" action="/remote-login"><h1>WanderHub</h1>${message?`<p role="alert">${message}</p>`:''}
<label for="token">Access token</label><input id="token" name="token" type="password" autocomplete="current-password" required autofocus><button>Sign in</button></form>`;

/**
 * Optional second lock for remote access. With WANDERER_REMOTE_TOKEN set, a request that arrives for a remote host, or through
 * a proxy, needs the sign-in cookie. Returns a handler that resolves to true when it has answered the request itself.
 */
export function createRemoteLogin(env,remote,{now=Date.now}={}){
  const token=env.WANDERER_REMOTE_TOKEN?.trim();
  if(!token)return async()=>false;
  if(token.length<16)throw new Error('WANDERER_REMOTE_TOKEN must be at least 16 characters.');
  const mac=value=>createHmac('sha256',token).update(value).digest();
  const signature=payload=>mac('wanderhub remote session v2:'+payload).toString('base64url');
  const issue=host=>{
    const payload=`${Math.floor(now()/1000)+SESSION_SECONDS}.${randomBytes(24).toString('base64url')}`;
    return payload+'.'+signature(host+':'+payload);
  };
  const valid=(value,host)=>{
    const match=/^(\d{1,12})\.([A-Za-z0-9_-]{32})\.([A-Za-z0-9_-]{43})$/.exec(value);
    if(!match)return false;
    const expires=Number(match[1]),time=Math.floor(now()/1000);
    return expires>time&&expires<=time+SESSION_SECONDS&&same(match[3],signature(host+':'+match[1]+'.'+match[2]));
  };
  const same=(a,b)=>timingSafeEqual(mac(a),mac(b));
  const answer=(res,status,type,body)=>{
    // same-origin, not no-referrer: with no-referrer a browser sends `Origin: null` on the sign-in form post.
    res.writeHead(status,{'content-type':type,'cache-control':'no-store','referrer-policy':'same-origin',
      'content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"});
    res.end(body);
    return true;
  };
  const html='text/html; charset=utf-8',json='application/json; charset=utf-8';
  return async(req,res,port)=>{
    const {headers}=req,host=headers.host?.toLowerCase();
    if(trustedLocalRequest(req,port))return false;
    if(req.method==='POST'&&req.url==='/remote-login'){
      if(headers.origin!==`https://${host}`||!remote.origins.has(headers.origin))return answer(res,403,json,JSON.stringify({error:'Request is not from WanderHub.'}));
      let body='';
      for await(const chunk of req){body+=chunk;if(body.length>8192)return answer(res,413,html,loginPage('That is too long to be the token.'));}
      if(!same(new URLSearchParams(body).get('token')??'',token))return answer(res,401,html,loginPage('That token is not right.'));
      res.writeHead(303,{location:'/','cache-control':'no-store','set-cookie':`${COOKIE}=${issue(host)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_SECONDS}`});
      res.end();
      return true;
    }
    const cookies=(headers.cookie??'').split(';').map(x=>x.trim());
    if(cookies.some(x=>x.startsWith(COOKIE+'=')&&valid(x.slice(COOKIE.length+1),host)))return false;
    if(req.url.startsWith('/api/'))return answer(res,401,json,JSON.stringify({error:'Sign in to WanderHub first.'}));
    return answer(res,401,html,loginPage(''));
  };
}
