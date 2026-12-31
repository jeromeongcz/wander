// Builds one self-contained page: node prototypes/world-sample/build.mjs
import {build} from 'esbuild';
import {writeFileSync} from 'node:fs';
const {outputFiles}=await build({entryPoints:['prototypes/world-sample/main.mjs'],bundle:true,write:false,format:'esm',minify:!process.env.DEBUG,loader:{'.json':'json','.gz':'base64'}});
const js=outputFiles[0].text.replaceAll('</script','<\\/script');
writeFileSync('prototypes/world-sample/index.html',`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Story world sample</title><meta name="claude:search" content="A 3D sample of a small town at night with a house, a kitchen, a market and cartoon characters. Drag to look around, pinch or scroll to zoom, and use the buttons to fly the camera.">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0b1030;font:14px system-ui,sans-serif}#stage{position:fixed;inset:0}
#ui{position:fixed;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;gap:6px}button{padding:8px 12px;border:0;border-radius:8px;background:#fff;cursor:pointer}button:focus-visible{outline:3px solid #ffb347}
#caption{position:fixed;left:16px;right:16px;top:64%;text-align:center;color:#fff;font:800 26px system-ui,sans-serif;text-shadow:0 2px 6px #000,0 0 3px #000;pointer-events:none}.playing #hint{display:none}
#veil{position:fixed;inset:0;opacity:0;pointer-events:none}#caption,#ui,#hint{z-index:1}
.playing #ui button:not(:first-child),.playing .play-bar,.playing-walk #ui,.playing-walk #hint{display:none}
.play-bar{position:fixed;right:8px;top:36px;display:flex;flex-direction:column;align-items:flex-end;gap:8px;z-index:2}
.play-pad{position:fixed;left:20px;bottom:calc(24px + env(safe-area-inset-bottom));width:120px;height:120px;border-radius:50%;background:#fff4;border:2px solid #fffa;touch-action:none;z-index:2}.play-pad[hidden]{display:none}.play-pad i{position:absolute;left:36px;top:36px;width:44px;height:44px;border-radius:50%;background:#fff;pointer-events:none}
#hint{position:fixed;left:8px;top:8px;color:#fff;text-shadow:0 1px 3px #000}</style>
<div id="hint">Drag to turn · pinch or scroll to zoom · two fingers or right-drag to move</div><div id="stage"></div><div id="ui"></div><script type="module">${js}</script>`);
