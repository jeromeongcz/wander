// Every place of a project looks different: its table, its walls and its floor. The same room at another hour stays the same room.
import assert from 'node:assert/strict';
import test from 'node:test';
import {tablesOf,tableKind,roomName} from '../app/shared/stick/tables.mjs';
import {isOutdoors,isRoom,placeKind,shellOf} from '../app/shared/stick/dressing.mjs';
import {distinctRooms,compileStickDesigns} from '../app/server/creative/stick-design.mjs';
import {cleanDesigns} from '../app/shared/stick/designs.mjs';
import {buildStage} from '../app/shared/stick/build.mjs';

const names=['Sala (gabi)','Sala (umaga)','Kusina','Harap ng bahay','Opisina ni Mara','Restawran ni Liza','Kuwarto ni Paolo','Kuwarto sa ospital','Hintayan sa ospital','Hapag-kainan','Kuwarto ni Ana'];
const env=(name,i)=>({name,identity:{id:'p'+i,fields:{}}}),envs=names.map(env);
const r=(color,...points)=>({type:'rect',color,points,width:.05,glow:false});
const place=(i,wall='#d9a441',floor='#9a6a3a',more=[])=>({id:'place-p'+i,name:names[i],shapes:[r(wall,-20,0,20,18),r(floor,-20,-12,20,0),...more]});
const {models}=cleanDesigns({models:names.map((_,i)=>place(i,undefined,undefined,[r('#8a6a2a',-20,10.5,20,18),r('#d9a441',-3,0,-1,2)]))}),ids=models.map(m=>m.id),wallOf=m=>shellOf(m.shapes).wall.color,floorOf=m=>shellOf(m.shapes).floor.color;

test('no two places have the same table, and one room keeps its own at every hour',()=>{
  const tables=tablesOf(envs),key=i=>JSON.stringify(tables.get('place-p'+i));
  assert.equal(key(0),key(1));
  const rooms=names.map((_,i)=>i).filter(i=>i!==1);assert.equal(new Set(rooms.map(key)).size,rooms.length);
  assert.deepEqual([...tablesOf(envs.slice(0,4))],[...tables].slice(0,4),'a place added later changes none before it');
  assert.deepEqual(['Opisina','Carinderia','Karpinterya','Kuwarto sa ospital','Kitchen'].map(tableKind),['desk','stall','work','steel','dining']);
  assert.equal(roomName('Sala sa umaga'),roomName('Sala (gabi)'));
});
test('tables that differ are also drawn differently',()=>{
  const drawn=['dining','small','desk','stall','steel','work','bed'].flatMap(kind=>[0,1,2,3,4,5,6,7].map(n=>JSON.stringify(buildStage({environment:'room',place:'place-p2',effect:'none',camera:'static',actors:[{id:'a',x:2,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[{model:'cup',x:0,y:0,scale:1,front:true,motion:'none'}]},
    {characters:[],movements:[],effects:[],models:[place(2),{id:'cup',name:'Cup',size:'hand',shapes:[r('#ffffff',-.2,0,.2,.4)]}],table:{kind,n}},'Cinematic Cartoon',0,4,[],1920,1080))));
  assert.equal(new Set(drawn).size,drawn.length);
});
test('a kitchen drawn from a picture gets a higher table of bare boards, and what lies on it goes up with it; every other kitchen keeps its table',()=>{
  const cup={id:'cup',name:'Cup',size:'hand',shapes:[r('#ffffff',-.2,0,.2,.4)]},laid=(photo,n)=>{
    const {things}=buildStage({environment:'room',place:'place-p2',effect:'none',camera:'static',actors:[{id:'a',x:2,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[{model:'cup',x:0,y:0,scale:1,front:true,motion:'none'}]},
      {characters:[],movements:[],effects:[],models:[{...place(2),...(photo?{photo:true}:{})},cup],table:{kind:'dining',n}},'Cinematic Cartoon',0,4,[],1920,1080,true),table=things.find(x=>x.model==='table');
    return {drawn:JSON.stringify(table.nodes()),top:JSON.parse(table.key)[1].top,cup:JSON.stringify(things.find(x=>x.model==='cup').nodes())};
  };
  const own=laid(false,0),bare=laid(true,0);
  assert.equal(own.top,1.15);assert.ok(bare.top>own.top);assert.notEqual(bare.drawn,own.drawn);assert.notEqual(bare.cup,own.cup);
  assert.deepEqual(laid(true,1),laid(false,1),'a second dining place has its own table either way');
});
test('place names in Filipino are understood',()=>{
  const kind=(name,environment='room')=>placeKind({environment,place:'p'},[{id:'p',name}]);
  assert.deepEqual(['Opisina ni Mara','Restawran ni Liza','Hintayan sa ospital','Panaderya','Kusina'].map(n=>kind(n)),['lit','lit','lit','lit','home']);
  assert.ok(['Harap ng bahay','Bakuran','Kalsada','Tabi ng dagat'].every(isOutdoors));
  assert.ok(isRoom('Sala (gabi)')&&isRoom('Kuwarto ni Paolo')&&!isRoom('Harap ng bahay')&&!isRoom('Labas ng kusina'));
});
test('two rooms with the same walls or floor get their own, and furniture keeps its colour',()=>{
  const out=distinctRooms(models,envs,ids),rooms=out.filter((_,i)=>i!==1&&i!==3);
  assert.equal(new Set(rooms.map(wallOf)).size,rooms.length);
  assert.equal(wallOf(out[0]),wallOf(out[1]));assert.equal(floorOf(out[0]),floorOf(out[1]));
  assert.deepEqual(out[3],models[3],'the open air is left alone');
  assert.ok(out.every(m=>m.shapes.at(-1).color==='#d9a441'));
  assert.notEqual(floorOf(out[2]),floorOf(out[0]));
});
test('only the place being drawn changes, never a photo or one the person described',()=>{
  const out=distinctRooms(models,envs,['place-p2']);assert.deepEqual(out.filter(m=>m.id!=='place-p2'),models.filter(m=>m.id!=='place-p2'));assert.notEqual(wallOf(out[2]),wallOf(models[2]));
  const photo=models.map(m=>m.id==='place-p2'?{...m,photo:true}:m);assert.deepEqual(distinctRooms(photo,envs,['place-p2']),photo);
  const draft={characters:[],props:[],environments:[envs[0],envs[2]],scenes:[],stickDesigns:{...cleanDesigns({}),models:[models[0]]}},answer={characters:[],effects:[],models:[place(2)]};
  const wall=instruction=>wallOf(compileStickDesigns(answer,draft,['place-p2'],[],{style:'Cinematic Cartoon',instruction}).stickDesigns.models.find(m=>m.id==='place-p2'));
  assert.notEqual(wall(''),'#d9a441');assert.equal(wall('Yellow walls'),'#d9a441');
});
