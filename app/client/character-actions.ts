import {rootFraction} from '../shared/stick/motion.mjs';
/** What a person in the popup of Assets can be seen doing. The movements are the ones the shots use; nothing here is saved. */
export type Side='Front'|'Left side'|'Back'|'Right side';
/** `every`: a movement that is over in `lasts` seconds and comes again; the others simply go on. `from`: the sides it can be seen from, all of them when not given. */
export type CharacterAction={name:string;kind:string;every?:number;lasts?:number;from?:readonly Side[]};
const face=(name:string,kind:string,from:readonly Side[]=['Front','Left side','Right side']):CharacterAction=>({name,kind,from});
export const characterActions:readonly CharacterAction[]=[
  {name:'Walk',kind:'walk'},{name:'Run',kind:'run'},{name:'Talk',kind:'talk'},{name:'Wave',kind:'wave',every:3.6,lasts:2.6},{name:'Point',kind:'point',every:3.4,lasts:2.2},{name:'Nod',kind:'nod',every:2.6,lasts:1.6},{name:'Shrug',kind:'shrug',every:2.8,lasts:1.5},{name:'Jump',kind:'jump',every:2,lasts:1.2},
  {name:'Sit',kind:'sit',from:['Front']},{name:'Kneel',kind:'kneel',from:['Left side','Right side']},
  face('Happy','smile'),face('Laugh','laugh'),face('Sad','sad'),face('Cry','cry'),face('Angry','angry'),face('Surprised','surprised'),face('Scared','fear'),face('Think','think',['Front','Left side']),face('Confused','confused'),face('Tired','tired'),face('Worried','worried'),face('Proud','proud'),
];
/** How long a movement can be watched before it starts over. */
export const WATCH=600;
const pace:Record<string,number>={walk:1.35,run:2.9};
/** The movement as actions of a shot of WATCH seconds. A walk is under way before the picture opens and goes on after it, so nobody starts or stops,
 * and `x` keeps whoever walks in the middle of the picture. */
export function actionPlan({kind,every,lasts}:CharacterAction,subject:string,turn:{face:number;view?:string},moment=0){
  // Seen from behind, the same arm moves as from the front: it is on the other side of the picture.
  const behind=turn.view==='back',one={subject,kind,...(behind?{direction:'left'}:{})};
  const face=behind?-turn.face:turn.face,start=-WATCH/5,duration=WATCH*1.4,far=(pace[kind]??0)*duration*face,x=-far*rootFraction((moment-start)/duration);
  const actions=far?[{subject,kind,start,duration,targetX:x+far}]:
    every?Array.from({length:Math.floor(WATCH/every)},(_,i)=>({...one,start:.15+i*every,duration:lasts!})):
    kind==='sit'||kind==='kneel'?[{subject,kind,start:0,duration:.5}]:[{...one,start:kind==='talk'?0:-1,duration:WATCH+2}];
  return {actions,face,x};
}
