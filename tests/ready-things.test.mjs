// The app's own fried chicken: a complete drawing, and what the AI gets when it names it instead of drawing one.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readyThings} from '../app/shared/stick/ready-things.mjs';
import {cleanModels} from '../app/shared/stick/models.mjs';
import {objectPose,parked,saddle,seatPoint,sideOf} from '../app/shared/stick/objects.mjs';
import {phoneSide} from '../app/shared/stick/phone-sides.mjs';
import {atFrontTable,setDown} from '../app/shared/stick/placement.mjs';
import {gripOf} from '../app/shared/stick/grips.mjs';
import {standard} from '../app/shared/stick/rig.mjs';
import {cutoutsFor} from '../app/shared/stick3d/world.mjs';
import {buildStage} from '../app/shared/stick/build.mjs';
import {validateStage} from '../app/shared/stick/stage.mjs';
import {compileStickDesigns,stickDesignPrompt,stickDesignSchema} from '../app/server/creative/stick-design.mjs';

const [chicken,motorcycle,tricycle,jeepney]=readyThings,draft={title:'T',characters:[],environments:[],scenes:[],props:[{id:'c1',name:'Pirasong pritong manok',description:'One piece'}]};
const answer=more=>({characters:[],effects:[],models:[{id:'c1',name:'x',category:'land',recognise:'',size:'big',ready:'none',shapes:[],parts:[],seats:[],...more}]});
test('every ready thing is a whole drawing that stands on the ground and loses nothing when saved',()=>{
  for(const {words,...thing} of readyThings){
    const [kept]=cleanModels([{id:'x',...thing}]);assert.deepEqual(kept,{id:'x',...thing});
    for(const view of [thing,...Object.values(thing.sides??{})]){const low=Math.min(...parked(view).shapes.flatMap(s=>s.type==='ellipse'?[s.points[1]-s.points[3]]:s.points.filter((_,i)=>i%2)));assert.ok(Math.abs(low)<.15,thing.name+' stands at '+low);}
  }
  assert.ok(chicken.words.test('Isang pirasong pritong manok')&&chicken.words.test('Fried Chicken')&&!chicken.words.test('Kanin'));
});
test('an AI that names the ready drawing gets it, under the name of the story; any other answer is drawn as it came',()=>{
  const {ready}=stickDesignSchema(['c1']).properties.models.items.properties;assert.deepEqual(ready.enum,['none','Fried chicken','Motorcycle','Tricycle','Jeepney','Cellphone','Wooden table','Wooden chair','School shoes','Paper bag']);assert.ok(stickDesignSchema(['c1']).properties.models.items.required.includes('ready'));
  assert.match(stickDesignPrompt(draft,{ids:['c1'],instruction:'1pc fried chicken'}),/ready names a drawing the app already has/);
  const notes=[],[model]=compileStickDesigns(answer({ready:'Fried chicken'}),draft,['c1'],notes,{instruction:'1pc fried chicken',fresh:true}).stickDesigns.models;
  assert.deepEqual([model.id,model.name,model.size,model.category,model.shapes.length],['c1','Pirasong pritong manok','table','object',chicken.shapes.length]);assert.deepEqual(notes,[]);
  const own=[{type:'rect',color:'#aa5500',points:[-1,0,1,1],width:.02,glow:false}];
  assert.deepEqual(compileStickDesigns(answer({shapes:own}),draft,['c1']).stickDesigns.models[0].shapes,own);
  assert.throws(()=>compileStickDesigns(answer({ready:'Lechon'}),draft,['c1']),/no usable design/);
});
test('the motorcycle shows the side it is seen from, and the AI gets it with its wheels, seats and sides',()=>{
  const [model]=cleanModels([{id:'m',...motorcycle}]),{sides}=model,seen=o=>sideOf(model,{face:1,...o}).shapes;
  assert.equal(seen({}),model.shapes);assert.equal(seen({face:-1}),sides.left.shapes);assert.equal(seen({view:'front'}),sides.front.shapes);assert.equal(seen({view:'back',face:-1}),sides.back.shapes);
  // Somebody riding it is only drawn from the side; and a design without other sides is itself from everywhere.
  assert.equal(seen({view:'front',riders:[{actor:'a',seat:0}]}),model.shapes);const [plain]=cleanModels([{id:'p',name:'Cart',shapes:model.shapes}]);assert.equal(sideOf(plain,{face:-1,view:'back'}),plain);
  const kept=validateStage({environment:'village',effect:'none',camera:'static',actors:[],actions:[],props:[],objects:[{id:'a',model:'m',x:0,y:0,scale:1,face:1,view:'back',riders:[]},{id:'b',model:'m',x:0,y:0,scale:1,face:1,view:'top',riders:[]}]},{characterIds:[],seconds:3,title:'T'}).objects;
  assert.deepEqual(kept.map(o=>o.view),['back',undefined]);
  const [named]=compileStickDesigns(answer({ready:'Motorcycle'}),draft,['c1']).stickDesigns.models;
  assert.deepEqual([named.name,named.category,named.parts.length,named.seats.length,named.ride.length,Object.keys(named.sides)],['Pirasong pritong manok','land',2,2,2,['left','front','back']]);
});
test('riders sit on it in both directions, with the hands on the bar and legs no longer than they are',()=>{
  for(const thing of [motorcycle,tricycle,jeepney]){
    const [model]=cleanModels([{id:'m',...thing}]);
    for(const size of [1,.75])for(const seat of model.seats.keys())for(const face of [1,-1]){
      const object={id:'v',x:2,y:0,scale:1,face,riders:[{actor:'a',seat}]},own=sideOf(model,object),pose=objectPose(object,own,[],0),s=saddle(object,own,pose,seat,size,standard),at=seatPoint(object,own,pose,seat);
      assert.ok(Math.abs(at[1]-s.hip*size)<1e-9);assert.equal(s.d,face);assert.ok(s.feet[0][0]*face>0&&s.left[0]*face>0,'feet and hands are in front');
      assert.ok(Math.hypot(s.feet[0][0],s.hip-s.feet[0][1]-.16)<=standard.leg[0]+standard.leg[1]);assert.equal(s.fixed.left,seat===0);
    }
  }
});
test('a passenger of the tricycle is drawn behind its side and in front of its seat; the driver is on our side of the motorbike',()=>{
  const models=cleanModels([{id:'m',...tricycle}]),actor=(id,color)=>({id,x:0,y:0,face:1,scale:1,color}),flat=(nodes,z=0)=>nodes.flatMap(n=>n.kind==='group'?flat(n.children,z+(n.z??0)):[{z:z+(n.z??0),text:JSON.stringify(n)}]);
  for(const face of [1,-1]){
    const stage={environment:'stage',effect:'none',camera:'static',actors:[actor('a','#12ab34'),actor('b','#ab12cd')],actions:[],props:[],objects:[{id:'v',model:'m',x:0,y:0,scale:1,face,riders:[{actor:'a',seat:0},{actor:'b',seat:1}]}]};
    const all=flat(buildStage(stage,{characters:[],models,movements:[],effects:[],approved:{}},'Cinematic Cartoon',1,3,null,16,9).nodes),of=color=>all.filter(n=>n.text.toLowerCase().includes(color)).map(n=>n.z),driver=of('#12ab34'),passenger=of('#ab12cd');
    assert.ok(driver.length&&passenger.length,'both are drawn');const between=[Math.max(...passenger),Math.min(...passenger)],car=all.filter(n=>n.z>1.29&&n.z<1.45).map(n=>n.z);
    assert.ok(car.some(z=>z>between[0])&&car.some(z=>z<between[1]),'the passenger is between two layers');assert.equal(Math.min(...driver)>Math.max(...passenger),face<0);
  }
});
test('in the 3D world riders are in the picture of the vehicle, with room above their heads, and the camera still finds them',()=>{
  const models=cleanModels([{id:'m',...motorcycle}]),stage={environment:'village',effect:'none',camera:'static',shot:'wide',actors:[{id:'a',x:0,y:0,face:1,scale:1,color:'#12ab34'}],actions:[],props:[],comic:[],objects:[{id:'v',model:'m',x:2,y:0,scale:1,face:1,riders:[{actor:'a',seat:0}]}]};
  const {cutouts,actors}=cutoutsFor({stage,designs:{characters:[],models,movements:[],effects:[],approved:{}},style:'Cinematic Cartoon',speech:[]},3,1,720),[one]=cutouts;
  assert.deepEqual(cutouts.map(c=>c.id),['v']);assert.deepEqual(actors.map(a=>a.id),['a']);assert.ok(actors[0].x>0);
  assert.ok(one.picture.centerY+one.picture.h/one.picture.zoom/2>5.6);assert.ok(JSON.stringify(one.picture.nodes()).toLowerCase().includes('#12ab34'));
});
test('the wooden table and chair stand beside a grown-up at their real size, and somebody on the chair sits on its seat and looks at us',()=>{
  const [table,chair]=['Wooden table','Wooden chair'].map(name=>cleanModels([{id:'w',...readyThings.find(x=>x.name===name)}])[0]),top=m=>Math.max(...m.shapes.flatMap(s=>s.type==='ellipse'?[s.points[1]+s.points[3]]:s.points.filter((_,i)=>i%2)));
  // Seen from above, so the far edge of the table is drawn higher than its 1.95.
  assert.ok(top(table)>2.4&&top(table)<2.9&&top(chair)>2.4&&top(chair)<3,top(table)+' '+top(chair));
  for(const face of [1,-1]){const object={id:'v',x:2,y:0,scale:1,face,riders:[{actor:'a',seat:0}]},s=saddle(object,chair,objectPose(object,chair,[],0),0,1,standard);assert.equal(s.side,false);assert.ok(s.hip>1.1&&s.hip<1.5&&s.feet[0][1]<.3);}
  assert.ok(readyThings.find(x=>x.name==='Wooden chair').words.test('Silyang kahoy')&&!readyThings.some(x=>x.words.test('Mesa')),'a plain table still opens on the saved ones');
});
test('the shoes and the paper bag show the side a shot asks for, held or not, and the shoes can be broken',()=>{
  const models=['School shoes','Paper bag'].map((name,i)=>cleanModels([{id:'x'+i,...readyThings.find(x=>x.name===name)}])[0]),[shoes,bag]=models;
  assert.deepEqual(Object.keys(shoes.sides).sort(),['back','broken','front','left','right']);assert.deepEqual(Object.keys(bag.sides).sort(),['back','left','right']);
  for(const model of models)for(const side of Object.keys(model.sides))assert.equal(phoneSide(model,side).shapes,model.sides[side].shapes);
  assert.equal(phoneSide(bag,'broken'),bag,'without such a drawing it stays as it is');assert.equal(phoneSide(shoes,undefined),shoes);
  const wheels={...shoes,sides:{front:{...shoes.sides.front,parts:[{}]}}};assert.equal(phoneSide(wheels,'front'),wheels,'a vehicle keeps its wheels');
  const kept=validateStage({environment:'room',effect:'none',camera:'static',actors:[],actions:[],objects:[],props:['broken','right','top'].map(side=>({model:'x0',x:0,y:0,scale:1,front:true,side}))},{characterIds:[],seconds:3,title:'T'}).props;
  assert.deepEqual(kept.map(p=>p.side),['broken','right',undefined]);
});
test('indoors the paper bag stands on the table as tall as it is, and shoes stay on the floor',()=>{
  const models=['School shoes','Paper bag'].map((name,i)=>cleanModels([{id:'x'+i,...readyThings.find(x=>x.name===name)}])[0]),at=(model,x)=>({model,x,y:0,scale:1,front:true});
  const {props,tables}=setDown([at('x0',0),at('x1',2)],models,'room');assert.equal(props[0].y,0);assert.ok(props[1].y>.9);assert.equal(tables.length,1);
  assert.equal(atFrontTable(props,models,props[1].y)[1].flat,undefined);assert.ok(gripOf(models[1]).kind==='handle');
});
test('people on the benches of the jeepney look at us and the driver ahead; the 3D picture holds it from end to end',()=>{
  const [model]=cleanModels([{id:'m',...jeepney}]),object={id:'v',model:'m',x:0,y:0,scale:1,face:1,riders:[{actor:'a',seat:0},{actor:'b',seat:1}]},pose=objectPose(object,model,[],0);
  assert.deepEqual([0,1,5].map(seat=>saddle(object,model,pose,seat,1,standard).side),[true,false,false]);
  const xs=model.shapes.flatMap(s=>s.type==='ellipse'?[]:s.points.filter((_,i)=>i%2===0)),stage={environment:'village',effect:'none',camera:'static',shot:'wide',actors:['a','b'].map(id=>({id,x:0,y:0,face:1,scale:1,color:'#12ab34'})),actions:[],props:[],comic:[],objects:[object]};
  const [one]=cutoutsFor({stage,designs:{characters:[],models:[model],movements:[],effects:[],approved:{}},style:'Cinematic Cartoon',speech:[]},3,1,720).cutouts;
  assert.ok(one.picture.w/one.picture.zoom/2>Math.max(...xs.map(Math.abs)),'neither end is cut off');
});
