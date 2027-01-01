import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';

// Exercise the real card and picker with local reference responses, without a provider or project changes.
test('video character cards show drawings and choose existing looks',async t=>{
  const draft={characters:[{name:'Lia',description:'A young woman',identity:{id:'lia',fields:{Age:'22',Hair:'Long brown hair',Clothing:'Yellow blouse and blue skirt'}}},{name:'Noel',description:'An elderly man',identity:{id:'noel',fields:{Age:'72',Hair:'Short gray hair',Clothing:'Green shirt and dark trousers'}}}],environments:[{name:'Kitchen',identity:{id:'kitchen',fields:{}}},{name:'Sala',identity:{id:'sala',fields:{}}}],props:[{id:'cup',name:'Cup'},{id:'plate',name:'Plate'}],scenes:[],
    stickDesigns:{characters:[],models:[],looks:{'place-kitchen':1,'place-sala':2,cup:0,plate:1},movements:[],effects:[],approved:{}}};
  const bundle=await build({stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`import React from 'react';import {createRoot} from 'react-dom/client';
      import {VideoCharacterReferences} from './app/client/scene-production/video-character-references.tsx';
      import './app/client/studio.css';import './app/client/scene-production/video-stage.css';
      const draft=${JSON.stringify(draft)};const production={project:{id:'p',format:'16:9'},sheet:{renderingStyle:'Cinematic Cartoon'},setWork:()=>{},setPreview:()=>{},refresh:()=>{},makePreview:async()=>{window.previewCalls=(window.previewCalls??0)+1;return true;},busy:false};
      createRoot(document.getElementById('root')).render(React.createElement(VideoCharacterReferences,{production,references:location.search?undefined:{document:{draft}}}));`},
    bundle:true,write:false,outfile:'bundle.js',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});
  const server=createServer((req,res)=>{const ext=req.url==='/bundle.js'?'js':req.url==='/bundle.css'?'css':null;
    if(ext){res.setHeader('Content-Type',ext==='js'?'text/javascript':'text/css');return res.end(bundle.outputFiles.find(f=>f.path.endsWith('.'+ext)).contents);}
    res.setHeader('Content-Type','text/html');res.end('<link rel="stylesheet" href="/bundle.css"><div id="root"></div><script src="/bundle.js"></script>');});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER??'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox']});t.after(()=>browser.close());
  for(const width of [1280,390]){
    const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.setDefaultTimeout(60000);page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    let selections={},lastChanges=[];
    await page.route('**/api/state?project=p',route=>route.fulfill({json:{creative:{p:{draft}}}}));
    await page.route('**/api/projects/p/sequences/video-characters',async route=>{
      if(route.request().method()==='POST'){
        const body=route.request().postDataJSON();lastChanges=body.changes;
        for(const change of body.changes){const key=change.kind==='character'?change.target:'model:'+change.target;
          if(change.source)selections[key]={source:change.source,label:change.source==='scene:noel'?'Noel':change.source,bundle:{look:7}};else delete selections[key];}
      }
      await route.fulfill({json:{version:'v',characters:[{id:'lia',name:'Lia'},{id:'noel',name:'Noel'}],environments:[{id:'place-kitchen',name:'Kitchen'},{id:'place-sala',name:'Sala'}],objects:[{id:'cup',name:'Cup'},{id:'plate',name:'Plate'}],library:[],selections}});
    });
    await page.goto('http://127.0.0.1:'+server.address().port+'/character-test'+(width===390?'?fallback=1':''),{waitUntil:'domcontentloaded',timeout:120000});
    await page.getByText('References',{exact:true}).click();
    await page.getByText('Characters',{exact:true}).click();
    const card=page.getByRole('group',{name:'Lia',exact:true});await card.locator('canvas').waitFor();
    const noel=page.getByRole('group',{name:'Noel',exact:true});
    const pixels=locator=>locator.locator('canvas').evaluate(c=>c.toDataURL());
    await page.waitForFunction(()=>[...document.querySelectorAll('.ref-tile canvas')].every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n!==0)));
    assert.notEqual(await pixels(card),await pixels(noel),'different scene characters must have different drawings');
    assert.equal(await card.getByRole('button',{name:'Choose for Lia'}).isEnabled(),true);
    assert.equal(await card.getByRole('button').count(),1);
    await card.getByRole('button',{name:'Choose for Lia'}).click();
    const dialog=page.getByRole('dialog',{name:'Choose a look for Lia'});
    await dialog.getByRole('button',{name:'Use Noel'}).click();
    await card.getByText('Pending · Noel').waitFor();
    assert.deepEqual(selections,{});
    await page.getByText('Environments',{exact:true}).click();
    await page.getByText('Objects',{exact:true}).click();
    await page.getByRole('group',{name:'Cup'}).locator('canvas').waitFor();
    await page.getByRole('button',{name:'Choose for Kitchen'}).click();
    await page.getByRole('dialog').getByRole('button',{name:'Use Sala'}).click();
    await page.getByRole('button',{name:'Choose for Cup'}).click();
    await page.getByRole('dialog').getByRole('button',{name:'Use Plate'}).click();
    await page.getByRole('button',{name:'Save and Reload Preview'}).click();
    await card.getByText('Noel',{exact:true}).waitFor();
    assert.equal(lastChanges.length,3);
    await page.waitForFunction(()=>window.previewCalls===1);
    await card.getByRole('button',{name:'Choose for Lia'}).click();
    await dialog.getByRole('button',{name:'Restore scene reference'}).click();
    await page.getByRole('button',{name:'Save and Reload Preview'}).click();
    await card.getByText('From scene').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);await page.close();
  }
});
