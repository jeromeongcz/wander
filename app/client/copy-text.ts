/** Copies text, falling back to the selection method where a phone browser refuses the clipboard API. */
export async function copyText(text:string):Promise<void>{
  try{await navigator.clipboard.writeText(text);return;}
  catch{if(!copyBySelection(text))throw new Error('The clipboard is not available.');}
}

function copyBySelection(text:string){
  const area=document.createElement('textarea'),focused=document.activeElement as HTMLElement|null;
  area.value=text;area.readOnly=true;
  // 16px stops iOS zooming in; the box stays on screen but unseen, or nothing is selected.
  area.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  // Inside an open modal dialog: everything outside it cannot be focused.
  (focused?.closest('dialog[open]')??[...document.querySelectorAll('dialog[open]')].pop()??document.body).append(area);
  try{
    area.focus({preventScroll:true});area.setSelectionRange(0,text.length);
    return document.execCommand('copy');
  }catch{return false;}
  finally{area.remove();focused?.focus({preventScroll:true});}
}

/* A "Copy … Prompt" button opens a popup whose text may still be loading. Browsers only allow copying from the tap itself,
 * and a phone allows it to start with text that arrives later. So the tap arms the copy and the popup supplies the text. */
let armed:{supply:(text:string)=>void;cancel:()=>void;done:Promise<boolean>}|null=null;

/** True while a tap is waiting for its text: the popup stays out of sight unless the copy fails. */
export const copyIsArmed=()=>armed!==null;

let flash:HTMLElement|null=null,flashTimer=0;
/** The only thing a one-tap copy shows. Empty text removes it. */
function say(text:string,lasting=false){
  window.clearTimeout(flashTimer);flash?.remove();flash=null;
  if(!text)return;
  flash=document.createElement('div');
  flash.className='job-toasts copy-flash';flash.setAttribute('role','status');
  const box=document.createElement('div');box.className='job-toast ok';
  const words=document.createElement('strong');words.textContent=text;
  box.append(words);flash.append(box);
  // An open modal dialog covers everything outside it.
  ([...document.querySelectorAll('dialog:modal')].pop()??document.body).append(flash);
  if(!lasting)flashTimer=window.setTimeout(()=>say(''),3000);
}

/** Call inside the tap on a button that says Copy and opens a prompt popup. */
export function armCopy():void{
  dropArmedCopy();
  let supply!:(text:string)=>void,cancel!:()=>void;
  const text=new Promise<Blob>((resolve,reject)=>{supply=value=>resolve(new Blob([value],{type:'text/plain'}));cancel=()=>reject(new Error('Nothing to copy.'));});
  text.catch(()=>{});
  let done:Promise<boolean>;
  try{done=navigator.clipboard.write([new ClipboardItem({'text/plain':text})]).then(()=>true,()=>false);}
  catch{done=Promise.resolve(false);}
  armed={supply,cancel,done};
  say('Copying prompt…',true);
}

/** The popup's text is ready. Null when no tap is waiting for it; otherwise whether it reached the clipboard. */
export function copyArmed(text:string):Promise<boolean>|null{
  const waiting=armed;armed=null;
  waiting?.supply(text);
  void waiting?.done.then(copied=>say(copied?'Copied. Paste it into your AI tool.':''));
  return waiting?waiting.done:null;
}

/** The popup closed or has nothing to copy. */
export function dropArmedCopy():void{if(!armed)return;armed.cancel();armed=null;say('');}
