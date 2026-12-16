// Story Discovery: the tab, saving without a project, and the conversation list at desktop, tablet and phone widths.
import {keepCopyPopups} from './helpers/popup-copy.mjs';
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
    const page=await chrome.newPage({viewport:{width,height}}),errors=[];await keepCopyPopups(page);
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

// A fake provider: nothing leaves this computer.
function provider(){
  const card=(number,title,type='Fiction',revises=0)=>({title,premise:`${title}: a keeper logs what the tide takes, and one night the ledger lists a person who has not yet drowned.`,
    genre:'Mystery',hook:'The last entry is tomorrow.',type,details:'Told across three nights.',durationSeconds:75,revises});
  const p={requests:0,hold:false};
  p.adapters={Codex:{catalog:async()=>[{id:'fixture-model',label:'Fixture',reasoning:['default']}],
    generate:async(route,prompt,schema,max,signal)=>{
      p.requests++;
      if(p.hold)await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted'))));
      await new Promise(resolve=>setTimeout(resolve,300));
      const result=p.requests===1?{reply:'Three directions to try.',cards:[card(1,'The Tide Ledger'),card(2,'Salt Choir','Folklore'),card(3,'The Keeper Below')]}
        :{reply:'A darker turn.',cards:[card(4,'The Keeper Below the Keeper','Fiction',3)]};
      return {result,actualModel:'fixture-model',actualReasoning:null,usage:{input:120,output:80,reasoning:null}};
    }}};
  return p;
}

