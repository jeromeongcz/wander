// Talks to Facebook's Graph API. Every address and version is here, and no token ever leaves in an error message.
import {createReadStream} from 'node:fs';
import {request as httpRequest} from 'node:http';
import {request as httpsRequest} from 'node:https';

export const VERSION='v27.0';
export const hosts={dialog:'https://www.facebook.com',graph:'https://graph.facebook.com',video:'https://graph-video.facebook.com'};

/** kind: login (sign in again), limit (slow down or blocked), permission, offline (never reached Facebook), lost (sent, answer unknown), rejected. */
export class FacebookError extends Error{
  constructor(status,message,kind='rejected',code=null){super(message);this.status=status;this.kind=kind;this.code=code;}
}
/** Facebook's own words without addresses or anything that looks like a token. */
export const plain=text=>String(text??'').replace(/https?:\/\/\S+/g,'').replace(/[A-Za-z0-9_|.-]{40,}/g,'…').replace(/\s+/g,' ').trim().slice(0,240);
const unreachable=new Set(['ENOTFOUND','ECONNREFUSED','EAI_AGAIN','ENETUNREACH','EHOSTUNREACH','UND_ERR_CONNECT_TIMEOUT']);
export function graphError(status,body){
  const e=body?.error??{},code=Number(e.code)||0,said=plain(e.error_user_msg||e.message);
  if(code===190||code===102)return new FacebookError(401,'Facebook asks you to sign in again. Choose Reconnect.','login',code);
  if([4,17,32,341,613].includes(code)||code>=80000&&code<=80014)return new FacebookError(429,'Facebook says WanderHub asked too often. Wait a while before trying again.','limit',code);
  if(code===368)return new FacebookError(429,'Facebook has blocked this action for now. '+said,'limit',code);
  if(code===10||code>=200&&code<300)return new FacebookError(403,'Facebook did not allow this. '+said,'permission',code);
  // A temporary fault on Facebook's side does not say whether the request was carried out.
  if(e.is_transient||code===2||code===1&&status>=500)return new FacebookError(502,'Facebook had a temporary problem.','lost',code);
  // Without a Facebook error in the answer nobody can say what happened to the request.
  if(!body?.error&&status>=500)return new FacebookError(502,'Facebook did not give a clear answer.','lost');
  return new FacebookError(502,said?'Facebook refused: '+said:'Facebook refused the request.','rejected',code);
}
function networkError(e,signal){
  if(signal?.aborted)return new FacebookError(409,'Cancelled.','cancelled');
  return unreachable.has(e?.cause?.code??e?.code)?new FacebookError(503,'Facebook could not be reached. Check your internet connection.','offline'):new FacebookError(502,'The connection to Facebook broke before it answered.','lost');
}

export function createGraph({at=hosts,version=VERSION}={}){
  async function read(response){
    const text=await response.text();let body=null;try{body=JSON.parse(text);}catch{/* Handled as no clear answer. */}
    if(!response.ok||body?.error)throw graphError(response.status,body);
    if(body===null)throw new FacebookError(502,'Facebook did not give a clear answer.','lost');
    return body;
  }
  /** One request. The token goes in a header, never in the address. Values are sent as a form. */
  async function call(path,{token,params={},form,method=form?'POST':'GET',host='graph',signal,timeout=60_000}={}){
    const url=new URL(at[host]+'/'+version+'/'+path);
    for(const [k,v] of Object.entries(params))if(v!==undefined&&v!==null)url.searchParams.set(k,String(v));
    let body;
    if(form instanceof FormData)body=form;
    else if(form){body=new URLSearchParams();for(const [k,v] of Object.entries(form))if(v!==undefined&&v!==null)body.set(k,String(v));}
    try{
      const signals=[AbortSignal.timeout(timeout),...(signal?[signal]:[])];
      return await read(await fetch(url,{method,body,headers:token?{authorization:(path.startsWith('upload:')?'OAuth ':'Bearer ')+token}:{},signal:AbortSignal.any(signals),redirect:'error'}));
    }catch(e){throw e instanceof FacebookError?e:networkError(e,signal);}
  }
  /** Sends a file from a position, with its exact length, and reports how much has left. */
  function sendFile(address,{token,file,offset=0,size,offsetHeader,headers={},signal,onProgress=()=>{},idle=120_000}){
    const url=new URL(address);
    // The upload address comes from Facebook's answer. The token only ever goes to Facebook.
    const own=new Set(Object.values(at).map(x=>new URL(x).origin));
    // Local mock servers may use the exact configured loopback origin.
    const local=url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&own.has(url.origin);
    const https=url.protocol==='https:'&&(own.has(url.origin)||/(^|\.)facebook\.com$/.test(url.hostname));
    if(url.username||url.password||(!local&&!https))return Promise.reject(new FacebookError(502,'Facebook gave an upload address that is not its own.'));
    return new Promise((resolve,reject)=>{
      const stream=createReadStream(file,{start:offset});let sent=offset,settled=false;
      const fail=e=>{if(settled)return;settled=true;stream.destroy();req.destroy();reject(e instanceof FacebookError?e:networkError(e,signal));};
      const req=(url.protocol==='http:'?httpRequest:httpsRequest)(url,{method:'POST',signal,headers:{...headers,authorization:'OAuth '+token,[offsetHeader]:String(offset),'content-type':'application/octet-stream','content-length':size-offset}},res=>{
        const chunks=[];res.on('data',c=>{if(chunks.length<200)chunks.push(c);});res.once('error',fail);
        res.once('end',()=>{if(settled)return;settled=true;stream.destroy();let body=null;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{/* below */}
          if(res.statusCode>=200&&res.statusCode<300&&body&&!body.error)resolve(body);else reject(graphError(res.statusCode,body));});
      });
      req.setTimeout(idle,()=>fail(Object.assign(new Error('idle'),{code:'IDLE'})));
      req.once('error',fail);stream.once('error',fail);
      stream.on('data',c=>{sent+=c.length;onProgress(sent);});stream.pipe(req);
    });
  }
  return {call,sendFile,at,version};
}
