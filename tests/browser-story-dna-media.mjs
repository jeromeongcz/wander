// Story DNA from a video or audio file, at desktop and phone widths. Speech recognition is a fake; ffmpeg is real.
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {app} from './helpers/app-fixtures.mjs';

function wav(){
  const dir=mkdtempSync(join(tmpdir(),'wanderhub-dna-fixture-')),path=join(dir,'a.wav');
  try{execFileSync(process.env.HYPERFRAMES_FFMPEG_PATH||'ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=330:duration=2',path]);return readFileSync(path);}finally{rmSync(dir,{recursive:true,force:true});}
}
function recognizer(){
  const r={installed:false,installs:0,fail:true,
    status:async()=>({engine:{name:'whisper.cpp',found:true,hint:null},
      model:{id:'whisper-small',name:'Whisper small (multilingual)',file:'ggml-small.bin',source:'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin',bytes:487_601_967,licence:'MIT',installed:r.installed},
      download:{state:'idle',done:0,total:0,detail:null},languages:['English','Filipino'],ready:r.installed}),
    modelPlan:()=>({planId:'dna-test-plan',modelId:'whisper-small',name:'Whisper small (multilingual)',action:'install',version:'test-revision',source:'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin',filename:'ggml-small.bin',downloadBytes:487_601_967,installedBytes:null,sha256:'a'.repeat(64),license:'MIT',commercialEligibility:'Check upstream terms',minimumRamBytes:null,temporaryBytes:487_601_967,requiredFreeBytes:975_203_934,installLocation:'/models/whisper/ggml-small.bin',compatibility:{label:'Benchmark required',reason:'This test uses a simulated recognizer.',hostCompatible:true},active:false,activeJob:false,recordedTranscripts:0,consequence:'The fixture does not download anything.'}),
    install:async({confirm,licenseAcknowledged})=>{assert.equal(confirm,true);assert.equal(licenseAcknowledged,true);r.installs++;r.installed=true;return r.status();},
    cancelInstall:()=>({}),close(){},
    recognize:async(path,{language,onProgress})=>{
      await new Promise(ok=>setTimeout(ok,300));
      if(r.fail){r.fail=false;throw new Error('The recording was too quiet to read.');}
      onProgress?.(0.6);
      return {engine:'whisper.cpp',model:'whisper-small',language,words:'Every footprint in this town glows.'.split(' ').map((text,i)=>({text,start:i*.3,end:i*.3+.2}))};
    }};
  return r;
}

for(const [width,height] of [[1280,900],[390,844]])
  test(`a recording becomes a Story DNA reference with a transcript at ${width}px`,async t=>{
    const r=recognizer(),f=await app(t,{recognizer:r});
    assert.equal((await f.post('/discovery/dna',{name:'Strange towns'})).status,201);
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
    await dna.getByRole('button',{name:/Strange towns/}).click();

    await dna.getByRole('button',{name:'Add videos or audio'}).click();
    let dialog=page.getByRole('dialog',{name:'Add videos or audio'});
    await dialog.getByText(/488 MB/).waitFor();
    assert.equal(r.installs,0,'nothing downloads until asked');
    await dialog.getByRole('button',{name:'Review model and download'}).click();
    const install=dialog.getByRole('dialog',{name:/Install /});
    assert.equal(await install.getByRole('button',{name:'Download and install'}).isDisabled(),true,'the license disclosure must be acknowledged');
    await install.getByLabel('I reviewed the model license disclosure and understand it does not grant commercial rights.').check();
    await install.getByRole('button',{name:'Download and install'}).click();
    await dialog.getByLabel('Language spoken').waitFor();
    assert.equal(r.installs,1);
    await dialog.locator('input[type=file]').setInputFiles({name:'Glowing town.wav',mimeType:'audio/wav',buffer:wav()});
    assert.equal(await dialog.getByRole('button',{name:'Add and transcribe'}).isDisabled(),true,'the language has to be chosen');
    await dialog.getByLabel('Language spoken').selectOption('English');
    await dialog.getByRole('button',{name:'Add and transcribe'}).click();
    await dialog.waitFor({state:'detached'});

    const ref=dna.getByRole('list',{name:'References'}).getByRole('listitem');
    await ref.getByText('The recording was too quiet to read.').waitFor();
    await fits('a failed transcription');
    await ref.getByRole('button',{name:'Retry'}).click();
    await ref.getByText(/Not read yet/).waitFor();
    await ref.getByRole('button',{name:'View'}).click();
    dialog=page.getByRole('dialog',{name:'Glowing town'});
    assert.equal(await dialog.getByLabel('Text').inputValue(),'Every footprint in this town glows.');
    await dialog.getByText('With timestamps').click();
    await dialog.locator('.dna-lines time').first().waitFor();
    await fits('the transcript');
    if(process.env.WANDERER_DNA_SCREENSHOT)await page.screenshot({path:`${process.env.WANDERER_DNA_SCREENSHOT}-transcript-${width}.png`});
    await dialog.getByText('Recording',{exact:true}).click();
    await dialog.getByRole('button',{name:'Delete the file, keep the transcript'}).click();
    await dialog.getByRole('button',{name:'Yes, delete the file'}).click();
    await dialog.waitFor({state:'detached'});
    await ref.getByRole('button',{name:'View'}).click();
    dialog=page.getByRole('dialog',{name:'Glowing town'});
    await dialog.getByText('Recording',{exact:true}).click();
    await dialog.getByText('The file is no longer stored.').waitFor();
    assert.deepEqual(errors,[]);
  });
