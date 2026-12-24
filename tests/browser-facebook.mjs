// Connects, chooses a Page, posts, answers and schedules comments, and shares, in a real browser against a stand-in Facebook.
import assert from 'node:assert/strict';
import test from 'node:test';
import {chromium} from 'playwright-core';
import {fakeFacebook} from './helpers/fake-facebook.mjs';
import {fakeRender} from './helpers/fake-render.mjs';
import {stickProject} from './helpers/stick-project.mjs';

test('from connecting to answering a comment',async t=>{
  let later=0;
  const fb=await fakeFacebook(t);fb.state.now=()=>Date.now()+later;
  const f=await stickProject(t,{shots:2,onAi:async()=>({sure:true,reply:'Salamat po! Sa Biyernes ang part 2.'}),server:{renderer:fakeRender({}),remoteEnvironment:{},facebook:{hosts:fb.hosts,posts:{pause:{poll:50,processing:2000,retry:5}},socials:{every:3_600_000,random:()=>5,now:()=>Date.now()+later,pictureFrom:u=>u.origin===fb.hosts.graph}}}});
  await f.compose();const {id:job}=await f.ok(`/projects/${f.id}/export`,{resolution:'1080p',fps:30,quality:'looks',captions:'srt',transition:'Cut',sceneId:null},202);
  while((await f.ok('/state')).exports.find(e=>e.id===job)?.state!=='completed')await new Promise(r=>setTimeout(r,50));
  const browser=await chromium.launch({executablePath:process.env.WANDERER_BROWSER,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],shots=process.env.WANDERER_FACEBOOK_SCREENSHOT;page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
  const shot=async name=>{if(shots){await page.waitForTimeout(350);await page.screenshot({path:shots+'-'+name+'.png',fullPage:!name.startsWith('dialog')});}};
  // Before connecting, Socials says what it is for.
  await page.goto(f.url,{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Socials'}).click();await page.getByRole('heading',{name:'Bring your Facebook Page here'}).waitFor();await shot('start');
  await page.goto(f.url+'/#project='+f.id);await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('navigation',{name:'Production steps'}).getByRole('button',{name:/Publish/}).click();
  const card=page.getByRole('region',{name:'Facebook',exact:true}),text=page.getByRole('region',{name:'Post text'});

  // Set up once, sign in in the window, then choose the Page by hand.
  await card.getByRole('button',{name:'Connect Facebook'}).click();const setup=page.getByRole('dialog',{name:'Set up Facebook'});
  assert.match(await setup.locator('.fb-copy code').innerText(),/^http:\/\/localhost:\d+\/api\/facebook\/callback$/);await shot('dialog-setup');if(shots)for(const [width,name] of [[375,'phone'],[1440,'wide']]){await page.setViewportSize({width,height:2600});await page.waitForTimeout(300);await setup.screenshot({path:shots+'-setup-'+name+'.png'});}
  await page.setViewportSize({width:1440,height:1000});
  await setup.getByLabel('App ID').fill('999999');await setup.getByLabel('App Secret').fill('a'.repeat(32));await setup.getByRole('button',{name:'Save'}).click();await setup.waitFor({state:'detached'});
  const [popup]=await Promise.all([page.waitForEvent('popup'),card.getByRole('button',{name:'Connect Facebook'}).click()]);await popup.getByRole('heading',{name:'Connected'}).waitFor();await popup.close();
  assert.equal(await card.getByRole('button',{name:/Only a helper/}).isDisabled(),true);await card.getByRole('button',{name:/Lola Stories/}).click();await card.getByText('Connected: Lola Stories').waitFor();

  // The final check says what is missing, and nothing is sent before the last click.
  await text.getByLabel(/^Description/).first().fill('Someone is at the door.\nMara lives alone.\nTonight she hears a knock.\nWould you open it?');
  const bar=page.getByRole('region',{name:/Publish & Export actions/});await bar.getByRole('button',{name:'Post to Facebook'}).click();const dialog=page.getByRole('dialog',{name:'Post to Facebook'});
  await dialog.getByText('Answer whether this video was made with AI.').waitFor();assert.equal(await dialog.getByRole('button',{name:'Save draft on Facebook'}).isDisabled(),true);await dialog.getByRole('button',{name:'Cancel'}).click();
  await text.getByRole('button',{name:'Yes',exact:true}).click();await bar.getByRole('button',{name:'Post to Facebook'}).click();await dialog.getByText('See more',{exact:true}).waitFor();await shot('dialog-check');
  assert.equal(fb.writes('/videos').length,0);await dialog.getByRole('radio',{name:/Publish now/}).check();await dialog.getByRole('button',{name:'Publish now'}).click();
  await card.getByRole('link',{name:'Open on Facebook'}).waitFor();assert.equal(fb.writes('/videos').length,1);await shot('card');

  // Socials: numbers, then a comment answered with the AI's suggestion, one scheduled, and auto-reply.
  const video=fb.videos[0].id;fb.state.insights[video]={total_video_views:1200,total_video_avg_time_watched:4200,total_video_retention_graph:{0:1,1:.92,2:.85,3:.5,4:.45,5:.4}};fb.say(video,'Kailan po ang part 2?');fb.say(video,'Ang ganda ng kwento!','901');fb.say(video,'may sakit po ako ngayon','902');
  await page.getByRole('button',{name:'Socials'}).click();await page.getByRole('img',{name:/Viewers still watching/}).waitFor();const uploaded=page.getByRole('region',{name:'Uploaded videos'}),numbers=uploaded.locator('.video-numbers').first();await numbers.getByText('1,200').waitFor();
  assert.match((await numbers.innerText()).replace(/\s+/g,' '),/^3 Likes 1,200 Watched 3 Comments$/);await page.getByText(/leave around/).waitFor();await page.getByText('1 of 5 posts').waitFor();await page.waitForFunction(()=>document.querySelector('.video-card .thumb img')?.naturalWidth===1);await shot('overview');
  await page.getByRole('tab',{name:'Comments'}).click();await page.getByRole('button',{name:'Look now'}).click();const comment=page.getByRole('listitem').filter({hasText:'Kailan po ang part 2?'});await comment.waitFor();await shot('comments');
  await comment.getByRole('button',{name:'Suggest reply'}).click();await page.getByRole('button',{name:'Yes, use AI'}).click();
  await page.waitForFunction(()=>[...document.querySelectorAll('textarea')].some(x=>/Biyernes/.test(x.value)));assert.equal(fb.writes('/comments').length,0);
  await comment.getByRole('button',{name:'Reply',exact:true}).click();await comment.waitFor({state:'detached'});assert.equal(fb.writes('/comments')[0].form.message,'Salamat po! Sa Biyernes ang part 2.');
  await page.getByRole('button',{name:'Write or schedule'}).click();const write=page.getByRole('dialog',{name:'Comment on your post'});await write.getByLabel('Comment',{exact:true}).fill('Part 2 is out!');await shot('dialog-schedule');await write.getByRole('button',{name:'Schedule'}).click();
  await page.getByRole('listitem').filter({hasText:'Part 2 is out!'}).getByText('Waiting').waitFor();
  await page.getByText('Rules and limits').click();await page.getByRole('button',{name:'Add a rule'}).click();await page.getByLabel('Name').fill('Next part');await page.getByLabel('When a comment').selectOption('next');await page.getByLabel(/^Replies, one per line/).fill('Soon!\nFriday!');
  await page.getByRole('switch',{name:'Auto-reply'}).click();await page.getByRole('button',{name:'Turn off'}).or(page.locator('[role=switch][aria-checked=true]')).first().waitFor();await shot('auto');
  assert.equal((await f.ok('/facebook/inbox')).auto.on,true);
  // A prepared reply can be edited, and one that Facebook refused can be put away.
  later=60_000;const asked=fb.say(video,'part 2 please','903');await page.getByRole('button',{name:'Look now'}).click();await page.getByRole('button',{name:/^Needs you/}).click();
  const row=page.getByRole('listitem').filter({hasText:'part 2 please'}).locator('.out');await row.getByRole('button',{name:'Edit'}).click();assert.equal(await row.getByLabel(/^Time/).count(),0);await row.getByLabel('Text').fill('Sa Biyernes po!');await row.getByRole('button',{name:'Save'}).click();await row.locator('p',{hasText:'Sa Biyernes po!'}).waitFor();
  fb.state.fail['POST '+asked.id+'/comments']={once:true,code:100,message:'No'};await row.getByRole('button',{name:'Send now'}).click();await row.getByText('Failed',{exact:true}).waitFor();await shot('failed');await row.getByRole('button',{name:'Dismiss'}).click();await row.waitFor({state:'detached'});
  // Switching auto-reply off keeps what is not saved yet.
  await page.getByRole('button',{name:'Add a rule'}).click();await page.getByLabel('Name').last().fill('Not finished');await page.getByRole('switch',{name:'Auto-reply'}).click();await page.locator('[role=switch][aria-checked=false]').waitFor();
  assert.equal(await page.getByLabel('Name').last().inputValue(),'Not finished');await page.getByText('Not saved yet').waitFor();const auto=(await f.ok('/facebook/inbox')).auto;assert.deepEqual([auto.on,auto.rules.length],[false,1]);

  // Share asks once more, and only other Pages are offered.
  await page.getByRole('tab',{name:'Share'}).click();await page.getByRole('checkbox',{name:'Second Page'}).check();assert.equal(await page.getByRole('checkbox',{name:/Lola Stories/}).count(),0);await page.getByRole('button',{name:'Share',exact:true}).click();
  assert.equal(fb.feed.length,0);await page.getByRole('dialog').getByRole('button',{name:'Share',exact:true}).click();await page.getByText('1 of 1 shared.').waitFor();assert.equal(fb.feed.length,1);await shot('share');

  // With enough posts the videos can be put in order, and what works is shown.
  for(let i=0;i<5;i++){const id=String(5000+i);fb.state.videos.push({id,title:['Ang Lihim ng Balon','Huling Biyahe','Sulat ni Tatay','Ang Bahay sa Dulo','Kaluskos sa Gabi'][i],description:'A story',published:true,created_time:new Date(Date.now()-(i+1)*86_400_000).toISOString(),length:40+i*10,page:'100'});fb.state.insights[id]={total_video_views:[8400,950,2300,640,15200][i],total_video_avg_time_watched:9000+i*2100};}
  later=180_000;await page.getByRole('tab',{name:'Overview'}).click();await page.getByRole('button',{name:'Refresh'}).click();
  await uploaded.getByText('Kaluskos sa Gabi').waitFor();await uploaded.getByRole('button',{name:'Most watched'}).click();await uploaded.getByText('15.2K',{exact:true}).waitFor();
  assert.match(await uploaded.locator('.video-card').first().innerText(),/Kaluskos sa Gabi/);await page.getByText('of 5 posts').waitFor({state:'detached'});await page.evaluate(()=>scrollTo(0,0));await shot('overview-many');

  await page.setViewportSize({width:375,height:800});
  for(const tab of ['Overview','Comments','Share']){await page.getByRole('tab',{name:tab}).click();await page.waitForTimeout(500);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab+' does not scroll sideways');await shot('phone-'+tab.toLowerCase());}
  await page.evaluate(()=>{document.documentElement.dataset.theme='light';});await page.setViewportSize({width:1200,height:900});await page.getByRole('tab',{name:'Overview'}).click();await page.getByRole('img',{name:/Viewers still watching/}).waitFor();await shot('light');
  assert.deepEqual(errors,[]);
});
