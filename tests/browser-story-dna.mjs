// Story DNA: making a profile from pasted text and building it, at desktop and phone widths. A fake provider answers.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until} from './helpers/app-fixtures.mjs';
import {CreativeError} from '../app/server/creative/providers.mjs';

function provider(){
  const p={requests:0,failOn:null};
  const fields=['hook','premisePresentation','informationWithheld','storyMechanism','escalation','foreshadowing','revelation','endingTechnique','charactersAndStakes','emotionalAnchor','humor','narrationStyle','pacing','visualStorytelling'];
  p.adapters={Codex:{catalog:async()=>[{id:'fixture-model',label:'Fixture',reasoning:['default']}],
    generate:async(route,prompt,schema)=>{
      p.requests++;
      await new Promise(r=>setTimeout(r,150));
      if(p.failOn&&prompt.includes(p.failOn)){p.failOn=null;throw new CreativeError(502,'Codex stopped before answering.','provider');}
      const result='guidance' in schema.properties?{name:'x',guidance:'Open on a huge impossible premise, then make it personal.',doNotCopy:['a town on a swing']}
        :{...Object.fromEntries(fields.map(k=>[k,k])),doNotCopy:['a lantern']};
      return {result,usage:{input:10,output:5}};
    }}};
  return p;
}

for(const [width,height] of [[1280,900],[390,844],[320,700]])
  test(`a Story DNA profile is made from pasted stories, built, edited and deleted at ${width}px`,async t=>{
    const p=provider(),f=await app(t,{creativeAdapters:p.adapters});
    assert.equal((await f.post('/ai/routes',{default:{provider:'Codex',model:'fixture-model',reasoning:'default'},overrides:{}})).status,200);
    const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
    t.after(()=>chrome.close());
    const page=await chrome.newPage({viewport:{width,height}}),errors=[];
    page.setDefaultTimeout(20000);
    page.on('pageerror',e=>errors.push(e.message));
    const phone=width<=870;
    const fits=async where=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,`${where} overflows at ${width}px`);
    await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
    await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Story Discovery'}).click();
    if(phone)await page.getByRole('button',{name:'Conversations'}).click();
    await page.getByRole('complementary',{name:'Conversations'}).getByRole('button',{name:'Story DNA'}).click();
    const dna=page.getByRole('region',{name:'Story DNA'});
    await dna.getByText('No profiles yet.').waitFor();

    await dna.getByRole('button',{name:'New profile'}).click();
    let dialog=page.getByRole('dialog',{name:'New Story DNA profile'});
    await dialog.getByLabel('Name').fill('Strange towns');
    await dialog.getByRole('button',{name:'Create profile'}).click();
    await dna.getByRole('heading',{name:'Strange towns'}).waitFor();
    assert.equal(await dna.getByRole('button',{name:'Build DNA'}).isDisabled(),true,'nothing to build from yet');

    await dna.getByRole('button',{name:'Add references'}).click();
    dialog=page.getByRole('dialog',{name:'Add references'});
    await dialog.getByLabel('Text').fill('## Video 01\nA town where footprints glow.\n\n## Video 02\nA town on a swing.\n\n## Video 03\nA town where lies leave scars.');
    await dialog.getByText('3 stories found').waitFor();
    await dialog.getByRole('button',{name:'Add 3 references'}).click();
    await dialog.waitFor({state:'detached'});
    const refs=dna.getByRole('list',{name:'References'}).getByRole('listitem');
    await until(async()=>await refs.count()===3,'references were not added');
    await refs.first().getByText('Not read yet').waitFor();
    await fits('the profile');

    // One reference fails; the others are kept and only it is retried.
    p.failOn='swing';
    await dna.getByRole('button',{name:'Build DNA'}).click();
    let ask=page.getByRole('dialog',{name:'Build Story DNA?'});
    assert.equal(p.requests,0,'nothing is sent before confirming');
    await ask.getByText(/text of 3 references/).waitFor();
    await ask.getByRole('button',{name:'Send'}).click();
    await refs.nth(1).getByText('Codex stopped before answering.').waitFor();
    assert.equal(p.requests,3);
    await refs.nth(1).getByRole('button',{name:'Retry'}).click();
    await page.getByRole('dialog',{name:'Build Story DNA?'}).getByRole('button',{name:'Send'}).click();
    await dna.getByText('Open on a huge impossible premise, then make it personal.').waitFor();
    assert.equal(p.requests,5);
    await dna.getByText('Ready',{exact:true}).waitFor();

    // Correct a reference, then undo it.
    await refs.first().getByRole('button',{name:'View'}).click();
    dialog=page.getByRole('dialog',{name:'Video 01'});
    await dialog.getByLabel('Text').fill('A town where footprints glow at night.');
    await dialog.getByRole('button',{name:'Save correction'}).click();
    await dialog.waitFor({state:'detached'});
    await dna.getByText('Needs update',{exact:true}).waitFor();
    await refs.first().getByRole('button',{name:'View'}).click();
    dialog=page.getByRole('dialog',{name:'Video 01'});
    await dialog.getByRole('button',{name:'Undo corrections'}).click();
    await dialog.waitFor({state:'detached'});
    await dna.getByText('Ready',{exact:true}).waitFor();

    // Edit the DNA, then go back to the first version.
    await dna.getByRole('button',{name:'Edit DNA'}).click();
    dialog=page.getByRole('dialog',{name:'Edit DNA'});
    await dialog.getByLabel('Storytelling guidance').fill('My own rules.');
    await dialog.getByRole('button',{name:'Save as new version'}).click();
    await dna.getByText('My own rules.').waitFor();
    await dna.getByText('Earlier versions').click();
    await dna.getByRole('button',{name:'Restore version 1'}).click();
    await dna.getByText('Version 3').waitFor();
    await fits('a built profile');
    if(process.env.WANDERER_DNA_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_DNA_SCREENSHOT}-${width}.png`,fullPage:true});

    await page.reload({waitUntil:'domcontentloaded'});
    await dna.getByRole('heading',{name:'Strange towns'}).waitFor();

    await dna.getByRole('button',{name:'Delete profile'}).click();
    await page.getByRole('dialog',{name:'Delete profile?'}).getByRole('button',{name:'Delete'}).click();
    await dna.getByText('No profiles yet.').waitFor();
    assert.deepEqual(errors,[]);
  });
