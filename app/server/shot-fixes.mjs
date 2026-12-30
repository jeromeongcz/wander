// Fix with AI in Check shots: changes the listed shots and drawings one by one, checks each change, and takes back what did not help.
import {CreativeError} from './creative/providers.mjs';
import {isMust} from '../shared/shot-check.ts';
import {designProblems,roomedIn} from '../shared/stick/design-check.mjs';
import {designTargets} from './creative/stick-design.mjs';

const MOST=60;
const error=(status,message)=>new CreativeError(status,message);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const shotOf=(draft,id)=>draft.scenes.flatMap(s=>s.production?.shots??[]).find(q=>q.id===id);
export const designOf=(draft,id)=>[...(draft.stickDesigns?.characters??[]),...(draft.stickDesigns?.models??[])].find(d=>d.id===id)??null;
/** The draft with one drawing put back as it was, or taken out when there was none. */
export function withDesign(draft,id,design){
  const designs=draft.stickDesigns,gone=design&&!designOf(draft,id),swap=list=>list?.some(d=>d.id===id)?design?list.map(d=>d.id===id?design:d):list.filter(d=>d.id!==id):list;
  return {...draft,stickDesigns:{...designs,characters:swap(designs.characters),models:gone?[...designs.models??[],design]:swap(designs.models)}};
}
/** A new drawing with a fault the old one did not have. */
export const worseDrawing=(old,made,use)=>{const had=designProblems(old,use);return designProblems(made,use).some(p=>!had.includes(p));};
const withShot=(draft,shot)=>({...draft,scenes:draft.scenes.map(s=>s.production?{...s,production:{...s.production,shots:s.production.shots.map(q=>q.id===shot.id?shot:q)}}:s)});

