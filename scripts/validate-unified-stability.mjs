import {spawnSync} from 'node:child_process';
import {platform,arch,totalmem,release} from 'node:os';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

// Read-only host inspection and synthetic tests. Never installs or runs model inference.
const root=fileURLToPath(new URL('..',import.meta.url));
const args=process.argv.slice(2);
const outputIndex=args.indexOf('--output');
if(outputIndex!==-1&&!args[outputIndex+1])throw new Error('--output requires a file path');
const candidates=[process.env.HYPERFRAMES_BROWSER_PATH,process.env.WANDERER_BROWSER,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].filter(Boolean);
const browser=candidates.find(path=>{
  const result=spawnSync(path,['--version'],{timeout:5000,encoding:'utf8',windowsHide:true});
  return !result.error&&result.status===0;
});
const run=(name,files,env={})=>{
  const result=spawnSync(process.execPath,['--disable-warning=ExperimentalWarning','--test','--test-reporter=tap',...files],
    {cwd:root,env:{...process.env,...env},encoding:'utf8',timeout:300_000,maxBuffer:16*1024**2,windowsHide:true});
  const tap=result.stdout??'';
  const count=label=>Number(tap.match(new RegExp('^# '+label+' (\\d+)','m'))?.[1]??0);
  const ok=result.status===0&&!result.error&&count('fail')===0&&count('tests')>0;
  return {name,status:!ok?'failed':count('pass')===0?'not-run':'passed',
    tests:count('tests'),passed:count('pass'),failed:count('fail'),skipped:count('skipped'),
    ...(result.error?{error:result.error.code??'process-error'}:{})};
};
const checks=[run('Synthetic integration',[
  'tests/unified-preview-phase3.test.mjs','tests/unified-stability-phase3.test.mjs',
  'tests/voice-router.test.mjs','tests/mask-timing.test.mjs','tests/sam2-manager.test.mjs',
  'tests/motion-effects-v1.test.mjs','tests/zonos-model-removal.test.mjs','tests/transfers-roundtrip.test.mjs'])];
checks.push(browser?run('Native video export',['tests/shot-video-export.test.mjs','tests/imported-video-export.test.mjs'],
  {HYPERFRAMES_BROWSER_PATH:browser}):{name:'Native video export',status:'not-run',reason:'Working Chrome/Chromium unavailable'});
const report={schemaVersion:1,host:{platform:platform(),architecture:arch(),osRelease:release(),memoryBytes:totalmem()},
  checks,physicalAcceptance:{samInference:'not-run',voiceQuality:'not-run',targetHardware:'requires operator review'}};
const json=JSON.stringify(report,null,2)+'\n';
if(outputIndex!==-1)await writeFile(args[outputIndex+1],json,{flag:'wx'});
process.stdout.write(json);
if(checks.some(c=>c.status==='failed'))process.exitCode=1;
