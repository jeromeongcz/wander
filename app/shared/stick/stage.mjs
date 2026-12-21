/** What an AI may put on a stage, and the check that it did. Data only; anything impossible is refused by name. */
import {objectMoves} from './moves.mjs';
import {transitionKinds} from './transitions.mjs';
import {comicKinds} from './kinds.mjs';

export const environments=['village','room','forest','school','stage'];
export const expressions=['smile','sad','fear','angry','surprised','cry','laugh','think','confused','tired','worried'];
export const actionKinds=['idle','walk','run','turn','wave','point','nod','shrug','talk','blink',...expressions,'sit','stand','fly','jump','lie','give','hug','holdhands','push','look','drive','sail','path','custom'];
const choices={environment:environments,camera:['static','track','pan','zoom'],shot:['wide','medium','close','shoulder'],time:['morning','day','sunset','night'],life:['still','gentle','lively'],transition:transitionKinds};
const minimum={walk:.45,run:.35,turn:.3,sit:.4,stand:.4,wave:.25,point:.2,shrug:.2,nod:.2};
const allowed={fly:['bird'],jump:['quadruped','bird'],lie:['quadruped','bird'],sit:['human','quadruped','bird'],stand:['human','quadruped','bird'],give:['human'],hug:['human'],holdhands:['human'],push:['human']};
const objectKinds=['drive','sail','path','fly'];

const string={type:'string'},number={type:'number'},boolean={type:'boolean'};
const choice=values=>({type:'string',enum:values});
const object=properties=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
const array=items=>({type:'array',items});
const optional=schema=>({anyOf:[schema,{type:'null'}]});
export const stageSchema=object({
  environment:choice(choices.environment),effect:string,camera:choice(choices.camera),shot:choice(choices.shot),focus:optional(string),over:optional(string),
  time:choice(choices.time),life:choice(choices.life),transition:choice(choices.transition),
  actors:array(object({id:string,x:number,face:number,scale:number,color:string})),
  actions:array(object({subject:string,kind:choice(actionKinds),start:number,duration:number,targetX:optional(number),height:optional(number),land:optional(boolean),
    direction:optional(choice(['left','right'])),camera:optional(choice(choices.camera)),shot:optional(choice(choices.shot)),movement:optional(string),intensity:optional(number),with:optional(string),object:optional(string),at:optional(string),
    distance:optional(number),points:optional(array(array(number))),spin:optional(boolean)})),
  props:array(object({model:string,x:number,y:number,scale:number,front:boolean,motion:choice(['none','bob','sway','move','flicker','appear']),holder:optional(string)})),
  objects:array(object({id:string,model:string,x:number,y:number,scale:number,face:number,riders:array(object({actor:string,seat:number}))})),
  comic:array(object({kind:choice(comicKinds),subject:optional(string),start:number,duration:number})),
  crowd:optional(object({count:number,activity:choice(['stand','walk','cheer'])}))
});

const clean=value=>Array.isArray(value)?value.map(clean):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([,v])=>v!==null&&v!==undefined).map(([k,v])=>[k,clean(v)])):value;
const within=(value,lo,hi,fallback)=>Number.isFinite(value)?Math.min(hi,Math.max(lo,value)):fallback;
const list=value=>Array.isArray(value)?value:[];

