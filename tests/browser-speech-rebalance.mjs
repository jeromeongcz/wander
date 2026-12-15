// Rebalancing scene lengths for speech, from Script Writing, in a real browser at desktop and phone widths.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';
import {seedDraft} from './helpers/speech-seed.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';

const words=n=>Array.from({length:n},(_,i)=>'word'+i).join(' ');

test('a rebalance is previewed, confirmed and saved from Script Writing',async t=>{
  const f=await app(t);
  const {body:{id}}=await f.post('/projects',{title:'Rebalance',kind:'Folklore',format:'16:9'}),base='/projects/'+id;
  assert.equal((await f.post(base+'/creative/config',{version:0,config:{...configDefault,duration:10,quality:'Draft',details:{research:'disabled',fields:{'Production plan format':'Sequences'}}}})).status,200);
  const scene=(title,seconds,narration)=>({title,seconds,beat:'B',narration,dialogue:[],characters:['Mara'],environment:'Station',shot:'Wide',art:'Dim',motion:'Still',transition:'Cut',audio:'Radio',sourceIds:[]});
  const draft={title:'Rebalance',logline:'L',storyArc:'A',characters:[{name:'Mara',description:'Keeper.',identity:{id:'char_mara'}}],environments:[{name:'Station',description:'Empty.'}],
    scenes:[scene('Long',4,words(20)),scene('Quiet',6,'')]};
  // A user's own save is refused for speech that does not fit, so this script is stored the way generation stores it.
  seedDraft(f,id,draft);
  const chrome=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox']});
  t.after(()=>chrome.close());
  for(const [width,height] of [[1280,900],[390,844]]){
    const page=await chrome.newPage({viewport:{width,height}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(f.url()+'/#project='+id,{waitUntil:'domcontentloaded'});
    await page.getByRole('tab',{name:/Script Writing/}).click();
    const control=page.getByRole('button',{name:'Review timing fixes · No AI'});
    await control.waitFor({timeout:20000});
    // The timing explanation belongs to the page; the floating bar would cover the script being corrected.
    const gate=page.getByRole('status',{name:'Speech timing gate'});
    await gate.waitFor();
    assert.equal(await page.getByRole('region',{name:'Creative plan actions'}).getByText('Speech timing needs correction before approval').count(),0,'the timing warning floats over the script');
    await control.click();
    const panel=page.getByRole('dialog',{name:'Rebalance timing'});
    await panel.waitFor();
    assert.match(await panel.innerText(),/Long: 4s → 9s/);
    // Every timing popup opens in the middle of the window, including the ones started from the page warning.
    const centred=async dialog=>{const box=await dialog.boundingBox();
      assert.ok(Math.abs(box.x-(width-box.x-box.width))<=2&&Math.abs(box.y-(height-box.y-box.height))<=2,`popup is not centred at ${width}px: ${JSON.stringify(box)}`);};
    await centred(panel);
    await panel.getByRole('button',{name:'Cancel'}).click();
    await panel.waitFor({state:'detached'});
    await page.getByRole('button',{name:'Preview rebalance · No AI'}).click();
    await panel.waitFor();
    await centred(panel);
    assert.match(await panel.innerText(),/Quiet: 6s → 1s/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=width,'no sideways scrolling');
    if(process.env.WANDERER_REBALANCE_SCREENSHOT)await panel.screenshot({path:`${process.env.WANDERER_REBALANCE_SCREENSHOT}-${width}.png`});
    // Cancelling changes nothing; the phone pass is only a preview.
    await panel.getByRole('button',{name:'Cancel'}).click();
    await panel.waitFor({state:'detached'});
    assert.deepEqual((await f.state()).creative[id].draft.scenes.map(s=>s.seconds),[4,6],'cancelling saves nothing');
    assert.deepEqual(errors,[]);
    await page.close();
  }
  // Applying happens once, after both previews, so the phone pass still sees the original lengths.
  const page=await chrome.newPage({viewport:{width:1280,height:900}});
  await page.goto(f.url()+'/#project='+id,{waitUntil:'domcontentloaded'});
  await page.getByRole('tab',{name:/Script Writing/}).click();
  await page.getByRole('button',{name:'Review timing fixes · No AI'}).click();
  const panel=page.getByRole('dialog',{name:'Rebalance timing'});
  await panel.waitFor();
  await panel.getByRole('button',{name:'Apply changes'}).click();
  await panel.waitFor({state:'detached'});
  const saved=(await f.state()).creative[id].draft;
  assert.deepEqual(saved.scenes.map(s=>s.seconds),[9,1]);
  assert.equal(saved.scenes[0].narration,words(20),'the wording is unchanged');
  await page.close();
});
