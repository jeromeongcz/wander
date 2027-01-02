import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('Storyboard displays saved scene and shot directions and an empty state',async()=>{
  const dir=await mkdtemp(join(process.cwd(),'.storyboard-test-'));
  try{
    const out=join(dir,'view.cjs');
    await build({entryPoints:['app/client/storyboard.tsx'],outfile:out,bundle:true,platform:'node',format:'cjs',
      packages:'external',jsx:'automatic',logLevel:'silent'});
    const {Storyboard}=createRequire(import.meta.url)(out);
    const fixture=JSON.parse(await readFile('app/client/preview/scene-fixture.json','utf8'));
    const empty=renderToStaticMarkup(React.createElement(Storyboard,{draft:null}));
    assert.match(empty,/Storyboard/);
    assert.match(empty,/Autopilot will fill/);
    const saved=renderToStaticMarkup(React.createElement(Storyboard,{draft:fixture.creative.draft,onEdit:()=>{}}));
    assert.match(saved,/planned shots/);
    assert.match(saved,/Forest journey/);
    assert.match(saved,/Edit scene/);
  }finally{await rm(dir,{recursive:true,force:true});}
});
