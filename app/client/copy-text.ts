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
