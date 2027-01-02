/** What an AI may put on a stage, and the check that it did. Data only; anything impossible is refused by name. */
import {chatApps} from './chat-apps.mjs';
import {onScreen,phoneSides} from './phone-sides.mjs';
import {objectViews} from './moves.mjs';
import {objectMoves} from './moves.mjs';
import {validateInserts,readability} from './inserts.mjs';
import {transitionKinds} from './transitions.mjs';
import {comicKinds,dayTimes,floors} from './kinds.mjs';
import {homeViews} from './ready-places.mjs';
import {cleanMatch} from './views.mjs';
import {ofPlace,thingActions} from './seating.mjs';
import {handKinds,workKinds} from './hands.mjs';
import {smartKinds,smartKind} from '../worlds/smart-objects.mjs';
import {worldCameraKinds} from '../worlds/camera-kinds.mjs';
export {handKinds,workKinds};

export const environments=['village','room','forest','school','stage'];
export const expressions=['smile','sad','fear','angry','surprised','cry','laugh','think','confused','tired','worried','proud'];
/** Following somebody is walking after them: the follower ends a step short of where the other goes, on the side they came from. */
function followed({with:whom,...a},actors,actions,cast,fail){
  const me=actors.find(p=>p.id===a.subject),them=actors.find(p=>p.id===whom);
  if(!cast.has(whom)||!me||!them||whom===a.subject)fail(`follow needs another character in the shot, not "${whom??''}".`);
  const goes=actions.findLast(q=>q.subject===whom&&(q.kind==='walk'||q.kind==='run')&&Number.isFinite(q.targetX))?.targetX??them.x;
  return {...a,kind:'walk',targetX:goes+(me.x<=goes?-1.4:1.4)};
}
export const actionKinds=['idle','walk','run','follow','turn','wave','point','nod','shrug','talk','blink',...expressions,'sit','stand','fly','jump','lie','give','hug','holdhands','push','moveFurniture','look','kneel',...handKinds,...smartKinds,'drive','sail','path','custom'];
const choices={environment:environments,camera:['static','track','pan','zoom','push','reveal'],shot:['wide','medium','close','shoulder'],time:dayTimes,life:['still','gentle','lively'],transition:transitionKinds};
export const minimum={walk:.45,run:.35,turn:.3,sit:.4,stand:.4,wave:.25,point:.2,shrug:.2,nod:.2,pickup:.8,putdown:.8,open:.8,moveFurniture:1.2,write:1,washDishes:2,knock:.5,waitDoor:.3,openDoor:.8,peek:.6,wipeSurface:1,sweepFloor:1};
const allowed={fly:['bird'],jump:['human','quadruped','bird'],lie:['human','quadruped','bird'],kneel:['human'],sit:['human','quadruped','bird'],stand:['human','quadruped','bird'],give:['human'],hug:['human'],holdhands:['human'],push:['human'],moveFurniture:['human'],...Object.fromEntries([...handKinds,...smartKinds].map(k=>[k,['human']]))};
const objectKinds=['drive','sail','path','fly'];

/** 3D world limits. Depth is in world units: 0 is the street line, larger is farther from the camera. Ignored when the 3D world is Off. */
export const depthRange=[-4,10],view3dRange={angle:[-25,25],height:[.8,5],distance:[6.5,14],fov:[28,55]};
export const STREET_Z=2.4,CAMERA_Z=10.4,CAMERA_CLEARANCE=1.5;

