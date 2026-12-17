import test from 'node:test';
import assert from 'node:assert/strict';
import {correctionSuggestions} from '../app/shared/visual-review.ts';

// Phase 4: the existing copyable corrections name the motion problems that matter for video: direction, displacement,
// walking, surroundings that should stay still, and a world rule that was not followed.

test('motion issues produce specific copyable corrections',()=>{
 const text=correctionSuggestions({progression:'issue',action:'issue',preservation:'issue',playback:'issue'}).map(s=>s.text).join(' ');
 assert.match(text,/direction/i,'wrong direction');
 assert.match(text,/displacement|distance/i,'not enough displacement');
 assert.match(text,/walk|stride|feet/i,'walking');
 assert.match(text,/surroundings|environment|architecture/i,'surroundings should stay still');
 assert.doesNotMatch(text,/world rule/i,'no world rule text without an approved rule');
 assert.match(correctionSuggestions({playback:'issue'},{worldRule:true}).map(s=>s.text).join(' '),/world rule/i,'world rule not followed');
});
