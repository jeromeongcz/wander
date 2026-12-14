import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { png, sleep } from './app-fixtures.mjs';

export * from './app-fixtures.mjs';

// ---- a mock ComfyUI (HTTP + a minimal WebSocket), and the generation actions. Removed with the generation engine. ----
function frame(text){
  const data=Buffer.from(text);
  const head=data.length<126?Buffer.from([0x81,data.length]):Buffer.from([0x81,126,data.length>>8,data.length&255]);
  return Buffer.concat([head,data]);
}
export async function mockComfy({checkpoints=['sd_xl_base_1.0.safetensors','animagine-xl-3.1.safetensors'],badImage=false,matte=false,conditioning=false,cropNode=true}={}){
  const state={jobs:new Map(),calls:[],hold:false,ignoreCancel:false,holdFrom:1,gate:null,sockets:new Map(),allSockets:new Set(),submissions:0,failNumbers:new Set(),dropNextSubmit:false,historyLag:0,badImage,makeImage:null};
  const release=()=>{state.hold=false;state.gate?.();state.gate=null;};
  async function simulate(job){
    job.status='in_progress';
    // A background-removal graph stays running until it is cancelled.
    if(Object.values(job.workflow).some(n=>n.class_type==='RemoveBackground'))return;
    const {steps,width,height}={steps:job.workflow[5].inputs.steps,width:job.workflow[4].inputs.width,height:job.workflow[4].inputs.height};
    for(let step=1;step<=steps;step++){
      if(job.cancelled)return;
      if(state.hold&&job.number>=state.holdFrom&&step===5)await new Promise(ok=>{state.gate=ok;});
      if(job.cancelled)return;
      state.sockets.get(job.clientId)?.write(frame(JSON.stringify({type:'progress',data:{value:step,max:steps,prompt_id:job.id}})));
      await sleep(3);
    }
    if(state.failNumbers.has(job.number)){job.status='failed';state.sockets.get(job.clientId)?.write(frame(JSON.stringify({type:'execution_error',data:{prompt_id:job.id,exception_message:'mock render failure'}})));return;}
    job.image=state.badImage?png(512,512):state.makeImage?state.makeImage(width,height,job.number):png(width,height,{salt:job.number});
    job.status='completed';
    state.sockets.get(job.clientId)?.write(frame(JSON.stringify({type:'execution_success',data:{prompt_id:job.id}})));
  }
  const send=(res,status,body)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(body));};
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://x');const path=url.pathname;
    const body=await new Promise(ok=>{const c=[];req.on('data',d=>c.push(d));req.on('end',()=>ok(Buffer.concat(c).toString()));});
    if(path==='/system_stats')return send(res,200,{system:{comfyui_version:'0.43.0',ram_free:4e9,ram_total:16e9},devices:[{name:'mps'}]});
    if(path==='/object_info/CheckpointLoaderSimple')return send(res,200,{CheckpointLoaderSimple:{input:{required:{ckpt_name:[checkpoints]}}}});
    const node=matte&&/^\/object_info\/(LoadImage|LoadBackgroundRemovalModel|RemoveBackground|MaskToImage)$/.exec(path)?.[1];
    if(node)return send(res,200,{[node]:{input:{required:node==='LoadBackgroundRemovalModel'?{bg_removal_name:[['matte.safetensors']]}:{}}}});
    if(matte&&path==='/upload/image')return send(res,200,{name:/filename="([^"]+)"/.exec(body)?.[1],subfolder:'',type:'temp'});
    // The nodes and model files image conditioning needs, only for tests that ask for them.
    const wanted=conditioning&&/^\/object_info\/(LoadImage|ImageScale|VAEEncode|IPAdapterModelLoader|CLIPVisionLoader|IPAdapterAdvanced|PrepImageForClipVision)$/.exec(path)?.[1];
    if(wanted&&(cropNode||wanted!=='PrepImageForClipVision'))return send(res,200,{[wanted]:{input:{required:wanted==='IPAdapterModelLoader'?{ipadapter_file:[['ip-adapter-plus_sdxl_vit-h.safetensors']]}
      :wanted==='CLIPVisionLoader'?{clip_name:[['CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors']]}:wanted==='IPAdapterAdvanced'?{weight_type:[['linear','style transfer']]}:{}}}});
    if(conditioning&&path==='/upload/image')return send(res,200,{name:/filename="([^"]+)"/.exec(body)?.[1],subfolder:'',type:'temp'});
    if(path==='/prompt'&&req.method==='POST'){
      state.submissions++;
      const data=JSON.parse(body);
      const job={id:data.prompt_id,number:state.submissions,clientId:data.client_id,workflow:data.prompt,status:'pending',cancelled:false};
      state.jobs.set(job.id,job);state.calls.push(['submit',job.id]);
      void simulate(job);
      if(state.dropNextSubmit){state.dropNextSubmit=false;req.socket.destroy();return;}
      return send(res,200,{prompt_id:job.id,number:state.submissions,node_errors:{}});
    }
    const jobMatch=/^\/api\/jobs\/([^/]+)(\/cancel)?$/.exec(path);
    if(jobMatch){
      const job=state.jobs.get(jobMatch[1]);
      if(jobMatch[2]){state.calls.push(['cancel',jobMatch[1]]);if(state.ignoreCancel)return send(res,200,{cancelled:false});if(job&&job.status!=='completed'){job.cancelled=true;job.status='cancelled';release();return send(res,200,{cancelled:true});}return send(res,200,{cancelled:false});}
      if(!job)return send(res,404,{error:'Job not found'});
      return send(res,200,{id:job.id,status:job.status});
    }
    if(path==='/interrupt'){state.calls.push(['interrupt',JSON.parse(body||'{}')]);return send(res,200,{});}
    if(path==='/queue')return send(res,200,{queue_running:[],queue_pending:[]});
    const history=/^\/history\/([^/]+)$/.exec(path);
    if(history){const job=state.jobs.get(history[1]);
      if(job?.status==='completed'&&state.historyLag>0){state.historyLag--;return send(res,200,{});}
      return send(res,200,job&&job.status==='completed'?{[job.id]:{outputs:{7:{images:[{filename:`temp_${job.id.slice(0,8)}_.png`,subfolder:'',type:'temp'}]}},status:{status_str:'success',completed:true}}}:{});}
    if(path==='/view'){
      const id=[...state.jobs.values()].find(j=>url.searchParams.get('filename')?.includes(j.id.slice(0,8)));
      if(!id?.image){res.writeHead(404);return res.end();}
      res.writeHead(200,{'content-type':'image/png'});return res.end(id.image);
    }
    res.writeHead(404);res.end();
  });
  server.on('upgrade',(req,socket)=>{
    const key=req.headers['sec-websocket-key'];
    const clientId=new URL(req.url,'http://x').searchParams.get('clientId');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+
      createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');
    state.sockets.set(clientId,socket);state.allSockets.add(socket);socket.on('close',()=>state.allSockets.delete(socket));socket.on('error',()=>{});socket.on('data',()=>{});
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const url=`http://127.0.0.1:${server.address().port}`;
  return {url,state,release,hold(from=1){state.holdFrom=from;state.hold=true;},
    close:async()=>{for(const s of state.allSockets)s.destroy();server.closeAllConnections();await new Promise(ok=>server.close(ok));}};
}

export const request={model:'sdxl',kind:'background',positive:'a moonlit ridge',negative:'blurry',count:1,seed:7};

/** Reference generation as the app does it: inspect the recipe, then generate exactly that. */
export async function generateReferences(f,projectId,body){
  const base=`/projects/${projectId}/imagegen/`,plan=await f.post(base+'plan',body);
  if(plan.status!==200)return plan;
  return f.post(base+'batch',{inspectionId:plan.body.inspectionId,confirm:body.confirm});
}
/** The Visuals "production assets" action, inspecting reference prompts when asked to. */
export async function productionAssets(f,base,body){
  const first=await f.post(base+'/sequences/production-assets',body);
  if(!first.body.needsInspection)return first;
  const plan=await f.post(base+'/imagegen/plan',{scope:'selected',requirementIds:first.body.requirementIds});
  if(plan.status!==200)return plan;
  return f.post(base+'/sequences/production-assets',{...body,inspectionId:plan.body.inspectionId});
}
