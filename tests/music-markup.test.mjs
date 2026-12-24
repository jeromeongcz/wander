import assert from 'node:assert/strict';
import test from 'node:test';
import {musicSchedule} from '../app/shared/music-schedule.ts';
import {joinMusic,musicAudioMarkup,musicSegments} from '../app/shared/music-markup.ts';

const track=(over={})=>({duration:10,gain:0.5,loop:false,duck:true,fadeIn:0,fadeOut:0,...over});

test('segments cover the music exactly, with no gaps or overlaps and no copy past the video',()=>{
  const schedule=musicSchedule({seconds:10,track:track({duration:4,loop:true,fadeIn:1,fadeOut:2}),speech:[{start:2,end:3}]});
  const segments=musicSegments(schedule,'music.wav');
  const total=segments.reduce((n,s)=>n+s.duration,0);
  assert.ok(Math.abs(total-10)<1e-3,`covers ${total}s of 10s`);
  for(let i=1;i<segments.length;i++)assert.ok(Math.abs(segments[i-1].start+segments[i-1].duration-segments[i].start)<1e-3,'touching, not overlapping');
  assert.ok(segments.every(s=>s.start>=0&&s.start+s.duration<=10+1e-3));
});

test('a segment never plays louder than the configured volume and never negative',()=>{
  const schedule=musicSchedule({seconds:10,track:track({gain:0.5,fadeIn:1,fadeOut:2}),speech:[{start:2,end:3}]});
  const segments=musicSegments(schedule,'music.wav');
  assert.ok(segments.every(s=>s.volume>=0&&s.volume<=0.5+1e-9));
  const ducked=segments.find(s=>s.start<=2.5&&s.start+s.duration>=2.5);
  assert.ok(Math.abs(ducked.volume-0.18)<0.01,`ducked volume ${ducked.volume}`);
});

test('a flat stretch of the track is one element, not one per grid step; fades use short steps',()=>{
  const schedule=musicSchedule({seconds:60,track:track({duration:60,gain:0.25,fadeIn:1,fadeOut:2,duck:false}),speech:[]});
  const segments=musicSegments(schedule,'m.wav');
  const middle=segments.find(s=>s.start<=2&&s.start+s.duration>=58);
  assert.ok(middle&&Math.abs(middle.duration-57)<0.01,'the flat middle (1 s to 58 s) is a single element');
  assert.ok(segments.length<=70,`${segments.length} elements in total`);
});

test('media offsets follow the loop copies, so each copy starts at the beginning of the file',()=>{
  const schedule=musicSchedule({seconds:10,track:track({duration:4,loop:true}),speech:[]});
  const segments=musicSegments(schedule,'m.wav');
  const starts=segments.filter(s=>[0,4,8].some(x=>Math.abs(x-s.start)<1e-3));
  assert.ok(starts.every(s=>Math.abs(s.mediaStart)<1e-3));
});

test('the player opens the music once for each time it goes round, and only its volume changes',()=>{
  const schedule=musicSchedule({seconds:30,track:track({duration:12,gain:.25,fadeIn:1,fadeOut:2,loop:true,duck:true}),speech:[{start:3,end:5},{start:7,end:9},{start:15,end:22}]});
  const segments=musicSegments(schedule,'m.wav'),beds=joinMusic(segments);
  assert.ok(segments.length>20,'the export needs many short pieces: '+segments.length);assert.equal(beds.length,3);
  for(const s of segments){const t=s.start+s.duration/2,bed=beds.find(b=>t>=b.start&&t<b.start+b.duration);assert.equal(bed.volumeAt(t),s.volume);assert.ok(Math.abs(bed.mediaStart+t-bed.start-(s.mediaStart+t-s.start))<.01);}
});

test('the markup carries the timing and volume for the music mixer track',()=>{
  const schedule=musicSchedule({seconds:4,track:track({duration:4,gain:0.25}),speech:[]});
  const html=musicAudioMarkup(musicSegments(schedule,'a&b.wav'),'bgm',5);
  assert.match(html,/data-track-index="5"/);
  assert.match(html,/data-volume="0.25"/);
  assert.match(html,/src="a&amp;b\.wav"/);
  assert.match(html,/data-duration="4\.0000"/);
});