/** `tools` are the parts of Create with AI this shares: its turn on this computer, its counted AI requests, and opening and approving the plan. */
export function createShotFixes({store,creative,sequences,publish,tools}){
  const {get,run}=store,active=new Map(),read=id=>creative.read(id);
  store.exec(`CREATE TABLE IF NOT EXISTS shot_fixes(project_id TEXT PRIMARY KEY REFERENCES projects(id), state TEXT NOT NULL, detail TEXT NOT NULL, done INTEGER NOT NULL, total INTEGER NOT NULL,
    items TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL)`);
  const byHand=id=>{const ctx={id,byHand:true,signal:new AbortController().signal,requests:0,budget:0,log:[],job:null};return ctx;};
  // A run belongs to this process. The plan it had open is approved again, so nothing stays unlocked.
  for(const row of store.all("SELECT project_id,items FROM shot_fixes WHERE state='running'")){
    const items=JSON.parse(row.items).map(i=>i.state==='waiting'?{...i,state:'not-fixed',reason:'The app was closed before this one.'}:i);
    run("UPDATE shot_fixes SET state='stopped',detail='The app was closed. What was changed is kept.',items=?,updated=? WHERE project_id=?",JSON.stringify(items),Date.now(),row.project_id);
    try{tools.approvePlan(byHand(row.project_id));}catch{/* shown as not approved, as after any other change */}
  }
  const rowOf=id=>get('SELECT * FROM shot_fixes WHERE project_id=?',id);
  const save=ctx=>{run('UPDATE shot_fixes SET state=?,detail=?,done=?,items=?,updated=? WHERE project_id=?',ctx.state,ctx.detail,ctx.done,JSON.stringify(ctx.items),Date.now(),ctx.id);publish();};
  const stageOf=(id,shotId)=>sequences.inspect(id).shots.find(q=>q.id===shotId)?.stage;
  /** Puts one change back. The words, recordings and length were never touched. */
  function restore(ctx,item){
    if(item.designId)creative.saveDraft(ctx.id,{version:read(ctx.id).version,draft:withDesign(read(ctx.id).draft,item.designId,item.old.design)});
    else{
      if(!same(shotOf(read(ctx.id).draft,item.shotId),item.old.shot))creative.saveDraft(ctx.id,{version:read(ctx.id).version,draft:withShot(read(ctx.id).draft,item.old.shot)});
      if(item.old.hand!==undefined)sequences.setStickStage(ctx.id,{shotId:item.shotId,stage:item.old.hand});
      tools.approvePlan(ctx);
    }
  }
  function view(id){
    const row=rowOf(id);
    return {routes:{shot:creative.routeOf('shot')??null,drawing:creative.routeOf('identity')??null},
      run:row?{state:row.state,detail:row.detail,done:row.done,total:row.total,updated:row.updated,items:JSON.parse(row.items).map(({old,now,...item})=>({...item,before:old?.stage??old?.design??null,after:now??null}))}:null};
  }

  async function work(ctx){
    const {id}=ctx,shots=ctx.items.filter(i=>i.shotId),step=detail=>{ctx.what=ctx.detail=detail;save(ctx);};
    const settle=(item,state,reason='')=>{Object.assign(item,{state,reason});ctx.done=ctx.items.filter(i=>i.state!=='waiting').length;save(ctx);};
    const ask=async(item,start)=>{
      let out;try{out=await tools.ai(ctx,1,start);}
      catch(e){if(ctx.signal.aborted||tools.isStop(e))throw e;out={ok:false,detail:e.message};}
      if(!out.ok)settle(item,'not-fixed',out.detail||'The AI gave no usable answer.');return out.ok;
    };
    const look=async()=>{await tools.quiet(ctx);step('Checking the shots');return (await tools.inspect(ctx,[...new Set(shots.map(i=>i.sceneId))])).findings.filter(f=>f.tab==='Motion & Animation');};
    const before=shots.length?await look():[];
    for(const item of shots){const q=sequences.inspect(id).shots.find(x=>x.id===item.shotId);item.old={shot:shotOf(read(id).draft,item.shotId),stage:q.stage};if(q.stageEdited)item.old.hand=q.stage;}
    // A face out of the picture or behind something often needs only another framing, which costs no AI request.
    const unseen=shots.filter(i=>!i.look&&i.lines.every(l=>['framed','covered'].includes(l)));
    if(unseen.length){
      step('Bringing faces into view');
      for(const q of await tools.framing(ctx,unseen.map(i=>i.shotId))){
        const item=unseen.find(i=>i.shotId===q.shotId);item.old.hand??=null;
        sequences.setStickStage(id,{shotId:q.shotId,stage:q.stage});settle(item,'changed','Framed again on this computer, without AI.');
      }
    }
    try{
      for(const item of shots.filter(i=>i.state==='waiting')){
        await tools.quiet(ctx);tools.openPlan(ctx);step(`Changing ${shotOf(read(id).draft,item.shotId).title}`);
        const ok=await ask(item,()=>creative.generate(id,{version:read(id).version,target:{type:'shot',sceneId:item.sceneId,shotId:item.shotId,instruction:'Put this right and keep what happens in the shot: '+item.text}}));
        if(ok)settle(item,'changed');
      }
    }finally{tools.approvePlan(ctx);}
    for(const item of ctx.items.filter(i=>i.designId)){
      const design=designOf(read(id).draft,item.designId);item.old={design};step('Drawing '+item.name);
      // One request for each thing was agreed to, so something that was never drawn is drawn at once, without a look through the saved designs.
      // A yard that was made from a room is made from the front of the house instead; changing the room would leave its walls.
      const {draft}=read(id),out=roomedIn(design)?creative.outdoors(draft,item.designId):draft,anew=out!==draft;if(anew)creative.saveDraft(id,{version:read(id).version,draft:out});
      if(!await ask(item,()=>creative.generate(id,{version:read(id).version,stage:'stick-design',designIds:[item.designId],...(design&&!anew?{instruction:'Fix this: '+item.text}:{instruction:'',placed:true})}))){if(anew)restore(ctx,item);continue;}
      const made=designOf(read(id).draft,item.designId),faults=d=>d?designProblems(d,item.use):[],had=faults(design),left=faults(made);
      if(!made||same(made,design))settle(item,'not-fixed','The AI returned the same drawing.');
      else if(design&&worseDrawing(design,made,item.use)){restore(ctx,item);settle(item,'not-fixed','The new drawing had another fault, so the old one was put back: '+left.join(' '));}
      else if(design&&!item.look&&left.length>=had.length){restore(ctx,item);settle(item,'not-fixed','The new drawing had the same fault, so the old one was put back.');}
      else settle(item,item.look||left.length?'changed':'fixed',left.length?'Still to look at: '+left.join(' '):item.look?'Let the AI look again to confirm it.':'');
      item.now=designOf(read(id).draft,item.designId);
    }
    const changed=shots.filter(i=>i.state==='changed');
    if(changed.length){
      const after=await look(),own=(list,item)=>[...new Set(list.filter(f=>f.shotId===item.shotId).map(f=>f.line))];
      for(const item of changed){
        const had=own(before,item),has=own(after,item),worse=has.find(line=>isMust({line})&&!had.includes(line)),left=item.lines.filter(l=>has.includes(l));
        if(worse||!item.look&&left.length===item.lines.length){
          restore(ctx,item);settle(item,'not-fixed',worse?'The change made something else wrong, so it was taken back: '+after.find(f=>f.shotId===item.shotId&&f.line===worse).text:'The change did not help, so it was taken back.');
        }else settle(item,item.look||left.length?'changed':'fixed',left.length?'Part of it is still there.':item.look?'Let the AI look again to confirm it.':item.reason);
        item.now=stageOf(id,item.shotId);
      }
    }
  }
  function start(id,body){
    if(body?.confirm!==true)throw error(400,'Confirm before the AI changes anything.');
    if(active.has(id)||tools.busy(id))throw error(409,'This video is already being worked on. Wait for it, or cancel it first.');
    const c=read(id);if(!c.approved)throw error(409,'Approve the plan first.');
    const list=Array.isArray(body.items)?body.items:[],targets=designTargets(c.draft),things=[...targets.characters.map(t=>({...t,use:'character'})),...targets.models];
    if(!list.length||list.length>MOST||new Set(list.map(i=>i?.key)).size!==list.length)throw error(400,`Choose 1 to ${MOST} things to fix.`);
    if(body.requests!==list.length||!same(body.routes,view(id).routes))throw error(409,'The list or the chosen AI changed. Look at the number of AI requests again.');
    const items=list.map(i=>{
      const text=typeof i.text==='string'?i.text.replace(/\s+/g,' ').trim().slice(0,430):'',lines=Array.isArray(i.lines)?i.lines.filter(l=>typeof l==='string').slice(0,10):[],base={key:i.key,text,lines,look:i.look===true,state:'waiting',reason:''};
      if(!text)throw error(400,'Say what has to be fixed.');
      if(i.designId){const t=things.find(t=>t.id===i.designId);if(!t||i.key!==t.id)throw error(409,'The references changed. Check the shots again.');return {...base,designId:t.id,name:t.name,use:t.use};}
      const scene=c.draft.scenes.find(s=>s.production?.shots?.some(q=>q.id===i.shotId)),shot=scene&&shotOf(c.draft,i.shotId);
      if(!shot?.stage||i.key!==shot.id)throw error(409,'The shots changed. Check them again.');
      return {...base,shotId:shot.id,sceneId:scene.production.id,name:shot.title};
    });
    tools.allowAgain();
    const controller=new AbortController(),ctx={id,byHand:true,signal:controller.signal,state:'running',detail:'Starting',done:0,requests:0,budget:items.length,log:[],job:null,items};
    // What the shared parts say about waiting is shown as the detail of this run.
    ctx.told=()=>{if(ctx.what&&!ctx.detail.startsWith(ctx.what))ctx.detail=ctx.what+' · '+ctx.detail;save(ctx);};
    run(`INSERT INTO shot_fixes VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(project_id) DO UPDATE SET state='running',detail=excluded.detail,done=0,total=excluded.total,items=excluded.items,created=excluded.created,updated=excluded.updated`,
      id,'running',ctx.detail,0,items.length,JSON.stringify(items),Date.now(),Date.now());
    const task={controller,ctx,promise:null};active.set(id,task);publish();
    task.promise=(async()=>{
      let state='completed',detail='';
      try{await work(ctx);}
      catch(e){
        state=controller.signal.aborted?'cancelled':'stopped';detail=state==='cancelled'?'Cancelled. What was changed is kept.':tools.isStop(e)||e?.status?e.message.replace(/ Press Continue.*$/,'')+' What was changed is kept.':'Something went wrong. What was changed is kept.';
        if(!tools.isStop(e)&&!e?.status&&!controller.signal.aborted)console.error('[WanderHub] Fix with AI stopped:',e);
      }
      tools.letGo(ctx);
      for(const item of ctx.items)if(item.state==='waiting')Object.assign(item,{state:'not-fixed',reason:'Not reached.'});else if(item.state==='changed'&&!item.now)try{item.reason||='Not checked, because the run ended early.';item.now=item.shotId?stageOf(id,item.shotId):designOf(read(id).draft,item.designId);}catch{/* no picture of it */}
      const count=s=>ctx.items.filter(i=>i.state===s).length;
      ctx.state=state;ctx.detail=[detail,`${count('fixed')} fixed, ${count('changed')} changed, ${count('not-fixed')} not fixed.`].filter(Boolean).join(' ');
      try{save(ctx);}catch{/* the app is closing */}
      active.delete(id);publish();
    })();
    return {started:true};
  }
  function undo(id,body){
    if(active.has(id)||tools.busy(id))throw error(409,'This video is being worked on. Wait for it, or cancel it first.');
    const row=rowOf(id),items=row?JSON.parse(row.items):[],item=items.find(i=>i.key===body?.key);
    if(!item?.old||!item.now||!['fixed','changed'].includes(item.state))throw error(404,'There is nothing to undo here.');
    const current=item.shotId?stageOf(id,item.shotId):designOf(read(id).draft,item.designId);
    if(!same(current,item.now))throw error(409,'This was changed again after the fix, so it cannot be undone from here.');
    const ctx=byHand(id);if(item.shotId)tools.openPlan(ctx);
    try{restore(ctx,item);}finally{tools.approvePlan(ctx);}
    Object.assign(item,{state:'undone',reason:'Put back as it was.'});run('UPDATE shot_fixes SET items=?,updated=? WHERE project_id=?',JSON.stringify(items),Date.now(),id);publish();
    return view(id);
  }
  function cancel(id){const task=active.get(id);if(!task)return {cancelled:false};const job=task.ctx.job;task.controller.abort();if(job)creative.cancel(job);return {cancelled:true};}
  return {view,start,undo,cancel,running:id=>active.has(id),async close(){for(const t of active.values())t.controller.abort();await Promise.allSettled([...active.values()].map(t=>t.promise));}};
}
