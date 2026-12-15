import assert from 'node:assert/strict';
import test from 'node:test';
import {cleanEnvironment,pythonCommand,lockDirectory,openCommand,listenerPids,stopCommand} from '../app/server/platform.mjs';

test('Windows environment names are matched without regard to case, and secrets are still dropped',()=>{
  const env={Path:'C:\\bin',SYSTEMROOT:'C:\\Windows',PathExt:'.EXE',TEMP:'C:\\t',OPENROUTER_API_KEY:'secret',HYPERFRAMES_FFMPEG_PATH:'C:\\ff.exe'};
  const kept=cleanEnvironment(env,'win32');
  assert.deepEqual(Object.keys(kept).sort(),['HYPERFRAMES_FFMPEG_PATH','Path','PathExt','SYSTEMROOT','TEMP']);
  const mac=cleanEnvironment({PATH:'/bin',path:'/x',OPENROUTER_API_KEY:'s',LC_ALL:'C'},'darwin');
  assert.deepEqual(Object.keys(mac).sort(),['LC_ALL','PATH'],'on macOS and Linux the names stay case-sensitive');
});

test('the Python command is python on Windows and python3 elsewhere, unless chosen',()=>{
  assert.equal(pythonCommand({},'win32'),'python');
  assert.equal(pythonCommand({},'darwin'),'python3');
  assert.equal(pythonCommand({WANDERER_SPEECH_PYTHON:'C:\\py\\python.exe'},'win32','WANDERER_SPEECH_PYTHON'),'C:\\py\\python.exe');
});

test('the machine lock folder follows each system\'s own convention',()=>{
  assert.equal(lockDirectory({},'darwin','/Users/a'),'/Users/a/Library/Application Support/WanderHub/locks');
  assert.equal(lockDirectory({LOCALAPPDATA:'C:\\Users\\a\\AppData\\Local'},'win32','C:\\Users\\a'),'C:\\Users\\a\\AppData\\Local\\WanderHub\\locks');
  assert.equal(lockDirectory({XDG_STATE_HOME:'/s'},'linux','/home/a'),'/s/WanderHub/locks');
  assert.equal(lockDirectory({},'linux','/home/a'),'/home/a/.local/state/WanderHub/locks');
  assert.equal(lockDirectory({WANDERER_LOCK_DIR:'/custom'},'win32','x'),'/custom');
});

test('the browser opens with each system\'s own command',()=>{
  assert.deepEqual(openCommand('http://127.0.0.1:4318','darwin'),['open',['http://127.0.0.1:4318']]);
  assert.deepEqual(openCommand('http://127.0.0.1:4318','win32'),['cmd.exe',['/c','start','""','http://127.0.0.1:4318']]);
  assert.deepEqual(openCommand('http://127.0.0.1:4318','linux'),['xdg-open',['http://127.0.0.1:4318']]);
});

test('listening processes are read from Windows netstat output for the exact port only',()=>{
  const out=[
    '  Proto  Local Address          Foreign Address        State           PID',
    '  TCP    127.0.0.1:4318         0.0.0.0:0              LISTENING       4120',
    '  TCP    0.0.0.0:43180          0.0.0.0:0              LISTENING       999',
    '  TCP    127.0.0.1:4318         127.0.0.1:50000        ESTABLISHED     4120',
    '  TCP    [::]:4318              [::]:0                 LISTENING       4120',
  ].join('\r\n');
  assert.deepEqual(listenerPids(out,4318),[4120]);
  assert.deepEqual(listenerPids('',4318),[]);
});

test('stopping a process tree uses taskkill on Windows and a signal elsewhere',()=>{
  assert.deepEqual(stopCommand(123,'win32'),['taskkill',['/pid','123','/T','/F']]);
  assert.equal(stopCommand(123,'darwin'),null);
});