test('a reply is confirmed, shown as cards, cancelled, retried, copied and imported',async t=>{
  const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>chrome.close());
  for(const [width,height] of [[1280,900],[390,844]]){
    const p=provider(),f=await app(t,{creativeAdapters:p.adapters});
    assert.equal((await f.post('/ai/routes',{default:{provider:'Codex',model:'fixture-model',reasoning:'default'},overrides:{}})).status,200);
    const page=await chrome.newPage({viewport:{width,height}}),errors=[];await keepCopyPopups(page);
    page.on('pageerror',e=>errors.push(e.message));
    const shot=async name=>{if(process.env.WANDERER_DISCOVERY_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_DISCOVERY_SCREENSHOT}-${width}-${name}.png`});};
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,`overflow at ${width}px`);
    await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
    await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Story Discovery'}).click();
    const input=page.getByRole('textbox',{name:'Your story idea'}),confirm=page.getByRole('dialog',{name:'Send to AI?'});

    await input.fill('Ideas about a lighthouse');
    await page.getByRole('button',{name:'Send',exact:true}).click();
    await confirm.getByRole('button',{name:'Cancel'}).click();
    assert.equal(p.requests,0,'nothing is sent without a yes');
    assert.equal(await input.inputValue(),'Ideas about a lighthouse');
    await page.getByRole('button',{name:'Send',exact:true}).click();
    await confirm.getByRole('button',{name:'Send'}).click();
    await page.getByRole('button',{name:'Cancel reply'}).waitFor();
    await page.getByRole('article',{name:'Idea 3: The Keeper Below'}).waitFor();
    await page.getByRole('article',{name:'Idea 2: Salt Choir'}).getByText('Folklore · not checked').waitFor();
    assert.equal(await page.getByRole('button',{name:'Open Story Discovery'}).count(),0,'no popup while the reply is in front of you');
    await until(async()=>(await f.state()).notices.some(n=>n.title==='Story ideas ready'),'no notification');
    await fits();await shot('cards');
    await page.getByRole('article',{name:'Idea 1: The Tide Ledger'}).getByRole('button',{name:'View details'}).click();
    await page.getByRole('dialog',{name:'The Tide Ledger'}).getByText('Told across three nights.').waitFor();
    await page.keyboard.press('Escape');

    // The same route is not asked about again. Cancelling keeps the message.
    p.hold=true;
    await input.fill('Number three, but more disturbing');
    await page.getByRole('button',{name:'Send',exact:true}).click();
    await page.getByRole('button',{name:'Cancel reply'}).click();
    await page.getByRole('button',{name:'Try again'}).waitFor();
    assert.equal(await confirm.count(),0);
    p.hold=false;
    await page.getByRole('button',{name:'Try again'}).click();
    await page.getByRole('article',{name:'Idea 4: The Keeper Below the Keeper'}).getByText('New version of #3').waitFor();
    await fits();

    await page.getByRole('button',{name:'Copy Discovery Prompt'}).click();
    const prompt=page.getByRole('dialog',{name:'Discovery prompt'});
    assert.match(await prompt.getByRole('textbox').inputValue(),/The Keeper Below the Keeper[\s\S]*Reply with only one JSON object/);
    await prompt.getByRole('button',{name:'Close'}).click();
    await page.getByRole('button',{name:'Import AI Response'}).click();
    const bring=page.getByRole('dialog',{name:'Import AI Response'});
    await bring.getByRole('textbox').fill(JSON.stringify({reply:'From elsewhere.',cards:[{title:'The Glass Orchard',premise:'Fruit remembers.',genre:'Fantasy',hook:'',type:'Fiction',details:'',durationSeconds:0,revises:0}]}));
    await bring.getByRole('button',{name:'Check answer'}).click();
    await bring.getByText('1 story idea found.').waitFor();
    await bring.getByRole('button',{name:'Import',exact:true}).click();
    await bring.waitFor({state:'detached'});
    await page.getByRole('article',{name:'Idea 5: The Glass Orchard'}).waitFor();
    const box=await input.boundingBox();
    assert.ok(box&&box.y>=0&&box.y+box.height<=height,'the input is within reach after a long conversation');
    await fits();await shot('end');
    assert.equal(p.requests,3);
    assert.equal((await f.state()).projects.length,0);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

test('stories are saved, refined, copied, edited, found again and kept after their conversation is deleted',async t=>{
  const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>chrome.close());
  for(const [width,height] of [[1280,900],[390,844],[320,700]]){
    const p=provider(),f=await app(t,{creativeAdapters:p.adapters});
    await f.post('/ai/routes',{default:{provider:'Codex',model:'fixture-model',reasoning:'default'},overrides:{}});
    const context=await chrome.newContext({viewport:{width,height},permissions:['clipboard-read','clipboard-write']});
    const page=await context.newPage(),errors=[];await keepCopyPopups(page);
    page.on('pageerror',e=>errors.push(e.message));
    const shot=async name=>{if(process.env.WANDERER_DISCOVERY_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_DISCOVERY_SCREENSHOT}-${width}-${name}.png`});};
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,`overflow at ${width}px`);
    const showList=async()=>{const toggle=page.getByRole('button',{name:'Conversations'});if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();};
    await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
    await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Story Discovery'}).click();
    await page.getByRole('textbox',{name:'Your story idea'}).fill('Ideas about a lighthouse');
    await page.getByRole('button',{name:'Send',exact:true}).click();
    await page.getByRole('dialog',{name:'Send to AI?'}).getByRole('button',{name:'Send'}).click();
    const ledger=page.getByRole('article',{name:'Idea 1: The Tide Ledger'});
    await ledger.getByRole('button',{name:'Save'}).click();
    await ledger.getByRole('button',{name:'Saved'}).waitFor();
    await ledger.getByRole('button',{name:'Copy'}).click();
    await ledger.getByRole('button',{name:'Copied'}).waitFor();
    assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/^The Tide Ledger\n[\s\S]*Hook: The last entry is tomorrow\./);
    await page.getByRole('article',{name:'Idea 3: The Keeper Below'}).getByRole('button',{name:'Refine'}).click();
    const refine=page.getByRole('dialog',{name:'Refine #3: The Keeper Below'});
    await fits();await shot('refine');
    await refine.getByRole('button',{name:'Darker'}).click();
    await page.getByRole('article',{name:'Idea 4: The Keeper Below the Keeper'}).getByText('New version of #3').waitFor();
    await page.getByText('Make #3 darker.').waitFor();

    await showList();
    await page.getByRole('button',{name:'Saved Stories'}).click();
    const story=page.getByRole('article',{name:'Saved story: The Tide Ledger'});
    await story.waitFor();
    await fits();await shot('saved');
    await page.getByRole('searchbox',{name:'Search saved stories'}).fill('nothing like this');
    await page.getByText('No saved story matches.').waitFor();
    await page.getByRole('searchbox',{name:'Search saved stories'}).fill('');
    await page.getByRole('combobox',{name:'Type'}).selectOption('Folklore');
    await page.getByText('No saved story matches.').waitFor();
    await page.getByRole('combobox',{name:'Type'}).selectOption('');
    await story.getByRole('button',{name:'Edit'}).click();
    const edit=page.getByRole('dialog',{name:'Edit saved story'});
    await edit.getByRole('textbox',{name:'Title'}).fill('The Tide Book');
    await edit.getByRole('button',{name:'Save changes'}).click();
    const book=page.getByRole('article',{name:'Saved story: The Tide Book'});
    await book.getByRole('button',{name:'Keep refining'}).click();
    const again=page.getByRole('dialog',{name:'Refine #5: The Tide Book'});
    await again.getByRole('button',{name:'Close'}).click();
    await page.getByRole('article',{name:'Idea 5: The Tide Book'}).getByRole('button',{name:'Saved'}).waitFor();

    await showList();
    await page.getByRole('button',{name:'Options for Ideas about a lighthouse'}).click();
    await page.getByRole('button',{name:'Delete',exact:true}).click();
    await page.getByRole('dialog',{name:'Delete conversation?'}).getByRole('button',{name:'Delete'}).click();
    await page.getByText('No conversations yet.').waitFor({state:'attached'});
    await showList();
    await page.getByRole('button',{name:'Saved Stories',pressed:false}).click();
    await book.getByText('Conversation deleted').waitFor();
    assert.equal(await book.getByRole('button',{name:'Source conversation'}).count(),0);
    await page.reload();
    await book.waitFor();
    await book.getByRole('button',{name:'Delete'}).click();
    await page.getByRole('dialog',{name:'Delete saved story?'}).getByRole('button',{name:'Delete'}).click();
    await page.getByText('Nothing saved yet.',{exact:false}).waitFor();
    await fits();
    assert.equal(p.requests,2,'saving, editing and keep refining use no AI');
    assert.equal((await f.state()).projects.length,0);
    assert.deepEqual(errors,[]);
    await context.close();
  }
});

