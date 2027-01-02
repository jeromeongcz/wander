import {parentPort,workerData} from 'node:worker_threads';
import {loadSculta} from 'sculta-3d';
let session;
try{
  const engine=await loadSculta(undefined,{fresh:true});
  session=engine.createSession();
  const result=session.eval(workerData.code,{strict:true,unit:'m'});
  if(!result.ok)throw new Error(result.text||'Sculta could not build the object.');
  const parts=Object.values(result.parts);
  if(!parts.length||parts.some(p=>!p.watertight||p.non_manifold_edges||p.nan_verts||p.degenerate_faces))
    throw new Error('The model failed the geometry checks.');
  const files={glb:session.exportSceneBytes()};
  for(const view of ['quad','front','back','right','iso'])
    files[view]=session.exportViewPngBytes({scene:true,view,size:512,labels:view==='quad'});
  parentPort.postMessage({files,parts:result.parts,warnings:result.warnings});
}catch(e){parentPort.postMessage({error:String(e.message??e).slice(0,1500)});}
finally{session?.free();}
