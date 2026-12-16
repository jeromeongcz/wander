/** Copies text and shows the Copied alert. */
export async function copyText(text:string):Promise<void>{
  await write(text);
  say('Copied');
}

/** A clipboard item first, the way a one-tap copy does: that is what works on the owner's iPhone. Then writeText, then the selection method. */
async function write(text:string):Promise<void>{
  try{await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([text],{type:'text/plain'})})]);return;}
  catch{ /* try the other ways */ }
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

/** What a popup says once the tap that opened it has put its prompt on the clipboard. */
export const COPIED='Copied. Paste it into your AI tool.';

/* A "Copy … Prompt" button opens a popup whose text may still be loading. Browsers only allow copying from the tap itself,
 * and a phone allows it to start with text that arrives later. So the tap arms the copy and the popup supplies the text. */
let armed:{supply:(text:string)=>void;cancel:()=>void;done:Promise<boolean>}|null=null;

let flash:HTMLElement|null=null,flashTimer=0;
/** A short message for when the popup that would have said it has closed. */
export function sayAfterClose(text:string){window.setTimeout(()=>say(text));}
function say(text:string){
  window.clearTimeout(flashTimer);flash?.remove();flash=null;
  if(!text)return;
  flash=document.createElement('div');
  flash.className='job-toasts copy-flash';flash.setAttribute('role','status');
  const box=document.createElement('div');box.className='job-toast ok';
  const words=document.createElement('strong');words.textContent=text;
  box.append(words);flash.append(box);
  // An open modal dialog covers everything outside it.
  ([...document.querySelectorAll('dialog:modal')].pop()??document.body).append(flash);
  flashTimer=window.setTimeout(()=>say(''),3000);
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
}

/** The popup's text is ready. Null when no tap is waiting for it; otherwise whether it reached the clipboard. */
export function copyArmed(text:string):Promise<boolean>|null{
  const waiting=armed;armed=null;
  waiting?.supply(text);
  void waiting?.done.then(copied=>{if(copied)say(COPIED);});
  return waiting?waiting.done:null;
}

/** The popup closed or has nothing to copy. */
export function dropArmedCopy():void{if(!armed)return;armed.cancel();armed=null;}
