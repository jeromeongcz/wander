import {sleepingBaby} from './art/storybook.mjs';

/** A baby in the arms of a grown-up. The plan has no word for it: it sets somebody very small beside a grown-up, who would then stand there like a schoolchild. Here the baby becomes a bundle that grown-up holds in both arms. */
const BABY=.5,BESIDE=1.3,still=['idle','blink','look','smile','tired','cry','sad'],busy=['lie','kneel','walk','run','jump','fly','drive','sail','path','wave','point','give','hug','holdhands','push','pickup','putdown','open','write','eat','drink','stir','wipe','sweep','fix','tap','wear','reach','custom'];
/** How much room the baby takes, for the arms around it: it is drawn by `art`. */
const room=[{type:'ellipse',color:'#b9d0ea',points:[0,.42,.66,.42],width:.02,glow:false}];
const known={plain:new WeakMap(),lit:new WeakMap()};
/** The shot with its babies carried, or the shot itself. `cues` are the spoken lines: whoever speaks is no baby. In `cinema` it stands in the light of a person, not of a thing. */
export function withCarried(stage,designs,cues,cinema){
  const small=(stage.actors??[]).filter(a=>(a.scale??1)<=BABY||designs.people?.[a.id]?.baby);if(!small.length)return {stage,designs};
  const seen=known[cinema?'lit':'plain'],of=seen.get(stage)??seen.set(stage,new WeakMap()).get(stage);if(of.has(designs))return of.get(designs);
  const actions=stage.actions??[],does=(id,kinds)=>actions.some(a=>(a.subject===id||a.with===id)&&kinds(a.kind)),holds=new Set((stage.props??[]).map(p=>p.holder)),arms=new Map(),rides=new Set((stage.objects??[]).flatMap(o=>o.riders??[]).map(r=>r.actor));
  for(const b of small){
    if(rides.has(b.id)||cues?.some(c=>c.speakerId===b.id)||does(b.id,k=>!still.includes(k)))continue;
    const by=stage.actors.filter(a=>(a.scale??1)>=.8&&!designs.people?.[a.id]?.child&&Math.abs(a.x-b.x)<=BESIDE&&!rides.has(a.id)&&!holds.has(a.id)&&![...arms.values()].includes(a.id)&&!does(a.id,k=>busy.includes(k))).sort((p,q)=>Math.abs(p.x-b.x)-Math.abs(q.x-b.x))[0];
    if(by)arms.set(b.id,by.id);
  }
  const to=id=>arms.get(id)??id,made=!arms.size?{stage,designs}:{
    stage:{...stage,focus:to(stage.focus),actors:stage.actors.filter(a=>!arms.has(a.id)),
      // Who looked at the baby looks at whoever has it.
      actions:actions.filter(a=>!arms.has(a.subject)&&to(a.at)!==a.subject).map(a=>arms.has(a.at)?{...a,at:to(a.at)}:a),
      props:[...stage.props??[],...[...arms].map(([baby,holder])=>({model:'baby-'+baby,x:stage.actors.find(a=>a.id===holder).x,y:1.5,scale:1,front:true,motion:'none',holder}))]},
    designs:{...designs,models:[...designs.models??[],...[...arms.keys()].map(id=>({id:'baby-'+id,name:'Baby in a blanket',shapes:room,art:sleepingBaby(designs.people?.[id]),...(cinema?{finish:{id:'baby-'+id,box:[-1.2,-.5,1.2,1.4],size:BABY,floor:[0,0],stands:false}}:{})}))]}};
  of.set(designs,made);return made;
}
