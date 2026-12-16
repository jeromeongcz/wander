// Intelligent Discovery from the form to Make This Video, at desktop and phone widths. A fake provider answers.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app,until} from './helpers/app-fixtures.mjs';

const keys=['synopsis','tone','worldRules','mainCharacter','supportingCharacters','emotionalMotivation','incitingIncident','conflict','escalation','foreshadowing','revelation','ending','finalPayoff','narrationPerspective','visualPotential','productionComplexity','strengths','concerns'];
const story=ending=>({...Object.fromEntries(keys.map(k=>[k,k+' of the ledger'])),ending,productionComplexity:'Medium, two locations',strengths:'A strong first image',concerns:'The middle needs a clue'});
const card=(title,revises,ending)=>({title,premise:title+': the tide lists a person who has not drowned yet.',genre:'Mystery',hook:'The last entry is tomorrow.',type:'Fiction',details:'',durationSeconds:60,revises,story:story(ending)});
function provider(){
  const p={prompts:[],cards:[card('The Tide Ledger',0,'She signs her own name.'),card('Salt Choir',0,'The choir stops.')]};
  p.adapters={Codex:{catalog:async()=>[{id:'fixture-model',label:'Fixture',reasoning:['default']}],
    generate:async(route,prompt,schema)=>{
      p.prompts.push(prompt);
      await new Promise(ok=>setTimeout(ok,200));
      if('guidance' in schema.properties)return {result:{name:'x',guidance:'Open on one impossible rule.',doNotCopy:[]}};
      if('hook' in schema.properties)return {result:Object.fromEntries(Object.entries(schema.properties).map(([k,t])=>[k,t.type==='array'?[]:'x']))};
      return {result:{reply:'Here they are.',cards:p.cards},usage:{input:10,output:5}};
    }}};
  return p;
}

for(const [width,height] of [[1280,900],[390,844],[320,700]])
  test(`stories are discovered with Story DNA, refined, restored and made into a video at ${width}px`,async t=>{
    const p=provider(),f=await app(t,{creativeAdapters:p.adapters}),codex={provider:'Codex',model:'fixture-model',reasoning:'default'};
    assert.equal((await f.post('/ai/routes',{default:codex,overrides:{}})).status,200);
    const id=(await f.post('/discovery/dna',{name:'Strange towns'})).body.id;
    await f.post(`/discovery/dna/${id}/references`,{items:[{title:'One',text:'A town where footprints glow.'}]});
    await f.post(`/discovery/dna/${id}/build`,{confirmRoute:'Codex|fixture-model|default'});
    await until(async()=>(await f.get('/discovery/dna/'+id)).body.status==='ready','profile not built');
    p.prompts.length=0;
    const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
    t.after(()=>chrome.close());
    const page=await chrome.newPage({viewport:{width,height}}),errors=[];
    page.setDefaultTimeout(20000);
    page.on('pageerror',e=>errors.push(e.message));
    const fits=async where=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,`${where} overflows at ${width}px`);
    const shot=async name=>{if(process.env.WANDERER_DNA_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_DNA_SCREENSHOT}-${name}-${width}.png`,fullPage:true});};
    await page.goto(f.url()+'/',{waitUntil:'domcontentloaded'});
    await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Story Discovery'}).click();
    await page.getByRole('textbox',{name:'Your story idea'}).waitFor();

    await page.getByRole('button',{name:'Intelligent',exact:true}).click();
    const form=page.getByRole('form',{name:'Intelligent Discovery'});
    assert.equal(await form.getByRole('button',{name:'3 ideas'}).getAttribute('aria-pressed'),'true','three ideas by default');
    assert.equal(await form.getByRole('button',{name:/ideas?$/}).count(),6,'at most six');
    await form.getByRole('button',{name:/Impossible World/}).click();
    await form.getByLabel('Genre').selectOption('Mystery');
    await form.getByRole('switch',{name:'Use Story DNA'}).check();
    await form.getByRole('checkbox',{name:/Strange towns/}).check();
    assert.equal(await form.getByRole('button',{name:'Balanced'}).getAttribute('aria-pressed'),'true');
    await form.getByRole('button',{name:'Strong'}).click();
    await form.getByRole('button',{name:'2 ideas'}).click();
    await form.getByLabel('Anything else?').fill('No ghosts.');
    await fits('the form');
    await shot('form');
    await form.getByRole('button',{name:'Discover Stories'}).click();
    let ask=page.getByRole('dialog',{name:'Send to AI?'});
    await ask.getByText(/Story DNA/).waitFor();
    assert.equal(p.prompts.length,0,'nothing is sent before confirming');
    await ask.getByRole('button',{name:'Send'}).click();

    let idea=page.getByRole('article',{name:'Idea 1: The Tide Ledger'});
    await idea.waitFor();
    for(const words of ['Impossible World','No ghosts.','Open on one impossible rule.','Strong'])assert.ok(p.prompts[0].includes(words),words);
    await idea.getByText(/Medium, two locations/).waitFor();
    await idea.getByText(/A strong first image/).waitFor();
    await fits('the ideas');
    await shot('ideas');
    await idea.getByRole('button',{name:'View details'}).click();
    let details=page.getByRole('dialog',{name:'The Tide Ledger'});
    await details.getByText('She signs her own name.').waitFor();
    await details.getByRole('heading',{name:'World rules'}).waitFor();
    await fits('the details');
    await shot('details');
    await details.getByRole('button',{name:'Close'}).click();

    // Refine, then go back to the first version.
    p.cards=[card('The Tide Ledger, darker',1,'Nobody signs.')];
    await idea.getByRole('button',{name:'Refine'}).click();
    await page.getByRole('button',{name:'Darker'}).click();
    const newer=page.getByRole('article',{name:'Idea 3: The Tide Ledger, darker'});
    await newer.waitFor();
    assert.equal(await newer.getByRole('button',{name:'Restore this version'}).count(),0,'the newest version has nothing to restore');
    await idea.getByRole('button',{name:'Restore this version'}).click();
    const restored=page.getByRole('article',{name:'Idea 4: The Tide Ledger'});
    await restored.waitFor();

    await restored.getByRole('button',{name:'Create Project'}).click();
    const field=page.getByRole('textbox',{name:'Story idea'});
    await field.waitFor();
    const text=await field.inputValue();
    for(const words of ['Ending: She signs her own name.','World rules: worldRules of the ledger','Concerns: The middle needs a clue'])assert.ok(text.includes(words),words);
    assert.deepEqual(errors,[]);
  });
