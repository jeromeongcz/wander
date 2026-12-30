// A place of a story takes a saved home that fits, or a changed copy of the closest one. The saved design itself never changes.
import assert from 'node:assert/strict';
import test from 'node:test';
import {baseFor,canPick,compileChange,compilePick,mainThings,outOfRoom,pickPrompt,pickSchema,recolour} from '../app/server/creative/saved-homes.mjs';
import {cleanDesigns} from '../app/shared/stick/designs.mjs';
import {placeStep} from '../app/shared/stick/picks.mjs';

const rect=(color,points)=>({type:'rect',color,points,width:.1,glow:false});
const view=()=>({id:'corner',name:'Corner',aspect:9/16,eye:5,people:1,middle:0,walls:[{side:'back',x1:-2.8,x2:2.8,top:9,foot:3,color:'#4477aa',trim:'#ffffff',finish:'boards'}],ceiling:{color:'#eeeeee',beam:'#aa8855',finish:'boards'},ground:{color:'#999999',finish:'cement'},floor:[[-2,1],[2,1],[2,3],[-2,3]],spots:[],items:[
  {id:'table',name:'Dining table',kind:'furniture',on:'floor',base:2,keep:true,top:[-1,1,2.4],lie:null,shapes:[rect('#885522',[-1,1,1,2.4])]},
  {id:'curtain',name:'Curtain',kind:'object',on:'wall',keep:false,top:null,lie:null,shapes:[rect('#cc2222',[-2,5,-1,8]),rect('#aa1111',[-2,5,-1.8,8])]}]});
const saved=name=>({kind:'location',name,design:{id:'place-saved',name,category:'object',shapes:[rect('#4477aa',[-5,0,5,10])],parts:[],seats:[],views:[view()]}});
const library=['Asul na bahay: Sala','Asul na bahay: Kusina','Lumang bahay: Sala'].map(saved),names=['Sala ni Ana','Kusina ni Ana','Sala ni Ben','Opisina'];
const targets=names.map((name,i)=>({id:'place-e'+i,name,use:'place'}));
const draft=()=>({characters:[],props:[],scenes:[],environments:names.map((name,i)=>({name,identity:{id:'e'+i,fields:{}}})),stickDesigns:cleanDesigns({})});
const paint={wall:'#ddcc99',trim:'',ceiling:'',beam:'',floor:'#774422',roof:''};
const answer={homes:[{home:'Ana',house:'Asul na bahay',fit:'as-is',paint},{home:'Ben',house:'Asul na bahay',fit:'as-is',paint}],objects:[],
  places:[{id:'place-e0',home:'Ana',saved:'Asul na bahay: Sala'},{id:'place-e1',home:'Ana',saved:'Asul na bahay: Kusina'},{id:'place-e2',home:'Ben',saved:'Asul na bahay: Sala'},{id:'place-e3',home:'',saved:'Asul na bahay: Sala'}]};