test('research shows findings and searched sources, and says when a provider cannot search',async t=>{
  const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>chrome.close());
  const page1={url:'https://example.org/lighthouse-keepers',title:'Lighthouse keepers and their logs'};
  for(const [width,height] of [[1280,900],[320,700]]){
    let searches=0;
    const catalog=async()=>[{id:'fixture-model',label:'Fixture',reasoning:['default']}];
    const f=await app(t,{creativeAdapters:{Codex:{catalog,generate:async()=>{throw new Error('not used');}},'Claude Code':{catalog,
      research:async()=>{searches++;return {actualModel:'fixture-model',actualReasoning:null,usage:null,sources:[page1],result:{reply:'What turned up.',
        findings:[{claim:'Keepers wrote a daily log.',kind:'Fact',sources:[page1.url]},{claim:'A keeper vanished at noon.',kind:'Fact',sources:['https://example.org/invented']}],
        cards:[{title:'The Daily Log',premise:'A log with one extra entry.',genre:'Mystery',hook:'',type:'Fact-based',details:'',durationSeconds:60,revises:0,sources:[page1.url]}]}};}}}});
    const route=provider=>f.post('/ai/routes',{default:{provider,model:'fixture-model',reasoning:'default'},overrides:{}});
    await route('Codex');
    const page=await chrome.newPage({viewport:{width,height}}),errors=[];await keepCopyPopups(page);
    page.on('pageerror',e=>errors.push(e.message));
    const shot=async name=>{if(process.env.WANDERER_DISCOVERY_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_DISCOVERY_SCREENSHOT}-${width}-${name}.png`});};
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,`overflow at ${width}px`);
    await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
    await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Story Discovery'}).click();
    await page.getByRole('button',{name:'Research',exact:true}).click();
    await page.getByRole('textbox',{name:'Your story idea'}).fill('Real lighthouse mysteries');
    await page.getByText('Live research needs Claude Code.',{exact:false}).waitFor();
    assert.ok(await page.getByRole('button',{name:'Send',exact:true}).isDisabled());
    await fits();await shot('unavailable');

    await route('Claude Code');
    await page.getByText('Claude Code searches the web',{exact:false}).waitFor();
    await page.getByRole('button',{name:'Send',exact:true}).click();
    const confirm=page.getByRole('dialog',{name:'Send to AI?'});
    await confirm.getByText('will search the web',{exact:false}).waitFor();
    await confirm.getByRole('button',{name:'Send'}).click();
    const research=page.getByRole('region',{name:'Research'});
    await research.getByText('Unverified').waitFor();
    const link=research.getByRole('link',{name:page1.title}).first();
    assert.equal(await link.getAttribute('href'),page1.url);
    assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
    await page.getByRole('article',{name:'Idea 1: The Daily Log'}).getByText('Fact-based · has sources').waitFor();
    assert.equal(await page.locator('a[href*="invented"]').count(),0);
    await research.scrollIntoViewIfNeeded();
    assert.equal(await page.locator('.discovery-composer').evaluate(el=>getComputedStyle(el).position),width>360?'sticky':'static','pinned only where there is room');
    await fits();await shot('research');
    assert.equal(searches,1);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

test('a story fills the normal new-video screen, asks before replacing a draft, and creates only on request',async t=>{
  const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>chrome.close());
  for(const [width,height] of [[1280,900],[390,844]]){
    const p=provider(),f=await app(t,{creativeAdapters:p.adapters});
    await f.post('/ai/routes',{default:{provider:'Codex',model:'fixture-model',reasoning:'default'},overrides:{}});
    const page=await chrome.newPage({viewport:{width,height}}),errors=[];await keepCopyPopups(page);
    page.on('pageerror',e=>errors.push(e.message));
    const shot=async name=>{if(process.env.WANDERER_DISCOVERY_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_DISCOVERY_SCREENSHOT}-${width}-${name}.png`});};
    const discover=()=>page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Story Discovery'}).click();
    await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
    await discover();
    await page.getByRole('textbox',{name:'Your story idea'}).fill('Ideas about a lighthouse');
    await page.getByRole('button',{name:'Send',exact:true}).click();
    await page.getByRole('dialog',{name:'Send to AI?'}).getByRole('button',{name:'Send'}).click();
    await page.getByRole('article',{name:'Idea 1: The Tide Ledger'}).getByRole('button',{name:'Create Project'}).click();
    const title=page.getByRole('textbox',{name:/Project title/}),idea=page.getByRole('textbox',{name:'Story idea'});
    await title.waitFor();
    assert.equal(await title.inputValue(),'The Tide Ledger');
    assert.match(await idea.inputValue(),/a keeper logs what the tide takes[\s\S]*Hook: The last entry is tomorrow\./);
    await shot('create');
    assert.equal((await f.state()).projects.length,0,'filling in creates nothing');
    await idea.fill('My own unfinished notes');

    await discover();
    await page.getByRole('article',{name:'Idea 2: Salt Choir'}).getByRole('button',{name:'Create Project'}).click();
    const replace=page.getByRole('dialog',{name:'Replace your unfinished video?'});
    await replace.getByRole('button',{name:'Keep my draft'}).click();
    await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Create Video'}).click();
    assert.equal(await idea.inputValue(),'My own unfinished notes');
    await discover();
    await page.getByRole('article',{name:'Idea 2: Salt Choir'}).getByRole('button',{name:'Create Project'}).click();
    await replace.getByRole('button',{name:'Replace it'}).click();
    await title.waitFor();
    assert.equal(await title.inputValue(),'Salt Choir');
    await idea.fill('Salt Choir, edited before creating');
    await page.getByRole('button',{name:'Save Brief'}).click();
    await until(async()=>(await f.state()).projects.length===1,'the project was not created');
    const state=await f.state(),[project]=state.projects;
    assert.deepEqual([project.title,project.kind,project.premise],['Salt Choir','Folklore','Salt Choir, edited before creating']);
    assert.deepEqual([state.creative[project.id].draft,state.creative[project.id].approved,state.jobs.filter(j=>j.process!=='discovery').length],[null,null,0],'nothing was generated or approved');
    assert.equal(p.requests,1);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});

