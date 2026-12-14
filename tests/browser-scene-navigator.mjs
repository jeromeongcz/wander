import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Scene Production's navigator changes the same scene and shot selection as the Scene and Shot selects.
for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  test('scene navigator selects scenes and shots at '+viewport.width+'px',async t=>{
    const f=await app(t),setup=await sequenceControlFixture(f);
    const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});
    t.after(()=>browser.close());
    const page=await browser.newPage({viewport});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(f.url()+'/#project='+setup.id,{waitUntil:'domcontentloaded'});
    const panel=page.getByRole('region',{name:'Automatic sequence production'});
    const navigator=page.locator('.scene-navigator');
    await navigator.waitFor({state:'attached'});
    assert.equal(await panel.getByLabel('Scene',{exact:true}).count(),0);
    assert.equal(await panel.getByLabel('Shot',{exact:true}).count(),0);
    assert.equal(await panel.getByLabel('Sequence',{exact:true}).isVisible(),false);
    if(viewport.width<=870){
      assert.equal(await navigator.isVisible(),true);
      const bounds=await navigator.boundingBox(),workspace=await panel.boundingBox();
      assert.ok(workspace.y>=bounds.y+bounds.height);
      assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth));
      await navigator.getByRole('button',{name:'Collapse scene list'}).click();
      await navigator.getByRole('button',{name:'Expand scene list'}).click();
      await page.locator('[data-scene-id="'+setup.sceneId+'"]').click();
      await page.locator('[data-shot-id="'+setup.shot.id+'"]').click();
    }else{
      const bounds=await navigator.boundingBox(),workspace=await panel.boundingBox();
      assert.ok(workspace.x>=bounds.x+bounds.width);
      assert.ok(Math.abs(workspace.y-bounds.y)<2);
      await navigator.getByRole('button',{name:/^Open scene /}).first().click();
      await navigator.getByRole('button',{name:'Open shot '+setup.shot.title,exact:true}).click();
      assert.equal(await navigator.getByRole('button',{name:'Open shot '+setup.shot.title,exact:true}).getAttribute('aria-pressed'),'true');
      await navigator.getByRole('button',{name:'Collapse scene list'}).click();
      assert.equal(await navigator.getByRole('button',{name:'Expand scene list'}).getAttribute('aria-expanded'),'false');
      await navigator.getByRole('button',{name:'Expand scene list'}).click();
      assert.equal(await navigator.getByRole('button',{name:/^Open scene /}).first().isVisible(),true);
    }
    assert.equal(await page.locator('[data-scene-id="'+setup.sceneId+'"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('[data-shot-id="'+setup.shot.id+'"]').getAttribute('aria-pressed'),'true');
    await panel.locator('.seq-frames>summary').click();
    await panel.getByLabel('Sequence',{exact:true}).waitFor();
    const scroll=await navigator.locator('.scene-navigator-list').evaluate(list=>{
      const original=list.querySelector('.scene-nav-scene');
      const added=Array.from({length:20},()=>original.cloneNode(true));
      list.append(...added);
      const overflows=list.scrollHeight>list.clientHeight;
      const header=list.previousElementSibling.getBoundingClientRect().top;
      list.scrollTop=list.scrollHeight;
      const result={overflows,scrolled:list.scrollTop>0,headerStayed:list.previousElementSibling.getBoundingClientRect().top===header};
      added.forEach(node=>node.remove());
      return result;
    });
    assert.deepEqual(scroll,{overflows:true,scrolled:true,headerStayed:true});
    assert.deepEqual(errors,[]);
  });
}