test('a home that fits is copied as it is, a second home is changed, and an office is never a room of a house',()=>{
  const before=JSON.stringify(library),d=compilePick(answer,draft(),targets,library).stickDesigns;
  assert.deepEqual(d.models.map(m=>[m.id,m.name,!!m.views?.length]),[['place-e0','Sala ni Ana',true],['place-e1','Kusina ni Ana',true]]);
  assert.equal(d.picks['place-e2'].change,true,'two homes never look the same');
  assert.equal(d.picks['place-e3'].saved,'');
  assert.deepEqual(targets.map(t=>placeStep(d,t.id)),[null,null,'draw','draw']);
  assert.equal(JSON.stringify(library),before);
  assert.deepEqual(cleanDesigns(JSON.parse(JSON.stringify(d))).picks,d.picks,'the choice is saved with the project');
});
test('a yard or a doorway is never a room: it is made from the front of the house, or drawn new',()=>{
  const open=saved('Harap ng asul na bahay');open.design.views[0].walls=[];const all=[...library,open],yard=[{id:'place-e0',name:'Bakuran ni Ana',use:'place'},{id:'place-e1',name:'Pintuan ng bahay ni Ana',use:'place'},{id:'place-e2',name:'Bakuran ni Ben',use:'place'}];
  const homes=[...answer.homes.slice(0,1),{home:'Ben',house:'Lumang bahay',fit:'as-is',paint}],places=[{id:'place-e0',home:'Ana',saved:'Asul na bahay: Sala'},{id:'place-e1',home:'Ana',saved:'Asul na bahay: Kusina'},{id:'place-e2',home:'Ben',saved:'Lumang bahay: Sala'}];
  const mine=draft();mine.environments.forEach((e,i)=>{if(yard[i])e.name=yard[i].name;});
  const d=compilePick({homes,objects:[],places},mine,yard,all).stickDesigns;
  assert.deepEqual(['place-e0','place-e1','place-e2'].map(id=>[d.picks[id].saved,!!d.picks[id].change]),[['Harap ng asul na bahay',false],['Harap ng asul na bahay',true],['',false]]);
  // One that was made from a room before this rule is taken out of it; a room stays.
  const room=name=>({...draft(),stickDesigns:cleanDesigns({models:[{...library[0].design,id:'place-e0',name}],picks:{'place-e0':{saved:'Asul na bahay: Sala',home:'Ana'}}})}),old=room('Bakuran ni Ana'),out=outOfRoom(old,'place-e0',all);
  assert.equal(out.stickDesigns.models.length,0);assert.deepEqual(out.stickDesigns.picks['place-e0'],{saved:'Harap ng asul na bahay',home:'Ana',change:true});assert.equal(baseFor(out.stickDesigns,'place-e0',all).name,'Harap ng asul na bahay');
  assert.equal(outOfRoom(old,'place-e0',library).stickDesigns.picks['place-e0'].saved,'');const inside=room('Sala ni Ana');assert.equal(outOfRoom(inside,'place-e0',all),inside);
});
test('an eatery is no home: a story place takes one of its views, and another eatery is drawn new',()=>{
  const all=[...library,...['Karinderya: Mula sa harap','Karinderya: Mula sa mesa','Harap ng karinderya'].map(saved)],pick=(id,name)=>({id,home:'',saved:name});
  const places=[pick('place-e0','Karinderya: Mula sa mesa'),pick('place-e1','Harap ng karinderya'),pick('place-e2','Karinderya: Mula sa mesa')],d=compilePick({homes:[],objects:[],places},draft(),targets,all).stickDesigns;
  assert.deepEqual(d.models.map(m=>m.id),['place-e0','place-e1']);assert.equal(d.picks['place-e2'].saved,'');
  const {savedHouses,savedPlaces}=JSON.parse(pickPrompt(draft(),targets,all).split('\n').at(-1));
  assert.deepEqual(savedHouses.map(h=>h.house).sort(),['Asul na bahay','Lumang bahay']);assert.equal(savedPlaces.length,3);
});
test('a hospital is no home, and Adjust changes its drawing for the shape of the video',()=>{
  const hospital=['Hospital: Lobby','Hospital: Private room'].map(name=>({...saved(name),design:{...saved(name).design,views:[{...view(),id:'tall'},{...view(),id:'wide',aspect:16/9}]}}));
  const {savedHouses,savedPlaces}=JSON.parse(pickPrompt(draft(),targets,[...library,...hospital]).split('\n').at(-1));
  assert.ok(!savedHouses.some(h=>/hospital/i.test(h.house)));assert.equal(savedPlaces.length,2);
  const own=cleanDesigns({models:[{...hospital[0].design,id:'place-e0'}]}),base=format=>baseFor(own,'place-e0',[],true,format).views.map(v=>v.id);
  assert.deepEqual([base('9:16'),base('16:9')],[['tall','wide'],['wide','tall']]);
});
test('a home keeps the house that was decided before',()=>{
  const first=compilePick(answer,draft(),targets.slice(0,1),library),later=compilePick({...answer,homes:[{home:'Ana',house:'Lumang bahay',fit:'changed',paint}]},first,targets.slice(1,2),library).stickDesigns;
  assert.equal(later.picks['place-e1'].saved,'Asul na bahay: Kusina');assert.equal(later.picks['place-e1'].change,undefined);
});
test('a changed place has other colours and another table, and the same depth',()=>{
  const d=compilePick(answer,draft(),targets,library),base=baseFor(d.stickDesigns,'place-e2',library);
  assert.deepEqual(mainThings(base.views[0]).map(i=>i.id),['table']);
  const raw={id:'place-e2',room:{wall:'#111111',wallFinish:'plaster',trim:'',ceiling:'',beam:'',floor:'',floorFinish:'keep'},recolour:[{item:'curtain',from:'#cc2222',to:'#22cc22'}],remove:[],
    add:[{replaces:'table',id:'round',name:'Round table',kind:'furniture',on:'floor',base:2.2,keep:true,top:[-1,1,2.4],lie:null,shapes:[{...rect('#eeeeee',[-1,2.2,1,2.4]),type:'ellipse'},{...rect('#333333',[0,2,0,2.4]),type:'line',width:2}]}]};
  const out=compileChange(raw,d,targets[2],base).stickDesigns,made=out.models.find(m=>m.id==='place-e2').views[0],table=made.items.find(i=>i.id==='table');
  assert.equal(made.walls[0].color,'#ddcc99','every room of a home has its colours');assert.equal(made.walls[0].finish,'plaster');assert.equal(made.ground.color,'#774422');
  assert.equal(table.name,'Round table');assert.equal(table.shapes[1].width,.04,'a width in pixels is made thin');assert.equal(table.base,2,'it stands where the old one stood');
  assert.notEqual(made.items.find(i=>i.id==='curtain').shapes[0].color,'#cc2222');
  assert.equal(base.views[0].items[0].name,'Dining table');assert.equal(placeStep(out,'place-e2'),null);
  assert.throws(()=>compileChange({id:'place-e2',room:{},recolour:[],remove:[],add:[]},{...d,stickDesigns:{...d.stickDesigns,picks:{}}},targets[2],base),/changed nothing/);
});
test('a house seen from outside gets the roof and walls of its home, also when the answer forgets them',()=>{
  const yard={...view(),walls:[],items:[{id:'house',name:'Blue house',kind:'object',on:'floor',base:4,keep:true,top:null,lie:null,shapes:[rect('#44aa44',[-2,6,2,8]),rect('#4477aa',[-2,4,2,6])]},{id:'bush',name:'Bush',kind:'plant',on:'floor',keep:false,top:null,lie:null,shapes:[rect('#44aa44',[2,4,3,5])]}]};
  const home={kind:'location',name:'Harap ng asul na bahay',design:{...library[0].design,name:'Harap ng asul na bahay',shapes:[rect('#44aa44',[-5,5,5,9]),rect('#44aa44',[-5,-3,5,0])],views:[yard]}},all=[...library,home],own={wall:'#ddcc99',trim:'',ceiling:'',beam:'',floor:'',roof:'#884422'};
  const d=compilePick({homes:[{home:'Ana',house:'Asul na bahay',fit:'changed',paint:own}],objects:[],places:[{id:'place-e0',home:'Ana',saved:home.name}]},draft(),targets.slice(0,1),all),made=compileChange({id:'place-e0',room:{},recolour:[],remove:[],add:[]},d,targets[0],baseFor(d.stickDesigns,'place-e0',all)).stickDesigns.models[0],[roof,grass]=made.shapes,out=made.views[0];
  assert.deepEqual([roof.color,grass.color],['#884422','#44aa44'],'the grass stays green');
  assert.deepEqual(out.items[0].shapes.map(q=>q.color),['#884422','#ddcc99']);assert.equal(out.items[1].shapes[0].color,'#44aa44');
  // Adjust: a grey roof becomes brown in both drawings, and the grey stones by the door stay.
  const grey={...home.design,id:'place-e0',shapes:[rect('#888888',[-5,5,5,9]),rect('#888888',[-5,-3,5,0])],views:[{...yard,items:[{...yard.items[0],shapes:[rect('#888888',[-2,6,2,8]),rect('#4477aa',[-2,4,2,6])]}]}]};
  const [top,stones]=compileChange({id:'place-e0',room:{},recolour:[{item:'house',from:'#888888',to:'#884422'}],remove:[],add:[]},d,targets[0],grey,[],{adjust:true}).stickDesigns.models[0].shapes;
  assert.deepEqual([top.color,stones.color],['#884422','#888888']);
});
test('ground that is drawn again stays behind the people, whatever the answer says it stands on',()=>{
  const path={id:'path',name:'Path of earth',kind:'decor',on:'back',keep:true,top:null,lie:null,shapes:[rect('#885522',[-2,0,2,3])]},own={...library[0].design,id:'place-e0',views:[{...view(),items:[...view().items,path]}]};
  const street={replaces:'path',id:'street',name:'Concrete street',kind:'decor',on:'floor',base:0,keep:false,top:[],lie:null,shapes:[rect('#8f8f93',[-3,0,3,3])]},desk={...street,replaces:'path',id:'desk',name:'Desk',kind:'furniture',base:2.5};
  const made=add=>compileChange({id:'place-e0',room:{},recolour:[],remove:[],add:[add]},draft(),targets[0],own,[],{adjust:true}).stickDesigns.models[0].views[0].items.find(i=>i.id==='path');
  assert.deepEqual([made(street).name,made(street).on,made(street).base],['Concrete street','back',undefined]);
  assert.deepEqual([made(desk).on,made(desk).base],['floor',2.5],'furniture stands where the answer puts it');
});
test('a new colour keeps light and shade, and other colours stay',()=>{
  assert.equal(recolour([rect('#bd8455',[0,0,4,4]),rect('#6f9338',[0,0,.2,.2])],[{from:'#bd8455',to:'#d9a860'}])[1].color,'#6f9338','plants keep their green');
  const [light,dark,other]=recolour([rect('#cc2222',[0,0,4,4]),rect('#aa1111',[0,0,1,1]),rect('#2222cc',[0,0,3,3])],[{from:'#cc2222',to:'#22aa22'}]);
  assert.equal(light.color,'#22aa22');assert.equal(dark.color,'#009911');assert.equal(other.color,'#2222cc');
});
test('nothing is asked about saved designs when there are none of that kind',()=>{
  assert.equal(canPick([],['place-e0']),false);assert.equal(canPick(library,['mesa']),false);assert.equal(canPick(library,['place-e0']),true);
  assert.deepEqual(pickSchema(targets,library).properties.homes.items.properties.house.enum,['Asul na bahay','Lumang bahay','none']);
});
test('an object that no saved design fits is drawn next, not asked about again',()=>{
  const things=[{id:'silya',name:'Silya',use:'object'},{id:'hagdan',name:'Hagdan',use:'object'}],shelf=[{kind:'object',name:'Silyang kahoy',design:{views:[],shapes:[]}}];
  const d=compilePick({homes:[],places:[],objects:[{id:'silya',saved:'none'}]},{environments:[],props:things},things,shelf).stickDesigns;
  // The second one was left out of the answer, which means the same.
  for(const t of things){assert.deepEqual(d.picks?.[t.id],{saved:''},t.name);assert.equal(placeStep(d,t.id),'draw');}
});