test('keyboard focus stays visible and in place, and a reply is announced',async t=>{
  const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>chrome.close());
  const p=provider(),f=await app(t,{creativeAdapters:p.adapters});
  await f.post('/ai/routes',{default:{provider:'Codex',model:'fixture-model',reasoning:'default'},overrides:{}});
  const page=await chrome.newPage({viewport:{width:1280,height:800}});await keepCopyPopups(page);
  await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Story Discovery'}).click();
  await page.getByRole('textbox',{name:'Your story idea'}).fill('Ideas about a lighthouse');
  await page.getByRole('textbox',{name:'Your story idea'}).press('ControlOrMeta+Enter');
  await page.getByRole('dialog',{name:'Send to AI?'}).getByRole('button',{name:'Send'}).click();
  await page.getByRole('status').filter({hasText:'Reply added: 3 story ideas.'}).waitFor({state:'attached'});

  const details=page.getByRole('article',{name:'Idea 1: The Tide Ledger'}).getByRole('button',{name:'View details'});
  await details.press('Enter');
  await page.getByRole('dialog',{name:'The Tide Ledger'}).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.ok(await details.evaluate(el=>el===document.activeElement),'closing a dialog returns to the button that opened it');

  p.hold=true;
  await page.getByRole('textbox',{name:'Your story idea'}).fill('More');
  await page.getByRole('button',{name:'Send',exact:true}).click();
  await page.getByRole('button',{name:'Cancel reply'}).click();
  const again=page.getByRole('button',{name:'Try again'});
  await again.waitFor();
  await page.evaluate(()=>scrollTo(0,0));
  await again.evaluate(el=>el.focus());
  assert.ok(await again.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'the focused button is not behind the message box');
  await page.close();
});

// Linux and some phones draw this text wider than macOS does; Verdana stands in for them.
test('seven tab labels fit narrow phones even in a wide font',async t=>{
  const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>chrome.close());
  const f=await app(t,{creativeAdapters:{}});
  for(const width of [320,360,390]){
    const page=await chrome.newPage({viewport:{width,height:700}});await keepCopyPopups(page);
    await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
    await page.addStyleTag({content:'.sidebar nav button,.sidebar nav button *{font-family:Verdana,sans-serif!important;letter-spacing:.2px!important}'});
    const nav=page.getByRole('navigation',{name:'Main navigation'});
    await nav.getByRole('button',{name:'Story Discovery'}).waitFor();
    assert.deepEqual(await nav.getByRole('button').evaluateAll(buttons=>buttons.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.title)),[],`navigation is clipped at ${width}px`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,`the page overflows at ${width}px`);
    await page.close();
  }
});
