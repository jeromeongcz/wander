import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Scene Production V3, Phase 2: four workspaces, and three editor tabs that share one player.
const launch=()=>chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
async function open(t,{viewport={width:1280,height:900},...options}={}){
  const f=await app(t),setup=await sequenceControlFixture(f,options);
  const browser=await launch();t.after(()=>browser.close());
  const page=await browser.newPage({viewport});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'Automatic sequence production'});
  await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
  await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
  const workspaces=panel.getByLabel('Production workspaces',{exact:true});
  const tabs=panel.getByRole('tablist',{name:'Scene Editor sections'});
  return {f,setup,page,panel,errors,workspaces,tabs,
    workspace:name=>workspaces.getByRole('button',{name,exact:true}),tab:name=>tabs.getByRole('tab',{name,exact:true})};
}

test('Scene Production has exactly four workspaces and Scene Editor exactly three tabs',async t=>{
  const {panel,errors,workspaces,workspace,tab,tabs}=await open(t,{prepare:false,fullFrame:true});
  await workspaces.getByRole('button').first().waitFor();
  assert.deepEqual(await workspaces.getByRole('button').evaluateAll(list=>list.map(b=>b.getAttribute('aria-label'))),
    ['Scene References','Scene Keyframes','Scene Editor','Scene Preview']);
  assert.equal(await panel.getByText('Advanced animation tools').count(),0,'no second navigation repeats the workspaces');
  await workspace('Scene Editor').click();
  assert.deepEqual(await tabs.getByRole('tab').allTextContents(),['Motion & Animation','Audio & Effects','Captions & Caption Styles']);
  await panel.getByRole('heading',{name:'Scene Editor',exact:true}).waitFor();
  await tab('Captions & Caption Styles').click();
  await panel.getByRole('tabpanel',{name:'Captions & Caption Styles'}).getByRole('group',{name:'Caption style'}).waitFor();
  await workspace('Scene Preview').click();
  await panel.getByRole('heading',{name:'Scene Preview',exact:true}).waitFor();
  assert.equal(await tabs.count(),0,'editor tabs belong to Scene Editor only');
  assert.deepEqual(errors,[]);
});

test('switching editor tabs keeps the player, the playhead, the selection and unsaved input, and sends nothing',async t=>{
  const {f,setup,page,panel,errors,workspace,tab}=await open(t,{ambience:true});
  for(const a of (await f.get(setup.scope)).body.audio){
    const prepared=await f.post(setup.scope+'/audio',{sequenceId:a.id});
    await until(async()=>(await job(f,prepared.body.id))?.state!=='running','ambience did not finish',60000);
  }
  await page.reload({waitUntil:'domcontentloaded'});
  await workspace('Scene Editor').click();
  await panel.getByRole('button',{name:'Generate motion preview',exact:true}).click();
  const position=panel.getByLabel('Preview position',{exact:true});
  await position.waitFor();
  const canvas=await panel.getByRole('region',{name:'Sequence preview'}).locator('canvas').elementHandle();
  await panel.getByText('Advanced motion settings',{exact:true}).click();
  const timeline=panel.getByRole('region',{name:'Motion timeline'});
  await timeline.getByRole('button',{name:'track camera',exact:true}).click();
  await panel.getByRole('checkbox',{name:/Override automatic camera movement/}).check();
  await panel.getByLabel('Pan (% width)',{exact:true}).fill('-8');
  await position.fill('1.5');
  const posts=[];page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
  for(const name of ['Audio & Effects','Captions & Caption Styles','Motion & Animation'])await tab(name).click();
  assert.equal(await canvas.evaluate(el=>el.isConnected),true,'the player is the same one');
  assert.equal(Number(await position.inputValue()),1.5,'playback position is kept');
  assert.equal(await panel.getByLabel('Pan (% width)',{exact:true}).inputValue(),'-8','the unsaved camera change is kept');
  assert.equal(await page.locator('[data-shot-id="'+setup.shot.id+'"]').getAttribute('aria-pressed'),'true');
  assert.deepEqual(posts,[]);
  await tab('Audio & Effects').click();
  await panel.getByText('Cue timing',{exact:true}).click();
  await panel.getByLabel('Planned audio timeline',{exact:true}).waitFor();
  assert.equal(await panel.getByRole('button',{name:'Generate motion preview',exact:true}).isVisible(),false,'only the chosen tab shows');
  await page.reload({waitUntil:'domcontentloaded'});
  await tab('Audio & Effects').waitFor();
  assert.equal(await tab('Audio & Effects').getAttribute('aria-selected'),'true','the chosen tab is remembered');
  assert.deepEqual(errors,[]);
});

test('a remembered Audio & Effects workspace opens on the editor’s audio tab, and the tabs work by keyboard on a phone',async t=>{
  const {setup,page,errors,workspace,tab}=await open(t,{prepare:false,fullFrame:true,viewport:{width:375,height:800}});
  await workspace('Scene Keyframes').waitFor();
  await page.evaluate(id=>{const set=(key,value)=>localStorage.setItem('wanderer.view.'+id+'.production.'+key,JSON.stringify(value));
    set('view','Animation');set('tab','Generate Motion');set('audioFocus',true);localStorage.removeItem('wanderer.view.'+id+'.production.editorTab');},setup.id);
  await page.reload({waitUntil:'domcontentloaded'});
  await tab('Audio & Effects').waitFor();
  assert.equal(await tab('Audio & Effects').getAttribute('aria-selected'),'true');
  assert.equal(await workspace('Scene Editor').getAttribute('aria-pressed'),'true');
  await tab('Audio & Effects').press('ArrowRight');
  assert.equal(await tab('Captions & Caption Styles').getAttribute('aria-selected'),'true');
  await tab('Captions & Caption Styles').press('ArrowRight');
  assert.equal(await tab('Motion & Animation').getAttribute('aria-selected'),'true','the arrow keys wrap around');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true,'no sideways scrolling');
  assert.deepEqual(errors,[]);
});
