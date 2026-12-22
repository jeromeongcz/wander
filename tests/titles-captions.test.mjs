import assert from 'node:assert/strict';
import test from 'node:test';
import {captionLayout,defaultCaptionStyle,titleAlpha,titleSeconds} from '../app/shared/export-look.ts';
import {makeTimeline,subtitleFile} from '../app/server/export/native.mjs';
import {optionsInput} from '../app/server/export/engine.mjs';
import {defaultExport} from '../app/shared/export.ts';

test('the default caption layout is the layout the export has always used; size and position change it',()=>{
  assert.deepEqual(captionLayout(defaultCaptionStyle,1920,1080),{font:38,y:972,maxWidth:1766.4});
  assert.equal(captionLayout({size:'medium',position:'top'},1920,1080).y,108);
  assert.equal(captionLayout({size:'small',position:'bottom'},1920,1080).font,30);
  assert.equal(captionLayout({size:'large',position:'bottom'},1920,1080).font,49);
});

test('a title card with no text adds no time; with text it adds its seconds',()=>{
  assert.equal(titleSeconds({text:'',seconds:2.5}),0);
  assert.equal(titleSeconds({text:'   ',seconds:2.5}),0);
  assert.equal(titleSeconds({text:'Forest',seconds:2.5}),2.5);
});

test('a title fades in and out over 0.4 s',()=>{
  assert.equal(titleAlpha(2.5,0),0);
  assert.ok(Math.abs(titleAlpha(2.5,0.2)-0.5)<1e-9);
  assert.equal(titleAlpha(2.5,1),1);
  assert.ok(Math.abs(titleAlpha(2.5,2.3)-0.5)<1e-9,'fade out is measured from the end of the card');
  assert.equal(titleAlpha(2.5,2.5),0);
});

test('the default timeline has no title time and keeps every scene where it was',()=>{
  const t=makeTimeline([{seconds:3}],30);
  assert.equal(t.leadSeconds,0);assert.equal(t.sceneEnd,3);assert.equal(t.duration,3);assert.equal(t.timeline[0].start,0);
});

test('an intro shifts every scene and the outro follows the scenes',()=>{
  const t=makeTimeline([{seconds:3},{seconds:2}],30,{lead:2,tail:1.5});
  assert.equal(t.leadSeconds,2);
  assert.equal(t.timeline[0].start,2);
  assert.equal(t.timeline[1].start,5);
  assert.equal(t.sceneEnd,7);
  assert.equal(t.duration,8.5);
  assert.equal(t.frames,255);
});

test('captions on the master timeline move with the intro',()=>{
  const t=makeTimeline([{seconds:4,sequence:{cues:[{start:1,end:2,text:'Hi'}]}}],30,{lead:2});
  assert.equal(subtitleFile(t.timeline),'1\n00:00:03,000 --> 00:00:04,000\nHi\n');
});

test('export options accept the caption style and titles, trim the title text and default the style for older exports',()=>{
  const plain=optionsInput({...defaultExport});
  assert.deepEqual(plain.captionStyle,{size:'medium',position:'bottom'});
  assert.deepEqual(plain.intro,{text:'',seconds:2.5});
  const older={resolution:'1080p',fps:30,quality:'looks',captions:'embedded',transition:'Cut',sceneId:null};
  assert.deepEqual(optionsInput(older).captionStyle,{size:'medium',position:'bottom'});
  const set=optionsInput({...defaultExport,captionStyle:{size:'large',position:'top'},intro:{text:'  Forest  ',seconds:2},outro:{text:'The end',seconds:6}});
  assert.deepEqual(set.captionStyle,{size:'large',position:'top'});
  assert.deepEqual(set.intro,{text:'Forest',seconds:2});
  assert.deepEqual(set.outro,{text:'The end',seconds:6});
});

test('invalid caption style and titles are refused',()=>{
  const bad=[
    {...defaultExport,captionStyle:{size:'huge',position:'bottom'}},
    {...defaultExport,captionStyle:{size:'small',position:'left'}},
    {...defaultExport,intro:{text:'x'.repeat(121),seconds:2}},
    {...defaultExport,intro:{text:'Forest',seconds:0.5}},
    {...defaultExport,outro:{text:'Forest',seconds:7}},
    {...defaultExport,outro:{text:'Forest',seconds:'2'}},
  ];
  for(const raw of bad)assert.throws(()=>optionsInput(raw),/title|caption/i,JSON.stringify(raw));
});

test('a caption can sit anywhere from the bottom (0) to the top (1), and the old words still mean the ends',()=>{
  const y=position=>captionLayout({size:'medium',position},1920,1080).y;
  assert.equal(y(0),y('bottom'));assert.equal(y(1),y('top'));
  assert.ok(Math.abs(y(.5)-540)<1,'halfway is the middle of the picture');
  assert.ok(y(.25)>y(.5)&&y(.5)>y(.75));
});
