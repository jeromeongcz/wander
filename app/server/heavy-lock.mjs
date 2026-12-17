import {existsSync,mkdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {hostname} from 'node:os';
import {join} from 'node:path';

/**
 * One heavy job at a time: two local media jobs, such as a video render and audio preparation, must never run together on a 16 GB Mac.
 *
 * Two layers (CR-002):
 * - The database row (owner + heartbeat) keeps one project's jobs apart inside this workspace and survives restarts.
 * - When `lockDir` is set, a machine-wide lock file in that folder also gates the job, so other WanderHub workspaces on the
 *   same Mac see it. It records owner, kind, pid, host and heartbeat, and a stale or dead holder is replaced. Reading the
 *   file and acting on what it says happens under an OS-released mutex (a write transaction on `<file>.guard`), and new
 *   content arrives by rename, so no process sees a half-written lock or acts on an outdated read. Project databases stay
 *   separate; only these files are shared.
 * Limitation: the original Wanderer application does not read this file, so it can still start a heavy job alongside a
 * WanderHub job. Until it participates, that combination is not prevented.
 */
const FILE='heavy-job.lock';
const alive=pid=>{try{process.kill(pid,0);return true;}catch(e){return e.code==='EPERM';}};

export function createHeavyLock({store,staleMs=60_000,now=()=>Date.now(),lockDir=null}){
  const {get,run,tx}=store;
  store.exec(`CREATE TABLE IF NOT EXISTS heavy_lock (
    id INTEGER PRIMARY KEY CHECK(id=1), kind TEXT NOT NULL, owner TEXT NOT NULL, heartbeat INTEGER NOT NULL)`);
  const live=()=>{
    const row=get('SELECT * FROM heavy_lock WHERE id=1');
    return row&&now()-row.heartbeat<staleMs?row:null;
  };
  const file=lockDir?join(lockDir,FILE):null;
  if(file)mkdirSync(lockDir,{recursive:true,mode:0o700});
  const read=()=>{
    if(!file||!existsSync(file))return null;
    try{return JSON.parse(readFileSync(file,'utf8'));}catch{return {corrupt:true};}
  };
  // A holder is live when its heartbeat is fresh and, on this Mac, its process still exists.
  const isLive=row=>!!row&&!row.corrupt&&now()-row.heartbeat<staleMs&&(row.host!==hostname()||alive(row.pid));
  const payload=(kind,owner)=>JSON.stringify({kind,owner,pid:process.pid,host:hostname(),heartbeat:now()});
  const replace=data=>{
    const temp=`${file}.${process.pid}.tmp`;
    writeFileSync(temp,data,{mode:0o600});
    renameSync(temp,file);
  };
  const BUSY=Symbol('busy');
  // Runs `fn` while no other process is changing the lock file, or returns BUSY. The OS drops the mutex if its holder dies.
  const guarded=(waitMs,fn)=>{
    if(!file)return fn();
    const db=new DatabaseSync(file+'.guard');
    try{
      try{db.exec(`PRAGMA busy_timeout=${waitMs}; BEGIN IMMEDIATE`);}
      catch(e){if((e.errcode&0xff)===5)return BUSY;throw e;}
      try{return fn();}finally{db.exec('ROLLBACK');}
    }finally{db.close();}
  };
  const claim=(kind,owner)=>{
    if(!file)return true;
    return guarded(250,()=>{
      const current=read();
      if(current&&current.owner!==owner){
        if(isLive(current))return false;
        try{unlinkSync(file);}catch(e){if(e.code!=='ENOENT')throw e;}
      }
      replace(payload(kind,owner));
      return true;
    })===true;
  };
  return {
    /** True when this owner now holds the lock (or already did). */
    acquire(kind,owner){
      return tx(()=>{
        const row=live();
        if(row&&row.owner!==owner)return false;
        if(!claim(kind,owner))return false;
        run('INSERT INTO heavy_lock VALUES (1,?,?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,owner=excluded.owner,heartbeat=excluded.heartbeat',kind,owner,now());
        return true;
      });
    },
    beat(owner){
      run('UPDATE heavy_lock SET heartbeat=? WHERE id=1 AND owner=?',now(),owner);
      if(file)guarded(2000,()=>{
        const current=read();
        if(current&&current.owner===owner)replace(JSON.stringify({...current,heartbeat:now()}));
      });
    },
    release(owner){
      run('DELETE FROM heavy_lock WHERE id=1 AND owner=?',owner);
      // If the mutex cannot be had, the file is left alone: it goes stale by itself, which is safer than removing someone else's.
      if(file)guarded(2000,()=>{
        if(read()?.owner===owner)try{unlinkSync(file);}catch{/* already gone */}
      });
    },
    releaseKind(kind){
      run('DELETE FROM heavy_lock WHERE id=1 AND kind=?',kind);
      // Recovery removes this kind when it is stale or left by this process; a live holder elsewhere keeps it.
      if(file)guarded(2000,()=>{
        const current=read();
        if(current&&current.kind===kind&&(!isLive(current)||current.pid===process.pid))try{unlinkSync(file);}catch{/* already gone */}
      });
    },
    /** Hand the lock from one owner to another atomically; false when `owner` does not hold it. */
    transfer(owner,next){
      return tx(()=>{
        const row=live();
        if(!row||row.owner!==owner)return false;
        if(file&&guarded(2000,()=>{
          const current=read();
          if(!current||current.owner!==owner)return false;
          replace(JSON.stringify({...current,owner:next,heartbeat:now()}));
          return true;
        })!==true)return false;
        run('UPDATE heavy_lock SET owner=?,heartbeat=? WHERE id=1',next,now());
        return true;
      });
    },
    holder(){
      if(file){
        const current=read();
        return isLive(current)?{kind:current.kind,owner:current.owner}:null;
      }
      const row=live();
      return row?{kind:row.kind,owner:row.owner}:null;
    },
  };
}
