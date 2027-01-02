import {placesIn} from '../app/shared/worlds/spots.mjs';
export const world={items:[{id:'opal-1',type:'house',rooms:true,x:0,z:0,turn:0,address:'Opal 1'}]};
export const at=placesIn(world).find(p=>p.houseId==='opal-1'&&p.room==='living');
export const town={at,world,id:'debug',revision:'fixture'};
export const stage={environment:'room',effect:'none',camera:'static',shot:'wide',intent:'hold',
  actors:[{id:'A',x:2,worldStart:'opal-1/door/front-outside',face:-1,scale:1,color:'#d5a64e'},
    {id:'B',x:-2,worldStart:'opal-1/spot/kitchen',face:1,scale:1,color:'#5fa9d9'}],props:[],objects:[],comic:[],
  actions:[
    {subject:'A',kind:'walk',start:0,duration:5,worldTarget:'opal-1/seat/living-sofa',targetX:-2},
    {subject:'A',kind:'sit',start:5,duration:1,worldTarget:'opal-1/seat/living-sofa'},
    {subject:'B',kind:'walk',start:6,duration:6,worldTarget:'person:A',targetX:-2},
    {subject:'B',kind:'give',with:'A',object:'gift',start:12,duration:2},
    {subject:'A',kind:'stand',start:14,duration:1,worldTarget:'opal-1/seat/living-sofa'},
    {subject:'A',kind:'walk',start:15,duration:6,worldTarget:'opal-1/door/living-outside',targetX:3}
  ]};