export function validateStage(raw,{characterIds=[],characterTypes={},categories,movementIds=[],seconds,title='',modelIds}={}){
  const fail=reason=>{throw new Error(`Shot ${title}: ${reason}`)};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('the stage is missing.');
  const stage=clean(raw);
  if(JSON.stringify(stage).length>60000)fail('the stage is too large.');
  for(const [key,values] of Object.entries(choices))if(stage[key]===undefined?key==='environment':!values.includes(stage[key]))fail(`unknown ${key} "${stage[key]}".`);
  const out={environment:stage.environment,effect:typeof stage.effect==='string'?stage.effect.slice(0,80):'none',camera:stage.camera??'static',...(typeof stage.place==='string'?{place:stage.place.slice(0,100)}:{})};
  for(const key of ['shot','time','life','transition','focus','over'])if(typeof stage[key]==='string'&&stage[key])out[key]=stage[key];
  if(list(stage.actors).length>12||list(stage.actions).length>64||list(stage.objects).length>12)fail('too many actors, actions or objects.');
  out.actors=list(stage.actors).map(a=>{
    if(!characterIds.includes(a.id))fail(`unknown character "${a.id}".`);
    if(!(a.x>=-5&&a.x<=5))fail(`${a.id} must stand between -5 and 5.`);
    return {id:a.id,x:a.x,face:a.face<0?-1:1,scale:within(a.scale,.4,1.6,1),color:/^#[0-9a-f]{6}$/i.test(a.color)?a.color:'#d5a64e',...(Number.isFinite(a.y)?{y:within(a.y,0,4,0)}:{}),...(a.view==='back'||a.view==='silhouette'?{view:a.view}:{}),...(a.fixed===true?{fixed:true}:{})};
  });
  if(new Set(out.actors.map(a=>a.id)).size!==out.actors.length)fail('a character appears twice.');
  const cast=new Set(out.actors.map(a=>a.id)),type=id=>characterTypes[id]??'human',fits=(kind,body)=>body==='any'||!allowed[kind]||allowed[kind].includes(body);
  out.objects=list(stage.objects).map(o=>{
    if(typeof o.id!=='string'||!o.id||cast.has(o.id))fail('every object needs its own id.');
    if(modelIds&&!modelIds.includes(o.model))fail(`unknown object design "${o.model}".`);
    return {id:o.id,model:String(o.model),x:within(o.x,-12,12,0),y:within(o.y,-4,12,0),scale:within(o.scale,.1,4,1),face:o.face<0?-1:1,
      riders:list(o.riders).filter(r=>cast.has(r.actor)).map(r=>({actor:r.actor,seat:Math.round(within(r.seat,0,5,0))}))};
  });
  const objects=new Map(out.objects.map(o=>[o.id,o]));
  // A look only turns a head toward someone, so one aimed at a thing or at oneself is dropped, not worth losing the scene over.
  out.actions=list(stage.actions).filter(a=>a?.kind!=='look'||(cast.has(a.at)&&a.at!==a.subject)).map(a=>{
    if(!actionKinds.includes(a.kind))fail(`unknown action "${a.kind}".`);
    for(const key of ['camera','shot'])if(a[key]!==undefined&&!choices[key].includes(a[key]))fail(`unknown ${key} "${a[key]}".`);
    if(!(a.start>=0&&a.duration>0&&a.start+a.duration<=seconds+1e-6))fail(`${a.kind} must start and end inside the ${seconds}s shot.`);
    if(a.duration<(minimum[a.kind]??0)-1e-6)fail(`${a.kind} needs at least ${minimum[a.kind]}s.`);
    const thing=objects.get(a.subject);
    if(thing){
      // Without its design's category an object is checked again when it is drawn.
      const category=categories?.[thing.model];
      if(!objectKinds.includes(a.kind)||(category&&!objectMoves[category].includes(a.kind)))fail(`object ${a.subject} cannot ${a.kind}.`);
    }else{
      if(!cast.has(a.subject))fail(`unknown character "${a.subject}".`);
      if(['drive','sail','path'].includes(a.kind)||!fits(a.kind,type(a.subject)))fail(`a ${type(a.subject)} (${a.subject}) cannot ${a.kind}.`);
    }
    if(['walk','run','drive','sail'].includes(a.kind)&&!Number.isFinite(a.targetX))fail(`${a.kind} needs targetX.`);
    if(a.kind==='path'&&!(list(a.points).length>=2&&a.points.length<=8&&a.points.every(p=>list(p).length===2&&p.every(Number.isFinite))))fail('path needs 2 to 8 points.');
    for(const partner of [['give','hug','holdhands','push'].includes(a.kind)?a.with??'':null])
      if(partner!==null&&(!cast.has(partner)||partner===a.subject))fail(`${a.kind} needs another character in the shot, not "${partner}".`);
    if(a.kind==='custom'&&!movementIds.includes(a.movement))fail(`unknown movement "${a.movement}".`);
    return {...a,...(a.targetX!==undefined?{targetX:within(a.targetX,-12,12,0)}:{}),...(a.height!==undefined?{height:within(a.height,a.kind==='jump'?.2:0,a.kind==='jump'?2:6,1)}:{}),
      ...(a.intensity!==undefined?{intensity:within(a.intensity,0,1,1)}:{}),...(a.distance!==undefined?{distance:within(a.distance,0,4,1)}:{})};
  });
  // One body does one of these at a time.
  const busy=out.actions.filter(a=>['walk','run','sit'].includes(a.kind));
  for(const [i,a] of busy.entries())for(const b of busy.slice(i+1))
    if(a.subject===b.subject&&a.start<b.start+b.duration-1e-6&&b.start<a.start+a.duration-1e-6)fail(`${a.subject}: ${a.kind} and ${b.kind} overlap.`);
  out.props=list(stage.props).slice(0,12).map(p=>({model:String(p.model),x:within(p.x,-12,12,0),y:within(p.y,-4,12,0),scale:within(p.scale,.1,4,1),front:p.front===true,
    ...(p.motion&&p.motion!=='none'?{motion:p.motion}:{}),...(p.holder&&cast.has(p.holder)?{holder:p.holder}:{})}));
  out.comic=list(stage.comic).slice(0,8).map(c=>{
    if(!comicKinds.includes(c.kind))fail(`unknown comic mark "${c.kind}".`);
    if(c.subject&&!cast.has(c.subject))fail(`unknown character "${c.subject}".`);
    return {kind:c.kind,...(c.subject?{subject:c.subject}:{}),start:within(c.start,0,seconds,0),duration:within(c.duration,.1,seconds,1)};
  });
  if(stage.crowd)out.crowd={count:Math.round(within(stage.crowd.count,1,30,1)),activity:['walk','cheer'].includes(stage.crowd.activity)?stage.crowd.activity:'stand'};
  return out;
}
