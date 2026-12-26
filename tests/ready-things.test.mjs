// The app's own fried chicken: a complete drawing, and what the AI gets when it names it instead of drawing one.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readyThings} from '../app/shared/stick/ready-things.mjs';
import {cleanModels} from '../app/shared/stick/models.mjs';
import {compileStickDesigns,stickDesignPrompt,stickDesignSchema} from '../app/server/creative/stick-design.mjs';

const [chicken]=readyThings,draft={title:'T',characters:[],environments:[],scenes:[],props:[{id:'c1',name:'Pirasong pritong manok',description:'One piece'}]};
const answer=more=>({characters:[],effects:[],models:[{id:'c1',name:'x',category:'land',recognise:'',size:'big',ready:'none',shapes:[],parts:[],seats:[],...more}]});
test('every ready thing is a whole drawing that stands on the ground and loses nothing when saved',()=>{
  for(const {words,...thing} of readyThings){
    const [kept]=cleanModels([{id:'x',...thing}]);assert.deepEqual(kept.shapes,thing.shapes);assert.deepEqual([kept.size,kept.category],[thing.size,thing.category]);
    const low=Math.min(...thing.shapes.flatMap(s=>s.type==='ellipse'?[s.points[1]-s.points[3]]:s.points.filter((_,i)=>i%2)));assert.ok(Math.abs(low)<.15,thing.name+' stands at '+low);
  }
  assert.ok(chicken.words.test('Isang pirasong pritong manok')&&chicken.words.test('Fried Chicken')&&!chicken.words.test('Kanin'));
});
test('an AI that names the ready drawing gets it, under the name of the story; any other answer is drawn as it came',()=>{
  const {ready}=stickDesignSchema(['c1']).properties.models.items.properties;assert.deepEqual(ready.enum,['none','Fried chicken']);assert.ok(stickDesignSchema(['c1']).properties.models.items.required.includes('ready'));
  assert.match(stickDesignPrompt(draft,{ids:['c1'],instruction:'1pc fried chicken'}),/ready names a drawing the app already has/);
  const notes=[],[model]=compileStickDesigns(answer({ready:'Fried chicken'}),draft,['c1'],notes,{instruction:'1pc fried chicken',fresh:true}).stickDesigns.models;
  assert.deepEqual([model.id,model.name,model.size,model.category,model.shapes.length],['c1','Pirasong pritong manok','table','object',chicken.shapes.length]);assert.deepEqual(notes,[]);
  const own=[{type:'rect',color:'#aa5500',points:[-1,0,1,1],width:.02,glow:false}];
  assert.deepEqual(compileStickDesigns(answer({shapes:own}),draft,['c1']).stickDesigns.models[0].shapes,own);
  assert.throws(()=>compileStickDesigns(answer({ready:'Lechon'}),draft,['c1']),/no usable design/);
});
