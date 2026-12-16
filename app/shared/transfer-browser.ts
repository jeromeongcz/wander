/** Portable browser preferences/drafts. Connection credentials and unrelated origin keys are never captured. */
export function browserOwner(key:string):string|null{
 if(['wanderer.appearance','wanderer.creative-brief-presets','wanderer.view'].includes(key)||/^wanderer\.external-profile\.(image|video)$/.test(key))return 'settings';
 if(['wanderer.newVideo','wanderer.newVideo.config'].includes(key)||/^wanderer\.(planEdits|titles)\.[^\x00-\x20/\\]{1,200}$/.test(key))return 'video-projects';
 if(/^wanderer\.view\.[^\x00-\x20/\\]{1,300}$/.test(key))return 'settings';return null;
}
export function captureTransferBrowser(storage:Storage):Record<string,string>{const data:Record<string,string>={};for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key||!key.startsWith('wanderer.'))continue;if(!browserOwner(key))throw Error('An unclassified WanderHub browser setting needs review: '+key);const value=storage.getItem(key);if(value!==null)data[key]=value;}return data;}
export function applyTransferBrowser(storage:Storage,incoming:Record<string,string>,replace:boolean,complete=false){
 const previous=captureTransferBrowser(storage),next=complete?incoming:replace?{...previous,...incoming}:{...incoming,...previous};
 for(const [key,value]of Object.entries(next))if(!browserOwner(key)||typeof value!=='string')throw Error('Invalid browser settings in this package.');
 try{if(complete)storage.setItem('wanderhub.restore.browserSafety',JSON.stringify(previous));if(complete)for(const key of Object.keys(previous))storage.removeItem(key);for(const [key,value]of Object.entries(next))storage.setItem(key,value);}
 catch(error){for(const key of Object.keys(next))if(!(key in previous))storage.removeItem(key);for(const [key,value]of Object.entries(previous))storage.setItem(key,value);throw Error('Content was imported, but this browser could not restore settings. Existing browser values were recovered. Keep the package and retry on a browser with enough storage.');}
}
