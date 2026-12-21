/** One moment of a shot as flat shapes plus the view. Pure: same inputs, same drawing. */
import {actorPose} from './motion.mjs';
import {cameraPose} from './camera.mjs';
import {artTreatment,variantStyleIds} from './treatment.mjs';
import {jsx,resolve,ArtworkTreatmentContext} from './art/runtime.mjs';
import * as Soft from './art/art.mjs';
import * as Bold from './art/bold-art.mjs';
import {Props} from './art/models.mjs';
import {GeneratedPerson,PlainStage} from './art/person.mjs';
import {VariantEnvironment,VariantPerson} from './art/art-variant.mjs';
import {objectPose,objectBounds,objectElements,seatPoint} from './objects.mjs';

export const styles=['Bold Line Stickman','Soft Illustrated Stickman','Minimal Line Stickman','Hand-Drawn Stickman','Graphic Novel Stickman','Monochrome Stickman'];
const settings={
  bold:{village:Bold.Village,room:Bold.Room,forest:Bold.Forest,school:Bold.School,stage:PlainStage},
  soft:{village:Soft.Village,room:Soft.SoftRoom,forest:Soft.SoftForest,school:Soft.SoftSchool,stage:PlainStage}
};
const treated=(value,...children)=>jsx(ArtworkTreatmentContext.Provider,{value},...children);

export function buildStage(stage,designs,style,t,seconds,cues,w,h){
  const soft=style==='Soft Illustrated Stickman',variant=variantStyleIds.includes(style);
  const actions=stage.actions??[];
  const objects=(stage.objects??[]).flatMap(object=>{const model=designs.models?.find(m=>m.id===object.model);return model?[{object,model,pose:objectPose(object,model,actions,t)}]:[]});
  const seated=new Map(objects.flatMap(({object,model,pose})=>(object.riders??[]).map(r=>[r.actor,seatPoint(object,model,pose,r.seat)])));
  const actors=(stage.actors??[]).map((actor,i)=>({seed:i+1,...actor,riding:seated.has(actor.id)}));
  const scene={duration:seconds,actors,actions,cues,objects:objects.map(({object,model})=>objectBounds(object,model,actions)),camera:stage.camera,environment:stage.environment,effect:stage.effect};
  const poses=actors.map(actor=>{
    const pose=actorPose(actor,scene,t,designs.movements),seat=seated.get(actor.id);
    // A rider sits with their hips on the seat, wherever the vehicle is.
    return seat?{...pose,x:seat[0],sitting:1,stride:0,movement:null,actor:{...actor,y:seat[1]-1*actor.scale}}:pose;
  });
  const environmentLook=artTreatment(style,'environment'),actorLook=artTreatment(style,'actor');
  const set=soft?settings.soft:settings.bold,Environment=set[stage.environment]??set.village;
  const Person=soft?Soft.StickPerson:Bold.StickPerson;
  const people=poses.map((pose,i)=>{
    const design=designs.characters?.find(c=>c.id===pose.actor.id);
    const lift=(pose.actor.y??0)+(pose.custom?pose.custom.lift*pose.custom.weight:0);
    const figure=design?jsx(GeneratedPerson,{poseState:pose,design,z:.8+i*.01})
      :variant?jsx(VariantPerson,{style,poseState:pose,z:.7+i*.04}):jsx(Person,{poseState:pose,z:.7+i*.04});
    return treated(actorLook,jsx('group',{position:[0,lift,0]},figure));
  });
  const {background,nodes}=resolve(treated(environmentLook,
    variant&&stage.environment!=='stage'?jsx(VariantEnvironment,{style,scene}):jsx(Environment,{effect:stage.effect}),
    jsx(Props,{models:designs.models,props:stage.props,t,duration:seconds,poses}),
    people,
    objects.map(({object,model,pose},n)=>objectElements(object,model,pose,n))));
  const {x,y,zoom}=cameraPose(scene,t,w,h);
  return {view:{x,y,zoom,background},nodes};
}
