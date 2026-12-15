// Story Discovery: the tab, saving without a project, and the conversation list at desktop, tablet and phone widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until} from './helpers/app-fixtures.mjs';

test('ideas are saved, found, renamed, deleted and kept across a reload',async t=>{
  const f=await app(t);
  const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>chrome.close());
  const conversations=async()=>(await (await fetch(f.url()+'/api/discovery/conversations')).json()).conversations;
  const shot=async(page,name)=>{if(process.env.WANDERER_DISCOVERY_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_DISCOVERY_SCREENSHOT}-${name}.png`});};
  for(const [width,height] of [[1280,900],[800,900],[390,844],[375,667],[320,700]]){
    const phone=width<=870,idea=`A lighthouse at ${width} hears the sea`;
    const page=await chrome.newPage({viewport:{width,height}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
    const nav=page.getByRole('navigation',{name:'Main navigation'});
    await nav.getByRole('button',{name:'Story Discovery'}).click();
    await page.getByRole('heading',{name:'Story Discovery'}).waitFor();
    const list=page.getByRole('complementary',{name:'Conversations'});
    const openList=async()=>{if(phone&&!(await list.isVisible()))await page.getByRole('button',{name:'Conversations'}).click();};
    const fits=async where=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,`${where} overflows at ${width}px`);
      // Every navigation label stays inside its own button.
      assert.deepEqual(await nav.getByRole('button').evaluateAll(buttons=>buttons.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.title)),[],`navigation is clipped at ${width}px`);
    };
    const input=page.getByRole('textbox',{name:'Your story idea'});
    await input.fill(idea);
    await page.getByRole('button',{name:'Save idea'}).click();
    await page.getByRole('heading',{name:idea}).waitFor();
    await input.fill('Make it more disturbing');
    await input.press('ControlOrMeta+Enter');
    await page.locator('.discovery-messages li').nth(1).waitFor();
    assert.equal(await input.inputValue(),'');
    const box=await input.boundingBox();
    assert.ok(box&&box.y+box.height<=height,'the input stays on screen');
    await fits('a conversation');
    await shot(page,width+'-talk');

    await input.fill('still typing');
    await page.reload({waitUntil:'domcontentloaded'});
    await page.getByRole('heading',{name:idea}).waitFor();
    assert.equal(await input.inputValue(),'still typing','unsent words survive a reload');
    await input.fill('');

    await openList();
    await list.getByRole('button',{name:'Options for '+idea}).click();
    await list.getByRole('button',{name:'Rename'}).click();
    const rename=page.getByRole('dialog',{name:'Rename conversation'});
    await rename.getByLabel('Conversation title').fill('Tide tale '+width);
    await rename.getByRole('button',{name:'Save'}).click();
    await rename.waitFor({state:'detached'});
    await list.getByRole('button',{name:'Options for Tide tale '+width}).waitFor();
    await list.getByRole('searchbox',{name:'Search conversations'}).fill('disturbing');
    await until(async()=>await list.getByRole('listitem').count()===1,'search by message');
    await list.getByRole('searchbox').fill('no such words');
    await list.getByText('No conversation matches.').waitFor();
    await list.getByRole('searchbox').fill('');
    const [title,row]=[await list.getByRole('listitem').locator('strong').boundingBox(),await list.getByRole('listitem').boundingBox()];
    assert.ok(title.x-row.x<20,'titles line up on the left');
    if(phone)assert.equal(await input.isVisible(),false,'the list takes the screen while it is open');
    await fits('the list');
    await shot(page,width+'-list');

    await list.getByRole('button',{name:'New Discovery'}).click();
    await page.getByRole('heading',{name:'New discovery'}).waitFor();
    if(phone)assert.equal(await list.isVisible(),false,'choosing closes the list');
    await openList();
    await list.getByRole('button',{name:'Options for Tide tale '+width}).click();
    await list.getByRole('button',{name:'Delete'}).click();
    await page.getByRole('dialog',{name:'Delete conversation?'}).getByRole('button',{name:'Delete'}).click();
    await until(async()=>(await conversations()).length===0,'conversation was not deleted');
    await list.getByText('No conversations yet.').waitFor();
    assert.equal((await f.state()).projects.length,0);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});
