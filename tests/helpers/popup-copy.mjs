/** A Copy … Prompt button copies on the tap and opens its popup only when the browser refuses. These tests are about
 * what is inside that popup, so they use a browser that refuses the one-tap copy. Its own Copy button still works. */
export const keepCopyPopups=page=>page.addInitScript(()=>{
  if(navigator.clipboard)navigator.clipboard.write=()=>Promise.reject(new Error('One-tap copy is off in this test.'));
});
