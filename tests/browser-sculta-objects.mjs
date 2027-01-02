import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';

test('Storyboard can generate, inspect, and link a Sculta reference on mobile',{timeout:90000},async t=>{
  const f=await stickProject(t);
  await f.ok('/projects/'+f.id+'/director/prop',{version:(await f.doc()).version,name:'Cellphone',description:'A dark phone.'});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:850}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#autopilot='+f.id);
  await page.getByRole('navigation',{name:'Create steps'}).getByRole('button',{name:/Storyboard/}).click();
  const identity=page.getByRole('region',{name:'Visual identity'});
  await identity.getByRole('article').filter({hasText:'Cellphone'}).getByRole('button',{name:'Sculta model'}).click();
  const dialog=page.getByRole('dialog',{name:'Sculta object model'});
  await dialog.getByRole('button',{name:'Generate with Sculta'}).click();
  await dialog.getByRole('heading',{name:/Reference views/}).waitFor({timeout:45000});
  await dialog.getByRole('button',{name:'3D',exact:true}).click();
  await dialog.locator('canvas').waitFor();
  await dialog.getByRole('button',{name:'quad',exact:true}).click();
  await dialog.getByRole('img',{name:'Cellphone quad reference'}).waitFor();
  await dialog.getByRole('button',{name:'Approve and link reference'}).click();
  await dialog.getByRole('button',{name:'Reference linked'}).waitFor();
  assert.equal((await f.doc()).draft.props.find(p=>p.name==='Cellphone').referenceIds.length,1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
});