const string={type:'string'},number={type:'number'},boolean={type:'boolean'};
const choice=values=>({type:'string',enum:values});
const object=properties=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
const array=items=>({type:'array',items});
const optional=schema=>({anyOf:[schema,{type:'null'}]});
/** Why a shot exists, which is what its camera is for. */
export const intents=['establish','discover','react','confront','hold'];
export const stageSchema=object({
  intent:optional(choice(intents)),
  memory:optional(string),
  environment:choice(choices.environment),place:optional(string),floor:optional(choice(floors)),effect:string,camera:choice(choices.camera),shot:choice(choices.shot),focus:optional(string),over:optional(string),refocus:optional(object({to:string,start:number})),
  time:choice(choices.time),life:choice(choices.life),transition:choice(choices.transition),
  actors:array(object({id:string,x:number,face:number,scale:number,color:string,depth:optional(number),worldStart:optional(string)})),
  actions:array(object({subject:string,kind:choice(actionKinds),start:number,duration:number,targetX:optional(number),height:optional(number),land:optional(boolean),
    direction:optional(choice(['left','right'])),camera:optional(choice(choices.camera)),shot:optional(choice(choices.shot)),movement:optional(string),intensity:optional(number),with:optional(string),object:optional(string),at:optional(string),
    worldTarget:optional(string),targetAnchor:optional(string),distance:optional(number),points:optional(array(array(number))),spin:optional(boolean),targetDepth:optional(number)})),
  props:array(object({model:string,instance:optional(string),anchor:optional(string),x:number,y:number,scale:number,front:boolean,motion:choice(['none','bob','sway','move','flicker','appear']),holder:optional(string),reader:optional(string),side:optional(choice(phoneSides)),caller:optional(string),depth:optional(number)})),
  objects:array(object({id:string,model:string,x:number,y:number,scale:number,face:number,view:optional(choice(objectViews)),riders:array(object({actor:string,seat:number})),depth:optional(number)})),
  comic:array(object({kind:choice(comicKinds),subject:optional(string),start:number,duration:number})),
  crowd:optional(object({count:number,activity:choice(['stand','walk','cheer'])})),
  view3d:optional(object({angle:optional(number),height:optional(number),distance:optional(number),fov:optional(number)})),
  worldCamera:optional(object({kind:choice(worldCameraKinds),target:optional(string)})),
  inserts:optional(array(object({preset:choice(['document','phone','sign','card','notebook','calendar']),presentation:choice(['overlay','fullFrame']),purpose:string,beat:optional(string),start:number,duration:number,
    title:optional(string),text:optional(string),stamp:optional(string),author:optional(string),stats:optional(string),layout:optional(choice(['message','post','comments','call'])),app:optional(choice(chatApps)),mark:optional(number),month:optional(number),year:optional(number),circles:optional(array(number)),style:optional(choice(['plain','banner','celebration'])),model:optional(string),device:optional(string),
    lines:optional(array(string)),rows:optional(array(object({label:string,value:string}))),messages:optional(array(object({from:choice(['me','them']),text:string,note:optional(string)}))),comments:optional(array(object({author:string,text:string})))})))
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
  if(homeViews.includes(stage.homeView))out.homeView=stage.homeView;
  if(floors.includes(stage.floor))out.floor=stage.floor;
  if(intents.includes(stage.intent))out.intent=stage.intent;
  // The same label on consecutive shots identifies one passage into the past.
  if(typeof stage.memory==='string'&&stage.memory.trim())out.memory=stage.memory.trim().slice(0,100);
  const match=cleanMatch(stage.matchView);if(match)out.matchView=match;
  else if(stage.ownView===true)out.ownView=true;
  // What a planned shot wants to see that no reference shows; somebody has to look at it.
  if(!match&&typeof stage.viewAsked==='string'&&stage.viewAsked.trim())out.viewAsked=stage.viewAsked.trim().slice(0,200);
  if(list(stage.actors).length>12||list(stage.actions).length>64||list(stage.objects).length>12)fail('too many actors, actions or objects.');
  const depth=(value,what)=>{if(!(Number.isFinite(value)&&value>=depthRange[0]&&value<=depthRange[1]))fail(`${what} depth must be a number between ${depthRange[0]} and ${depthRange[1]}.`);return value;};
  if(stage.view3d!==undefined){
    if(!stage.view3d||typeof stage.view3d!=='object')fail('view3d must be an object.');
    out.view3d={};
    for(const [key,[lo,hi]] of Object.entries(view3dRange))if(stage.view3d[key]!==undefined){
      if(!(Number.isFinite(stage.view3d[key])&&stage.view3d[key]>=lo&&stage.view3d[key]<=hi))fail(`view3d ${key} must be a number between ${lo} and ${hi}.`);
      out.view3d[key]=stage.view3d[key];
    }
    if(!Object.keys(out.view3d).length)delete out.view3d;
  }
  // The camera stands on the street's far side; anything nearer than its clearance would walk through it.
  const cameraZ=out.view3d?.distance??CAMERA_Z,behindCamera=(d,what)=>{if(STREET_Z-d>cameraZ-CAMERA_CLEARANCE)fail(`${what} would stand at or behind the camera; give it more depth or move the camera back.`);};
  out.actors=list(stage.actors).map(a=>{
    if(!characterIds.includes(a.id))fail(`unknown character "${a.id}".`);
    if(!(a.x>=-5&&a.x<=5))fail(`${a.id} must stand between -5 and 5.`);
    if(a.depth!==undefined){depth(a.depth,a.id);behindCamera(a.depth,a.id);}
    if(a.worldStart!==undefined&&!/^[\w:/%.-]{1,160}$/.test(a.worldStart))fail('Invalid world standing spot.');
    return {id:a.id,x:a.x,...(a.worldStart?{worldStart:a.worldStart}:{}),...(a.depth!==undefined?{depth:a.depth}:{}),face:a.face<0?-1:1,scale:within(a.scale,.4,1.6,1),color:/^#[0-9a-f]{6}$/i.test(a.color)?a.color:'#d5a64e',...(Number.isFinite(a.y)?{y:within(a.y,0,4,0)}:{}),...(a.view==='back'||a.view==='silhouette'?{view:a.view}:{}),...(a.fixed===true?{fixed:true}:{})};
  });
  if(new Set(out.actors.map(a=>a.id)).size!==out.actors.length)fail('a character appears twice.');
  const cast=new Set(out.actors.map(a=>a.id)),type=id=>characterTypes[id]??'human',fits=(kind,body)=>body==='any'||!allowed[kind]||allowed[kind].includes(body);
  if(stage.worldCamera!==undefined){
    const {kind,target}=stage.worldCamera;
    if(!worldCameraKinds.includes(kind))fail('Unknown world camera direction.');
    const door=typeof target==='string'&&/^[\w.-]+\/door\/(kitchen|living)$/.test(target);
    if(kind==='doorPeek'&&!door)fail('World camera door peek needs a house door.');
    if(kind==='pov'&&(!target||(!door&&!cast.has(target))||target===(out.focus??out.actors[0]?.id)))
      fail('World camera point of view needs another character or a house door.');
    out.worldCamera={kind,...(['pov','doorPeek'].includes(kind)&&target?{target}:{})};
  }
  // Where the focus goes to somebody else during the shot. One that goes nowhere is dropped, not worth losing the scene over.
  if(cast.size>1&&cast.has(stage.refocus?.to)&&stage.refocus.to!==out.focus&&Number.isFinite(stage.refocus.start))out.refocus={to:stage.refocus.to,start:within(stage.refocus.start,0,Math.max(0,seconds-.3),0)};
  out.objects=list(stage.objects).map(o=>{
    if(typeof o.id!=='string'||!o.id||cast.has(o.id))fail('every object needs its own id.');
    if(modelIds&&!modelIds.includes(o.model))fail(`unknown object design "${o.model}".`);
    if(o.depth!==undefined)depth(o.depth,`object ${o.id}`);
    return {id:o.id,model:String(o.model),...(o.depth!==undefined?{depth:o.depth}:{}),x:within(o.x,-12,12,0),y:within(o.y,-4,12,0),scale:within(o.scale,.1,4,1),face:o.face<0?-1:1,...(objectViews.includes(o.view)?{view:o.view}:{}),
      riders:list(o.riders).filter(r=>cast.has(r.actor)).map(r=>({actor:r.actor,seat:Math.round(within(r.seat,0,5,0))}))};
  });
  // Whoever is seen on a video call is not in the shot, but their face can act on the screen.
  const props=list(stage.props).slice(0,12),instances=new Set();
  for(const p of props)if(p.instance!==undefined){
    if(!/^[a-zA-Z0-9_-]{1,80}$/.test(p.instance)||instances.has(p.instance))fail('Every prop instance needs a unique stable ID.');
    instances.add(p.instance);
  }
  const actionProp=id=>props.some(p=>(p.instance??p.model)===id);
  const objects=new Map(out.objects.map(o=>[o.id,o])),callers=new Set(list(stage.props).filter(p=>p?.side==='video'&&p.caller).map(p=>p.caller));
  // A look only turns a head toward someone, so one aimed at a thing or at oneself is dropped, not worth losing the scene over.
  out.actions=list(stage.actions).filter(a=>a?.kind!=='look'||(cast.has(a.at)&&a.at!==a.subject)).map(asked=>{
    let a=asked.kind==='follow'?followed(asked,list(stage.actors),list(stage.actions),cast,fail):asked;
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
      if(!cast.has(a.subject)&&!(callers.has(a.subject)&&onScreen.includes(a.kind)))fail(`unknown character "${a.subject}".`);
      if(['drive','sail','path'].includes(a.kind)||!fits(a.kind,type(a.subject)))fail(`a ${type(a.subject)} (${a.subject}) cannot ${a.kind}.`);
    }
    if(['walk','run','drive','sail'].includes(a.kind)&&!Number.isFinite(a.targetX))fail(`${a.kind} needs targetX.`);
    if(a.kind==='path'&&!(list(a.points).length>=2&&a.points.length<=8&&a.points.every(p=>list(p).length===2&&p.every(Number.isFinite))))fail('path needs 2 to 8 points.');
    for(const partner of [['give','hug','holdhands','push'].includes(a.kind)?a.with??'':null])
      if(partner!==null&&(!cast.has(partner)||partner===a.subject))fail(`${a.kind} needs another character in the shot, not "${partner}".`);
    if(ofPlace(a.object)){
      if(!out.matchView)fail(`${a.subject} can only ${a.kind} a thing of the place while the shot matches its reference view.`);
      if(!thingActions.includes(a.kind))fail(`${a.kind} is not possible with a thing that belongs to the place.`);
      const {onto,spot,...own}=a;a={...own,...(a.kind!=='putdown'?{}:ofPlace(onto)?{onto}:list(spot).length===2&&spot.every(v=>Number.isFinite(v)&&Math.abs(v)<=20)?{spot}:{})};
    }
    // Work with the hands can also be done on a part of the drawn place, so a thing that is not here is no reason to lose the scene.
    else if(workKinds.includes(a.kind)){if(!actionProp(a.object)){const thing=out.objects.find(o=>o.id===a.object||o.model===a.object);a={...a,object:thing?.id};if(!thing)delete a.object;}}
    else if(handKinds.includes(a.kind)&&!actionProp(a.object))fail(`${a.kind} needs a prop from this shot, not "${a.object??''}".`);
    if(a.kind==='moveFurniture'&&(!a.worldTarget||!a.targetAnchor))fail('moveFurniture needs a furniture ID and floor destination.');
    if(smartKind(a.kind)&&!a.worldTarget)fail(a.kind+' needs a world object target.');
    if(a.worldTarget!==undefined&&(!['walk','run','sit','stand','moveFurniture',...smartKinds].includes(a.kind)||!/^[\w:/%.-]{1,160}$/.test(a.worldTarget)))fail('Invalid world movement target.');
    if(a.targetAnchor!==undefined&&(!['putdown','moveFurniture'].includes(a.kind)||!/^[\w:/.-]{1,160}$/.test(a.targetAnchor)))fail('Invalid placement destination.');
    if(a.kind==='custom'&&!movementIds.includes(a.movement))fail(`unknown movement "${a.movement}".`);
    if(a.targetDepth!==undefined){depth(a.targetDepth,`${a.subject}'s ${a.kind} targetDepth`);behindCamera(a.targetDepth,`${a.subject} at the end of ${a.kind}`);}
    return {...a,...(a.targetX!==undefined?{targetX:within(a.targetX,-12,12,0)}:{}),...(a.height!==undefined?{height:within(a.height,a.kind==='jump'?.2:0,a.kind==='jump'?2:6,1)}:{}),
      ...(a.intensity!==undefined?{intensity:within(a.intensity,0,1,1)}:{}),...(a.distance!==undefined?{distance:within(a.distance,0,4,1)}:{})};
  });
  // One body does one of these at a time.
  const busy=out.actions.filter(a=>['walk','run','sit'].includes(a.kind));
  for(const [i,a] of busy.entries())for(const b of busy.slice(i+1))
    if(a.subject===b.subject&&a.start<b.start+b.duration-1e-6&&b.start<a.start+a.duration-1e-6)fail(`${a.subject}: ${a.kind} and ${b.kind} overlap.`);
  out.props=props.map(p=>{
    if(p.reader&&(!cast.has(p.reader)||!cast.has(p.holder)))fail('A phone reader and holder must be in the shot.');
    // A reader looks at the screen. From the front of the reader we see the back
    // of the phone. An over-the-shoulder view can see the screen.
    const side=p.reader&&p.reader===p.holder&&out.shot!=='shoulder'?'back':p.side;
    if(p.anchor!==undefined&&!/^[\w:/.-]{1,160}$/.test(p.anchor))fail('Invalid world placement ID.');
    return {model:String(p.model),...(p.instance?{instance:p.instance}:{}),...(p.anchor?{anchor:p.anchor}:{}),...(p.depth!==undefined?{depth:depth(p.depth,`prop ${p.model}`)}:{}),x:within(p.x,-12,12,0),y:within(p.y,-4,12,0),scale:within(p.scale,.1,4,1),front:p.front===true,
      ...(p.motion&&p.motion!=='none'?{motion:p.motion}:{}),...(p.holder&&cast.has(p.holder)?{holder:p.holder}:{}),...(p.reader?{reader:p.reader}:{}),...(phoneSides.includes(side)?{side}:{}),...(side==='video'&&/^[\w-]{1,80}$/.test(p.caller??'')?{caller:p.caller}:{})};
  });
  out.comic=list(stage.comic).slice(0,8).map(c=>{
    if(!comicKinds.includes(c.kind))fail(`unknown comic mark "${c.kind}".`);
    if(c.subject&&!cast.has(c.subject))fail(`unknown character "${c.subject}".`);
    return {kind:c.kind,...(c.subject?{subject:c.subject}:{}),start:within(c.start,0,seconds,0),duration:within(c.duration,.1,seconds,1)};
  });
  if(stage.auto===false)out.auto=false;
  if(stage.crowd)out.crowd={count:Math.round(within(stage.crowd.count,0,30,1)),activity:['walk','cheer'].includes(stage.crowd.activity)?stage.crowd.activity:'stand'};
  const inserts=validateInserts(stage.inserts,{seconds,title,modelIds});
  if(inserts){
    for(const o of inserts){
      if(o.device){
        const device=out.props.find(p=>(p.instance??p.model)===o.device);
        if(o.preset!=='phone'||o.presentation!=='fullFrame'||!device?.holder)fail('A linked phone insert needs a held device in this shot and a full-frame phone insert.');
      }
      for(const [w,h] of [[390,219],[390,693]]){const {problems}=readability(o,w,h);if(problems.length)fail(`insert (${o.purpose}) on a ${w}x${h} phone screen: ${problems[0]}`);}
    }
    out.inserts=inserts;
  }
  return out;
}
