import assert from 'node:assert/strict';
import { test } from 'node:test';
import { claudeFailure } from '../app/server/creative/providers.mjs';

test('a failed Claude Code run says why, and usage limits stay limits',t=>{
  t.mock.method(console,'error',()=>{});
  const turns=claudeFailure({type:'result',subtype:'error_max_turns',is_error:true,errors:['Reached maximum number of turns (1)']});
  assert.match(turns.message,/error_max_turns: Reached maximum number of turns/);
  assert.match(claudeFailure({type:'result',subtype:'success',is_error:true,result:'Invalid API key'}).message,/Invalid API key/);
  assert.equal(claudeFailure({type:'result',subtype:'success',is_error:true,result:'429 rate limit exceeded'}).code,'limit');
  const home=process.env.HOME;
  t.after(()=>{if(home===undefined)delete process.env.HOME;else process.env.HOME=home;});
  process.env.HOME='/synthetic/private-home';
  assert.ok(!claudeFailure(new Error('cannot read /synthetic/private-home/x')).message.includes('/synthetic/private-home'));
  assert.equal(claudeFailure(new Error('')).message,'The provider did not return a usable result.');
});

for(const key of ['sk-ant-api03-'+'synthetic0'.repeat(4),'sk-proj-'+'synthetic1'.repeat(4),'ghp_'+'synthetic2'.repeat(4)]){
  test('Claude SDK failures redact synthetic credentials before returning and logging them: '+key.slice(0,8),t=>{
    const logged=[];t.mock.method(console,'error',(...args)=>logged.push(args.join(' ')));
    for(const source of [new Error('Authentication failed for '+key),{type:'result',subtype:'error_during_execution',is_error:true,errors:['Authentication failed for '+key]},{type:'result',subtype:'success',is_error:true,result:'Authentication failed for '+key}]){
      const error=claudeFailure(source);
      assert.equal(error.code,'provider');assert.equal(error.status,502);
      assert.ok(!error.message.includes(key));assert.match(error.message,/\[redacted credential\]/);
    }
    assert.equal(logged.length,3);for(const line of logged){assert.ok(!line.includes(key));assert.match(line,/\[redacted credential\]/);}
  });
}
