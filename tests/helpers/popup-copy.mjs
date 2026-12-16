/** A Copy … Prompt button copies on the tap as its popup opens. These tests are about what the popup’s own buttons do,
 * so they use a browser that refuses clipboard items: nothing is on the clipboard until one of those buttons is used. */
export const keepCopyPopups=page=>page.addInitScript(()=>{
  if(navigator.clipboard)navigator.clipboard.write=()=>Promise.reject(new Error('One-tap copy is off in this test.'));
});
