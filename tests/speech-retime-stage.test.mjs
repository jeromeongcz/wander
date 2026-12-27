// A drawn shot made shorter or longer takes its movements and cards with it, and seconds are shared out by what speech needs.
import assert from 'node:assert/strict';
import test from 'node:test';
import {cardSeconds,planShotRebalance,planTransfers,retimeShot,splitSeconds} from '../app/server/creative/speech-rebalance.mjs';
import {readingSeconds,validateInserts} from '../app/shared/stick/inserts.mjs';
import {shareSeconds} from '../app/server/autopilot.mjs';
import {minimum} from '../app/shared/stick/stage.mjs';

test('movements stay inside a shot whose length changed',()=>{
  const shot={id:'q',seconds:4,sequences:[],stage:{environment:'room',actions:[{subject:'a',kind:'look',start:2.5,duration:1.5},{subject:'a',kind:'walk',start:0,duration:.6,targetX:2}],inserts:[{preset:'phone',start:1,duration:3}],comic:[{kind:'sweat',start:3.5,duration:.5}]}},before=structuredClone(shot);
  for(const seconds of [2,3,7]){
    const {stage}=retimeShot(shot,seconds);
    for(const x of [...stage.actions,...stage.inserts,...stage.comic])assert.ok(x.start>=0&&x.start+x.duration<=seconds+1e-6,seconds+JSON.stringify(x));
    for(const a of stage.actions)assert.ok(a.duration>=(minimum[a.kind]??0)-1e-6);assert.equal(stage.actions[1].targetX,2);assert.equal(stage.environment,'room');
  }
  assert.deepEqual(shot,before);assert.equal('stage' in retimeShot({id:'q',seconds:4,sequences:[]},2),false);
});
test('seconds go first to what must be said, then back to who had them',()=>{
  assert.deepEqual(shareSeconds([2,4,1],[3,2,4],9),[2,4,3]);assert.deepEqual(shareSeconds([1,1],[5,1],6),[5,1]);assert.equal(shareSeconds([5,5],[4,4],8),null);
});
const paper={preset:'document',presentation:'fullFrame',purpose:'reveals the date',title:'Papel ng ospital',rows:[{label:'Pasyente',value:'Ramon, 67'},{label:'Gagawin',value:'Operasyon'},{label:'Petsa',value:'Lunes'}]};
const need=Math.ceil(readingSeconds(paper)*100)/100;
const held=(id,seconds,inserts,Narration='')=>({id,title:id,seconds,sequences:[],fields:{Narration},stage:{environment:'room',actions:[],inserts}});
const readable=draft=>draft.scenes.forEach(s=>s.production.shots.forEach(q=>validateInserts(q.stage.inserts,{seconds:q.seconds,title:q.title})));
test('a card keeps the time it needs to be read when its shot becomes shorter',()=>{
  const one=held('q',9,[{...paper,start:4,duration:need}]),least=cardSeconds(one);assert.equal(least,Math.ceil(need));
  const [o]=retimeShot(one,least).stage.inserts;assert.equal(o.duration,need);assert.ok(o.start+o.duration<=least+1e-6);
  const two=held('q',20,[{...paper,start:1,duration:need+3},{...paper,start:12,duration:need+3}]),[a,b]=retimeShot(two,cardSeconds(two)).stage.inserts;
  assert.ok(a.start>=0&&a.start+a.duration<=b.start+1e-6&&b.start+b.duration<=cardSeconds(two)+1e-6,'one after the other');assert.ok(a.duration>=need&&b.duration>=need);
});
test('seconds for the words never come from the time a card is read',()=>{
  const words=n=>Array(n).fill('salita').join(' '),least=Math.ceil(need);
  const scene=(card,spare)=>({title:'S',seconds:4+card+spare,narration:'',dialogue:[],production:{shots:[held('a',4,[],words(16)),held('b',card,[{...paper,start:0,duration:need}]),held('c',spare,[])]}});
  const roomy={scenes:[scene(least+3,1)]},made=planShotRebalance(roomy,0,readable);assert.ok(made.changes.length);assert.ok(made.draft.scenes[0].production.shots[1].seconds>=least);
  const tight={scenes:[scene(least,1)]},none=planShotRebalance(tight,0,readable);assert.equal(none.unresolved.length,1,'the video has to become longer');
  assert.deepEqual(splitSeconds([6,6],8,[5,1]),[5,3]);assert.deepEqual(splitSeconds([6,6],4,[5,1]),[2,2]);
  const short={title:'T',seconds:5,narration:words(60),dialogue:[]};assert.equal(planTransfers([scene(least,1),short]).seconds[0],1+least+1,'one second for a shot without a card');
});
