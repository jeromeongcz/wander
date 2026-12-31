// Builds one self-contained page: node prototypes/world-sample/build.mjs
import {build} from 'esbuild';
import {writeFileSync} from 'node:fs';
const {outputFiles}=await build({entryPoints:['prototypes/world-sample/main.mjs'],bundle:true,write:false,format:'iife',minify:!process.env.DEBUG,loader:{'.json':'json'}});
const js=outputFiles[0].text.replaceAll('</script','<\\/script');
writeFileSync('prototypes/world-sample/index.html',`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Story world sample</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0b1030;font:14px system-ui,sans-serif}canvas{display:block}
#ui{position:fixed;left:8px;right:8px;bottom:8px;display:flex;flex-wrap:wrap;gap:6px}button{padding:8px 12px;border:0;border-radius:8px;background:#fff;cursor:pointer}button:focus-visible{outline:3px solid #ffb347}
#hint{position:fixed;left:8px;top:8px;color:#fff;text-shadow:0 1px 3px #000}</style>
<div id="hint">Drag to turn · scroll to zoom · right-drag to move</div><div id="ui"></div><script>${js}</script>`);
