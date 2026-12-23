// References at phone width: who has no design yet, what looks wrong with a design, and one tap to have it fixed.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';


test('undesigned characters are named, and a faulty design says what is wrong and offers a fix',async t=>{
  const f=await stickProject(t),r=(color,...points)=>({type:'rect',color,points,width:0,glow:false});
  const {draft,version}=await f.doc(),place='place-'+draft.environments[0].identity.id;
  draft.stickDesigns.characters=[];
  draft.stickDesigns.models=[{id:place,name:'Forest',category:'object',shapes:[r('#eeddcc',-20,0,20,18),r('#bb9977',-20,-12,20,0),r('#885522',-3,1.1,3,1.4),r('#664411',-2.8,0,-2.6,1.1)],parts:[],seats:[]}];
  await f.ok(`/projects/${f.id}/creative/draft`,{version,draft});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  const dialog=page.getByRole('dialog',{name:'Approve this shot'}),dismiss=async()=>{if(await dialog.waitFor({timeout:8000}).then(()=>true,()=>false))await dialog.getByRole('button',{name:'Close'}).click();};
  await dismiss();await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();await dismiss();
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'References'}).click();
  await page.getByText(/Not designed yet: Mira\./).waitFor({timeout:20000});
  const tile=page.getByRole('group',{name:'Forest'});
  assert.match(await tile.innerText(),/stands on one leg/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/references-390.png',fullPage:true});
  await tile.getByRole('button',{name:'Fix with AI'}).click();
  await page.getByText(/A change request also sends the current design/).waitFor();
  assert.deepEqual(errors,[]);
});
