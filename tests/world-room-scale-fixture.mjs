import {world} from './world-movement-still-fixture.mjs';
import {placesIn} from '../app/shared/worlds/spots.mjs';
import {readyLooks} from '../app/shared/stick/ready-looks.mjs';
import {storyLook} from '../app/shared/stick/hints.mjs';
export const at=placesIn(world).find(p=>p.houseId==='opal-1'&&p.room==='kitchen');
export {world};
const look=name=>({...storyLook({name}),...readyLooks.find(r=>r.name===name).look});
export const designs={cast:['Adult','Child'],characters:[],models:[],movements:[],effects:[],
  people:{Adult:look('Father'),Child:look('Little boy')}};
export function roomScene(view){
  const door=view==='door';
  return {environment:'room',effect:'none',camera:'static',shot:'wide',intent:'hold',
    actors:[{id:'Adult',x:-1.8,depth:1,face:1,scale:1,color:'#d5a64e',worldStart:door?'opal-1/door/front-outside':'opal-1/seat/kitchen-chair'},
      {id:'Child',x:1.8,depth:2,face:-1,scale:1,color:'#5fa9d9',worldStart:door?'opal-1/door/kitchen':'opal-1/spot/kitchen'}],
    actions:[],props:[],objects:[],comic:[]};
}
