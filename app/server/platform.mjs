import {homedir} from 'node:os';
import {win32,posix} from 'node:path';

// Differences between macOS, Windows and Linux in one place: environment names, helper programs, folders and process control.
const base=['PATH','HOME','USER','LANG','TMPDIR','TEMP','SystemRoot','DISPLAY','XDG_RUNTIME_DIR'];
const windows=['PATHEXT','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','windir','ComSpec','HOMEDRIVE','HOMEPATH','SystemDrive','ProgramData','ProgramFiles','ProgramFiles(x86)'];
const known=/^(LC_[A-Z]+|HYPERFRAMES_(BROWSER|FFMPEG|FFPROBE)_PATH)$/;

/** The few environment variables a helper program may see. Windows spells names in any case (Path, SYSTEMROOT), so they match without regard to case there. */
export function cleanEnvironment(env=process.env,platform=process.platform,extra=[]){
  const win=platform==='win32',fold=name=>win?name.toLowerCase():name;
  const names=new Set([...base,...(win?windows:[]),...extra].map(fold));
  return Object.fromEntries(Object.entries(env).filter(([key])=>names.has(fold(key))||known.test(win?key.toUpperCase():key)));
}
export const pythonCommand=(env=process.env,platform=process.platform,variable=null)=>(variable&&env[variable])||(platform==='win32'?'python':'python3');
export function lockDirectory(env=process.env,platform=process.platform,home=homedir()){
  if(env.WANDERER_LOCK_DIR)return env.WANDERER_LOCK_DIR;
  if(platform==='darwin')return posix.join(home,'Library','Application Support','WanderHub','locks');
  if(platform==='win32')return win32.join(env.LOCALAPPDATA||env.APPDATA||win32.join(home,'AppData','Local'),'WanderHub','locks');
  return posix.join(env.XDG_STATE_HOME||posix.join(home,'.local','state'),'WanderHub','locks');
}
export function openCommand(url,platform=process.platform){
  if(platform==='darwin')return ['open',[url]];
  if(platform==='win32')return ['cmd.exe',['/c','start','""',url]];
  return ['xdg-open',[url]];
}
/** Processes listening on a port, from `netstat -ano -p tcp` output. */
export function listenerPids(output,port){
  const pids=new Set();
  for(const line of output.split(/\r?\n/)){
    const parts=line.trim().split(/\s+/);
    if(parts.length<5||!/^LISTENING$/i.test(parts[3]))continue;
    if(parts[1].endsWith(':'+port))pids.add(Number(parts[4]));
  }
  return [...pids].filter(Number.isFinite);
}
/** Windows ends a process and everything it started with taskkill; elsewhere a signal does. */
export const stopCommand=(pid,platform=process.platform)=>platform==='win32'?['taskkill',['/pid',String(pid),'/T','/F']]:null;
/** The exit code of a started program, once it has let go of its files. A stopped program reports its error first, and Windows refuses to delete a file that is still open. */
export const ended=child=>new Promise((resolve,reject)=>{
  let failure=null;
  child.once('error',e=>{failure=e;if(!child.pid)reject(e);});
  child.once('close',code=>failure?reject(failure):resolve(code));
});
