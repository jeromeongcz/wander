// Switching a finished project to Storytime Stickman from Scene Production, at phone width.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {stickProject} from './helpers/stick-project.mjs';
import {readyLooks} from '../app/shared/stick/ready-looks.mjs';
import {styles} from '../app/shared/stick/build.mjs';
import {readyOutdoors} from '../app/shared/stick/ready-places.mjs';


test('the artwork style is changed in place, references explain it, and nothing is lost',async t=>{
  const f=await stickProject(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const {draft,version}=await f.doc();draft.stickDesigns.characters=[];await f.ok(`/projects/${f.id}/creative/draft`,{version,draft});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  const drawn=page.getByRole('group',{name:'How it is drawn'}),style=drawn.locator('select').first();
  await style.selectOption('Storytime Stickman');
  for(let i=0;i<60&&(await f.ok(`/projects/${f.id}/sequences`)).renderingStyle!=='Storytime Stickman';i++)await page.waitForTimeout(250);
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'References'}).click();
  await page.getByText(/people are drawn from their descriptions.*Someone who has a design wears what the design shows/).waitFor({timeout:20000});await page.getByText('from description',{exact:true}).waitFor();
  assert.equal(await page.getByText(/Not designed yet/).count(),0);assert.equal(await style.inputValue(),'Storytime Stickman');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/ui-style.png',fullPage:true});
  assert.ok((await f.doc()).approved);
  // Choosing a look: a tab for each kind, one list at a time, and the look is used.
  await page.getByRole('button',{name:'Choose for Mira'}).click();const picker=page.getByRole('dialog',{name:'Choose for Mira'}),tab=name=>picker.getByRole('tab',{name,exact:true});
  assert.deepEqual((await picker.getByRole('tab').allInnerTexts()).sort(),['Comic men','Comic women','Men & boys','Men’s heads','My library','Women & girls','Women’s heads']);assert.equal(await picker.getByRole('tabpanel').count(),1);
  await tab('Men & boys').click();assert.equal(await picker.getByRole('button',{name:/^Use /}).count(),readyLooks.filter(l=>!l.gone&&!l.sheet&&!l.look.fem&&!l.look.face).length);
  await tab('Comic women').click();assert.equal(await picker.getByRole('button',{name:/^Use Comic /}).count(),10);
  await tab('My library').click();await picker.getByText(/Nothing saved yet/).waitFor();assert.equal(await picker.getByRole('button',{name:/^Use /}).count(),0);
  await tab('Women & girls').click();assert.equal(await tab('Women & girls').getAttribute('aria-selected'),'true');assert.equal(await picker.getByRole('button',{name:/^Use /}).count(),readyLooks.filter(l=>!l.gone&&!l.sheet&&l.look.fem&&!l.look.face).length);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await picker.getByRole('button',{name:'Use Two braids'}).click();
  await page.getByText('ready-made',{exact:true}).waitFor();const looks=async()=>Object.values((await f.doc()).draft.stickDesigns.looks??{});for(let i=0;i<40&&!(await looks()).length;i++)await page.waitForTimeout(250);
  assert.deepEqual(await looks(),[9]);
  // A head shape goes on top of the chosen hair, and the round one takes it off again.
  const heads=async()=>Object.values((await f.doc()).draft.stickDesigns.heads??{}),wear=async(name,want)=>{await page.getByRole('button',{name:'Choose for Mira'}).click();await tab('Women’s heads').click();assert.equal(await picker.getByRole('button',{name:/^Use /}).count(),6);if(process.env.ACCEPT_OUT&&want.length)await page.screenshot({path:process.env.ACCEPT_OUT+'/ui-heads.png'});await picker.getByRole('button',{name:'Use '+name}).click();for(let i=0;i<40&&(await heads()).length!==want.length;i++)await page.waitForTimeout(250);assert.deepEqual(await heads(),want);assert.deepEqual(await looks(),[9]);};
  await wear('Heart-shaped head',['heart']);await wear('Round head',[]);
  assert.deepEqual(errors,[]);
});
test('the homes the app draws are not offered to a location any more, and a project that has one keeps it',async t=>{
  const f=await stickProject(t);
  // The project was given the seaside house before.
  const {draft,version}=await f.doc(),designs=draft.stickDesigns??{characters:[],models:[],movements:[],effects:[],approved:{}};await f.ok(`/projects/${f.id}/creative/draft`,{version,draft:{...draft,stickDesigns:{...designs,looks:{...designs.looks,['place-'+draft.environments[0].identity.id]:2}}}});
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));for(const [i,name] of ['Harap ng asul na bahay','Asul na bahay: Sala','Asul na bahay: Kusina'].entries())db.prepare('INSERT INTO stick_library VALUES (?,?,?,?,?)').run(randomUUID(),'location',name,JSON.stringify({id:'place-'+i,name,category:'object',shapes:[{type:'rect',color:['#7fb2cf','#cf7f7f','#7fcf8a'][i],points:[-8,-1,8,8],width:.1,glow:false}],parts:[],seats:[]}),i);db.close();
  await page.goto(f.url+'/#project='+f.id,{waitUntil:'domcontentloaded'});
  await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Scene Production/}).click();
  await page.getByRole('group',{name:'How it is drawn'}).locator('select').first().selectOption('Cinematic Cartoon');
  for(let i=0;i<60&&(await f.ok(`/projects/${f.id}/sequences`)).renderingStyle!=='Cinematic Cartoon';i++)await page.waitForTimeout(250);
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'References'}).click();
  await page.getByRole('button',{name:'Choose environment for Forest'}).click();const picker=page.getByRole('dialog',{name:'Choose environment for Forest'});
  assert.deepEqual(await picker.getByRole('tab').allInnerTexts(),['My library','Outside Environments']);const home=picker.getByRole('group',{name:'Views of Asul na bahay'});await home.waitFor();
  if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/ui-homes.png'});
  // The pictures have the shape of the video, and a saved home is one card with its views.
  const [w,h]=(await f.ok('/state')).projects.find(p=>p.id===f.id).format.split(':').map(Number),shapes=()=>picker.locator('canvas').evaluateAll(all=>all.map(c=>c.width/c.height)),fits=async count=>{const all=await shapes();assert.equal(all.length,count);assert.ok(all.every(r=>Math.abs(r-w/h)<.01),all.join());};
  await picker.locator('canvas').waitFor();await fits(1);
  assert.deepEqual(await home.getByRole('button').allInnerTexts(),['Harap','Sala','Kusina']);const seen=()=>picker.locator('canvas').evaluate(c=>c.toDataURL()),front=await seen();await home.getByRole('button',{name:'Kusina'}).click();await picker.getByRole('button',{name:'Use saved Asul na bahay: Kusina',disabled:false}).waitFor();assert.notEqual(await seen(),front);
  await picker.getByRole('tab',{name:'Outside Environments'}).click();assert.equal(await picker.getByRole('button',{name:/^Use /}).count(),readyOutdoors.length);await fits(readyOutdoors.length);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.keyboard.press('Escape');await picker.waitFor({state:'detached'});
  const tile=page.getByRole('group',{name:'Forest',exact:true});await tile.getByText('ready-made',{exact:true}).waitFor();await tile.getByLabel('Forest reference').waitFor();
  const looks=async()=>Object.entries((await f.doc()).draft.stickDesigns.looks??{}).filter(([id])=>id.startsWith('place-')).map(([,n])=>n);for(let i=0;i<40&&!(await looks()).length;i++)await page.waitForTimeout(250);
  assert.deepEqual(await looks(),[2]);
  // One shot in that place shows the kitchen of the same house; the location itself keeps its view.
  await page.getByRole('group',{name:'Production workspaces'}).getByRole('button',{name:'Motion & Animation'}).click();await page.getByRole('button',{name:'Open scene Walk'}).click();await page.getByRole('button',{name:'Open shot Walk'}).click();
  const staging=page.getByRole('region',{name:'Shot staging'}),view=staging.getByRole('group',{name:'View of the home'});assert.equal(await view.getByRole('button',{name:'Outside'}).getAttribute('aria-pressed'),'true');
  await view.getByRole('button',{name:'Kitchen'}).click();if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/ui-shot-view.png',fullPage:true});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await staging.getByRole('button',{name:'Save shot'}).click();
  const stage=async()=>(await f.ok(`/projects/${f.id}/sequences`)).shots[0].stage;for(let i=0;i<40&&!(await stage()).homeView;i++)await page.waitForTimeout(250);
  assert.equal((await stage()).homeView,'kitchen');assert.deepEqual(await looks(),[2]);
  assert.deepEqual(errors,[]);
});
test('a character is seen from every side in its popup, gets another hairstyle there and is given to a project',async t=>{
  const f=await stickProject(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  await f.ok(`/projects/${f.id}/sequences/artwork-style`,{renderingStyle:'Storybook Cartoon 3D'});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(f.url,{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Assets',exact:true}).click();
  // A click on the picture of the card itself opens the popup.
  const kinds=page.getByRole('tablist',{name:'Kinds of characters'}),enlarge=name=>page.getByRole('region',{name,exact:true}).locator('canvas').click(),popup=name=>page.getByRole('dialog',{name,exact:true});
  const picture=box=>box.locator('.artwork-results-body>canvas').evaluate(c=>c.toDataURL()),shoot=async name=>{if(process.env.ACCEPT_OUT)await page.screenshot({path:`${process.env.ACCEPT_OUT}/popup-${name}.png`});};
  const designs=async()=>(await f.doc()).draft.stickDesigns;
  // A style without profiles offers no left and right; its other hairstyles are the cards of the same list.
  await kinds.getByRole('tab',{name:'Men & boys'}).click();await enlarge('Crew cut');
  assert.deepEqual(await popup('Crew cut').getByRole('group',{name:'Sides of Crew cut'}).getByRole('button').allTextContents(),['Front','Back']);await shoot('cinematic');
  await popup('Crew cut').getByRole('button',{name:'Bowl cut'}).click();await popup('Bowl cut').waitFor();await page.keyboard.press('Escape');await popup('Bowl cut').waitFor({state:'detached'});
  await page.locator('.media-bar label',{hasText:/^Art style/}).locator('select').selectOption('Storybook Cartoon 3D');
  for(const [tab,name] of [['Storybook men','Close Crew'],['Storybook characters','Little girl']]){await kinds.getByRole('tab',{name:tab,exact:true}).click();await page.setViewportSize({width:390,height:660});await enlarge(name);await popup(name).waitFor();await page.waitForTimeout(400);await shoot(name);
    // Also in a low window the popup opens on the person, with the chosen hairstyle in its row.
    assert.deepEqual(await popup(name).evaluate(e=>{const b=e.querySelector('.person-hair [aria-pressed=true]').getBoundingClientRect(),r=e.querySelector('.person-hair>div').getBoundingClientRect();return [e.querySelector('.artwork-results-body').scrollTop,b.left>=r.left-1&&b.right<=r.right+1];}),[0,true]);await page.setViewportSize({width:390,height:844});await page.keyboard.press('Escape');}
  await enlarge('Tita');const tita=popup('Tita'),sides=tita.getByRole('group',{name:'Sides of Tita'}),seen=new Set();
  for(const side of ['Front','Left side','Back','Right side']){await sides.getByRole('button',{name:side}).click();assert.equal(await sides.getByRole('button',{name:side}).getAttribute('aria-pressed'),'true');await page.waitForTimeout(150);seen.add(await picture(tita));await shoot('tita-'+side);}
  assert.equal(seen.size,4);
  await sides.getByRole('button',{name:'Front'}).click();const hair=tita.getByRole('group',{name:'Hairstyle'});await hair.getByRole('button',{name:'Shoulder Braid'}).click();await page.waitForTimeout(150);assert.ok(!seen.has(await picture(tita)));await shoot('tita-braid');
  // An action moves in the popup, from the sides it can be seen from, and Stand is the still picture again.
  const actions=tita.getByRole('group',{name:'Action'}),act=name=>actions.getByRole('button',{name,exact:true}).click(),moves=async()=>{const one=await picture(tita);await page.waitForTimeout(400);return one!==await picture(tita);},still=await picture(tita);
  assert.equal(await actions.getByRole('button',{name:'Stand'}).getAttribute('aria-pressed'),'true');assert.equal(await moves(),false);
  for(const name of ['Walk','Run','Talk','Wave']){await act(name);assert.ok(await moves(),name);await shoot('tita-'+name);}
  await sides.getByRole('button',{name:'Back'}).click();await act('Walk');assert.ok(await moves());await shoot('tita-walk-back');
  await act('Sit');assert.equal(await sides.getByRole('button',{name:'Front'}).getAttribute('aria-pressed'),'true');assert.ok(await sides.getByRole('button',{name:'Back'}).isDisabled());await page.waitForTimeout(200);await shoot('tita-Sit');
  // Windows with its animation effects off asks for less motion; an action chosen by hand still plays.
  await page.emulateMedia({reducedMotion:'reduce'});await act('Walk');await page.waitForTimeout(200);assert.ok(await moves());await page.emulateMedia({reducedMotion:null});
  await act('Stand');await page.waitForTimeout(200);assert.equal(await picture(tita),still);
  // The popup asks for whom it is, and stays open to say what happened.
  const add=tita.getByRole('button',{name:'Add to project'});await add.click();await tita.getByText(/Choose the project and the character/).waitFor();assert.ok(await add.isDisabled());
  await tita.locator('label',{hasText:/^Project/}).locator('select').selectOption(f.id);await tita.getByLabel('Use for this character').selectOption({label:'Mira'});await shoot('tita-project');
  for(const [width,height] of [[390,844],[1366,768],[360,640]]){await page.setViewportSize({width,height});assert.ok(await tita.evaluate(e=>{const b=e.getBoundingClientRect(),body=e.querySelector('.artwork-results-body');return b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight&&body.scrollWidth<=body.clientWidth;}),'popup fits '+width);await shoot('size-'+width);}
  await add.click();await tita.getByText(/Tita is now Mira/).waitFor();await shoot('tita-done');const n=name=>6+readyLooks.findIndex(l=>l.name===name);
  assert.deepEqual([Object.values((await designs()).looks),Object.values((await designs()).hairs)],[[n('Tita')],[n('Cousin girl')]]);
  // Their own hair takes the other one off again.
  await hair.getByRole('button',{name:'Own hair'}).click();await add.click();for(let i=0;i<40&&(await designs()).hairs;i++)await page.waitForTimeout(250);assert.equal((await designs()).hairs,undefined);
  assert.deepEqual(errors,[]);
});
test('the characters of Cinematic Cartoon 3D have the same popup: every side, hairstyles and actions',async t=>{
  const f=await stickProject(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  await f.ok(`/projects/${f.id}/sequences/artwork-style`,{renderingStyle:'Cinematic Cartoon 3D'});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(f.url,{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Assets',exact:true}).click();
  await page.locator('.media-bar label',{hasText:/^Art style/}).locator('select').selectOption('Cinematic Cartoon 3D');
  await page.getByRole('tablist',{name:'Kinds of characters'}).getByRole('tab',{name:'Cinematic characters'}).click();
  const name='Cinematic woman';await page.getByRole('region',{name,exact:true}).locator('canvas').click();const box=page.getByRole('dialog',{name,exact:true}),press=(group,button)=>box.getByRole('group',{name:group}).getByRole('button',{name:button,exact:true}).click(),picture=()=>box.locator('.artwork-results-body>canvas').evaluate(c=>c.toDataURL()),seen=new Set();
  for(const side of ['Front','Left side','Back','Right side']){await press('Sides of '+name,side);await page.waitForTimeout(150);seen.add(await picture());}
  assert.equal(seen.size,4);
  for(const action of ['Walk','Run','Talk']){await press('Action',action);const one=await picture();await page.waitForTimeout(400);assert.notEqual(await picture(),one,action);}
  await box.getByRole('group',{name:'Hairstyle'}).getByRole('button',{name:'Twin Braids'}).click();if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+'/popup-cinema.png'});
  await box.getByRole('button',{name:'Add to project'}).click();await box.locator('label',{hasText:/^Project/}).locator('select').selectOption(f.id);await box.getByLabel('Use for this character').selectOption({label:'Mira'});
  await box.getByRole('button',{name:'Add to project'}).click();await box.getByText(/Cinematic woman is now Mira/).waitFor();
  const n=of=>6+readyLooks.findIndex(l=>l.name===of),{looks,hairs}=(await f.doc()).draft.stickDesigns;assert.deepEqual([Object.values(looks),Object.values(hairs)],[[n(name)],[n('Twin Braids')]]);
  assert.deepEqual(errors,[]);
});
test('Artwork & Media lists characters, homes, places and atmosphere, and gives them to a project',async t=>{
  const f=await stickProject(t),browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  // Places saved from a project: rooms and their front are one card. Only saved homes are listed.
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite')),design=id=>JSON.stringify({id,name:id,category:'object',shapes:[{type:'rect',color:'#7fb2cf',points:[-8,-1,8,8],width:.1,glow:false}],parts:[],seats:[]});
  for(const [i,name] of ['Harap ng asul na bahay','Asul na bahay: Sala'].entries())db.prepare('INSERT INTO stick_library VALUES (?,?,?,?,?)').run(randomUUID(),'location',name,design('place-'+i),i);
  db.close();
  const all=[];page.on('request',r=>{if(r.method()==='GET'&&r.url().endsWith('/api/stick-library'))all.push(r.url());});
  await page.goto(f.url,{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Assets',exact:true}).click();
  const inner=page.getByRole('tablist',{name:'Artwork and media'}),open=name=>inner.getByRole('tab',{name}).click(),project=page.locator('.media-bar label',{hasText:/^Project/}).locator('select'),looks=async()=>(await f.doc()).draft.stickDesigns.looks??{};
  const see=async name=>{for(const [size,width,height] of [['phone',390,844],['desktop',1898,980]]){await page.setViewportSize({width,height});await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' '+size);if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+`/media-${name}-${size}.png`});}
    // On a desktop the cards use the whole width, not the narrow column of a text form.
    if(name!=='artwork')assert.ok(await page.locator('.media-grid').evaluate(e=>e.getBoundingClientRect().width>innerWidth*.7),name);};
  // Any picture opens large, inside the window, and closes with Escape.
  const enlarge=async(name,shown='canvas')=>{for(const [width,height] of [[390,844],[1898,980]]){await page.setViewportSize({width,height});const small=await page.getByRole('button',{name:'Enlarge '+name,exact:true}).locator(shown).boundingBox();await page.getByRole('button',{name:'Enlarge '+name,exact:true}).click();
    const popup=page.getByRole('dialog',{name,exact:true});await popup.waitFor();const box=await popup.locator(shown).first().boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height,name+' fits '+width);if(width>1000)assert.ok(box.height>small.height,name+' is larger');
    if(process.env.ACCEPT_OUT)await page.screenshot({path:`${process.env.ACCEPT_OUT}/large-${name}-${width}.png`});await page.keyboard.press('Escape');await popup.waitFor({state:'detached'});}};
  assert.deepEqual(await inner.getByRole('tab').allInnerTexts(),['Characters','Houses & Interiors','Outside Environments','Objects','Atmosphere','Artwork Designs']);
  const kinds=page.getByRole('tablist',{name:'Kinds of characters'});assert.deepEqual((await kinds.getByRole('tab').allInnerTexts()).sort(),['Comic men','Comic women','Men & boys','Men’s heads','Women & girls','Women’s heads']);
  const art=page.locator('.media-bar label',{hasText:/^Art style/}).locator('select');assert.deepEqual(await art.locator('option').allInnerTexts(),styles);
  await art.selectOption('Storybook Cartoon 3D');for(const [name,file,count=8] of [['Storybook men','book-men',18],['Storybook women','book-women',17],['Storybook boys','book-boys'],['Storybook characters','book-characters',13]]){await kinds.getByRole('tab',{name,exact:true}).click();assert.equal(await page.locator('.media-card').count(),count);await see(file);}
  await art.selectOption('Cinematic Cartoon 3D');for(const [name,file,count] of [['Cinematic characters','cinema-characters',10],['Cinematic men','cinema-men',18]]){await kinds.getByRole('tab',{name,exact:true}).click();assert.equal(await page.locator('.media-card').count(),count);await see(file);}
  await art.selectOption('Storytime Stickman');await see('styles');await art.selectOption('Cinematic Cartoon');
  await kinds.getByRole('tab',{name:'Men & boys'}).click();assert.equal(await page.locator('.media-card').count(),readyLooks.filter(l=>!l.gone&&!l.sheet&&!l.look.fem&&!l.look.face).length);await see('characters');for(const [name,file] of [['Men’s heads','men-heads'],['Women’s heads','women-heads']]){await kinds.getByRole('tab',{name,exact:true}).click();assert.equal(await page.locator('.media-card').count(),6);await see(file);}
  await kinds.getByRole('tab',{name:'Men & boys'}).click();await enlarge(readyLooks.find(l=>!l.gone&&!l.sheet&&!l.look.fem&&!l.look.face).name);
  await open('Houses & Interiors');assert.equal(await page.locator('.media-card').count(),1);
  const mine=page.locator('.media-card').first();assert.deepEqual(await mine.getByRole('group',{name:'Views of Asul na bahay'}).getByRole('button').allInnerTexts(),['Harap','Sala']);await mine.getByRole('button',{name:'Sala',exact:true}).click();
  const use=name=>page.getByRole('button',{name:'Use '+name,exact:true});await see('homes');
  // A home opens large, like a character: every view, hour and weather, inside the window.
  const zoom=mine.getByRole('button',{name:'Enlarge Asul na bahay: Sala',exact:true}),big=page.getByRole('dialog',{name:'Asul na bahay',exact:true}),pick=(group,name)=>big.getByRole('group',{name:group}).getByRole('button',{name,exact:true}),drawn=()=>big.locator('canvas').evaluate(c=>c.toDataURL());
  await zoom.click();await big.waitFor();assert.deepEqual(await big.getByRole('group',{name:'Time of day'}).getByRole('button').allInnerTexts(),['As drawn','Early morning','Day','Midday','Afternoon','Sunset','Night']);
  assert.equal(await big.getByRole('group',{name:'Views of Asul na bahay'}).getByRole('button',{pressed:true}).innerText().then(t=>t.toLowerCase()),'sala');await page.waitForTimeout(400);const asDrawn=await drawn();
  await pick('Time of day','Night').click();await page.waitForTimeout(400);assert.notEqual(await drawn(),asDrawn);assert.equal(await pick('Time of day','Night').getAttribute('aria-pressed'),'true');
  await page.waitForTimeout(400);const calm=await drawn();await page.waitForTimeout(400);assert.equal(await drawn(),calm,'nothing moves without an atmosphere');
  for(const name of ['Smoke','Rain']){await pick('Atmosphere',name).click();await page.waitForTimeout(500);const seen=await drawn();await page.waitForTimeout(500);assert.notEqual(await drawn(),seen,name+' moves');}
  for(const [width,height] of [[390,844],[1898,980],[360,640]]){await page.setViewportSize({width,height});assert.ok(await big.evaluate(e=>{const b=e.getBoundingClientRect(),body=e.querySelector('.artwork-results-body');return b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight&&body.scrollWidth<=body.clientWidth;}),'home popup fits '+width);if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+`/home-popup-${width}.png`});}
  await pick('Time of day','As drawn').click();await pick('Atmosphere','Clear').click();await page.waitForTimeout(400);assert.equal(await drawn(),asDrawn);
  await big.getByRole('button',{name:'Add to project'}).click();await big.getByText(/Choose the project and the location/).waitFor();await page.keyboard.press('Escape');await big.waitFor({state:'detached'});
  // The filter follows the chosen project, and only its own art style can be added to it.
  await project.selectOption(f.id);await page.waitForFunction(()=>document.querySelector('.media-bar select').value==='Cinematic Cartoon');
  await art.selectOption('Storytime Stickman');await page.getByText(/This project is drawn in Cinematic Cartoon/).waitFor();assert.ok(await use('Asul na bahay: Sala').isDisabled());
  await f.ok(`/projects/${f.id}/sequences/artwork-style`,{renderingStyle:'Storytime Stickman'});await project.selectOption('');await project.selectOption(f.id);
  await page.getByLabel('Use for this location').selectOption({label:'Forest'});await use('Asul na bahay: Sala').click();await page.getByText('Asul na bahay: Sala is now Forest.',{exact:false}).waitFor();
  // A saved view is deleted from its own card; what the app draws itself cannot be. The project keeps its copy.
  assert.deepEqual(await page.getByRole('tab',{name:'Stickman Designs'}).count(),0);const drop=page.getByRole('button',{name:/^Delete /});await page.getByRole('button',{name:'Delete Asul na bahay: Sala',exact:true}).click();await page.getByText('Asul na bahay: Sala is deleted from Assets.').waitFor();
  assert.deepEqual([(await f.ok('/stick-library')).map(i=>i.name),await page.locator('.media-card').count(),await drop.count(),(await f.doc()).draft.stickDesigns.models.length],[['Harap ng asul na bahay'],0,0,1]);await open('Objects');assert.equal(await drop.count(),0);
  // A front without rooms is a place outdoors.
  await open('Outside Environments');assert.equal(await drop.count(),1);await page.getByRole('button',{name:'Delete Harap ng asul na bahay',exact:true}).click();await page.getByText('Harap ng asul na bahay is deleted from Assets.').waitFor();assert.equal(await page.locator('.media-card').count(),readyOutdoors.length);await see('outside');await enlarge('School yard');await use('Beach').click();await page.getByText('Beach is now Forest.',{exact:false}).waitFor();
  await open('Characters');assert.equal(await art.inputValue(),'Storytime Stickman');await art.selectOption('Cinematic Cartoon');await page.getByText(/This project is drawn in Storytime Stickman/).waitFor();await art.selectOption('Storytime Stickman');
  await kinds.getByRole('tab',{name:'Women & girls'}).click();await page.getByLabel('Use for this character').selectOption({label:'Mira'});await use('Two braids').click();await page.getByText('Two braids is now Mira.',{exact:false}).waitFor();
  const saved=await looks();assert.deepEqual(Object.entries(saved).map(([id,n])=>[id.startsWith('place-'),n]).sort((a,b)=>a[1]-b[1]),[[false,9],[true,45]]);
  await open('Atmosphere');await page.getByRole('tablist',{name:'Time of day'}).getByRole('tab',{name:'Night'}).click();await see('atmosphere');
  await page.getByLabel('Use for this scene').selectOption({index:1});await use('Rain').click();await page.getByText(/Rain, night, is now the atmosphere/).waitFor();
  const {stage}=(await f.ok(`/projects/${f.id}/sequences`)).shots[0];assert.deepEqual([stage.time,stage.effect],['night','rain']);
  // A saved piece carries the art style of the project it came from.
  const scene=(await f.ok('/state')).scenes[0].id;await f.ok(`/scenes/${scene}/artwork/generate`,{preset:'Mist on the River',seed:1},202);let asset;for(let i=0;i<80&&!asset;i++){await page.waitForTimeout(100);asset=(await f.ok('/state')).scenes[0].asset_id;}
  await f.ok(`/assets/${asset}/library`,{title:'River fog',role:'Background',license:'Original procedural artwork',tags:[]});
  await open('Artwork Designs');await page.getByRole('region',{name:'Shared asset library'}).waitFor();
  const styleOf=page.getByLabel('Filter art style'),piece=page.locator('.library-card',{hasText:'River fog'});assert.deepEqual(await styleOf.locator('option').allInnerTexts(),['All art styles',...styles]);
  await piece.waitFor();await styleOf.selectOption('Cinematic Cartoon');assert.equal(await piece.count(),0);await styleOf.selectOption('Storytime Stickman');assert.equal(await piece.count(),1);await see('artwork');await enlarge('River fog','img');
  assert.deepEqual(all,[],'the page never reads every saved drawing at once');
  assert.deepEqual(errors,[]);
});
test('the motorcycle, the tricycle, the jeepney, the cellphone, the shoes and the paper bag are among the objects, are seen from every side, and one is given to a thing of a project',async t=>{
  const f=await stickProject(t,{things:[{name:'Motorsiklo',description:'Red scooter'}]}),{id}=(await f.doc()).draft.props.find(p=>p.name==='Motorsiklo');
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(f.url,{waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Assets',exact:true}).click();
  await page.getByRole('tablist',{name:'Artwork and media'}).getByRole('tab',{name:'Objects'}).click();
  const around=['Front','Left side','Back','Right side'];
  for(const [thing,names] of [['Tricycle',around],['Jeepney',around],['Cellphone',['Front','Back','Messages','Video call','Voice call','Dialer']],['School shoes',['Whole','Front','Back','Left side','Right side','Broken']],['Paper bag',['Front','Back','Left side','Right side']],['Motorcycle',around]]){
  const card=page.getByRole('region',{name:thing,exact:true}),sides=card.getByRole('group',{name:'Sides of '+thing}),drawn=()=>card.locator('canvas').evaluate(c=>c.toDataURL()),seen=new Set();
  assert.deepEqual((await sides.getByRole('button').allInnerTexts()).map(x=>x.toLowerCase()),names.map(x=>x.toLowerCase()));
  for(const name of names){await sides.getByRole('button',{name,exact:true}).click();await card.getByRole('button',{name,exact:true,pressed:true}).waitFor();await page.waitForTimeout(150);seen.add(await drawn());}
  assert.equal(seen.size,names.length,'every side is another picture');}
  const card=page.getByRole('region',{name:'Motorcycle',exact:true});assert.equal(await page.getByRole('group',{name:'Sides of Fried chicken'}).count(),0);
  for(const [width,height] of [[390,844],[1898,980]]){await page.setViewportSize({width,height});await page.waitForTimeout(200);if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+`/objects-${width}.png`});
    await card.getByRole('button',{name:'Enlarge Motorcycle'}).click();const popup=page.getByRole('dialog',{name:'Motorcycle'});await popup.waitFor();await popup.getByRole('button',{name:'Front',exact:true}).click();await page.waitForTimeout(200);
    const box=await popup.boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height,'popup fits '+width);const last=await popup.getByRole('button',{name:'Right side'}).boundingBox();assert.ok(last.y+last.height<=height,'the sides are in view '+width);
    if(process.env.ACCEPT_OUT)await page.screenshot({path:process.env.ACCEPT_OUT+`/moto-popup-${width}.png`});await page.keyboard.press('Escape');await popup.waitFor({state:'detached'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  await page.locator('.media-bar label',{hasText:/^Project/}).locator('select').selectOption(f.id);await page.getByLabel('Use for this object').selectOption({label:'Motorsiklo'});await page.getByRole('button',{name:'Use Motorcycle',exact:true}).click();
  await page.getByText('Motorcycle is now Motorsiklo.',{exact:false}).waitFor();
  const model=(await f.doc()).draft.stickDesigns.models.find(m=>m.id===id);assert.deepEqual([model.name,model.category,model.parts.length,Object.keys(model.sides)],['Motorsiklo','land',2,['left','front','back']]);assert.deepEqual(errors,[]);
});
