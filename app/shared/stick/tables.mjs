/** Which table stands in a place, from the place's name. In one project no two places have the same one; the same room at another hour keeps its own. */
const kinds=[
  ['steel',/hospital|clinic|\bward\b|operating|ospital|klinika|operasyon|laborator/i],
  ['work',/workshop|construction|garage|carpent|talyer|karpint|pagawaan/i],
  ['stall',/restaurant|canteen|carinderia|eatery|shop|store|market|bakery|pharmacy|check-?out|\bmall\b|salon|restawran|restoran|kari?nderya|kantina|tindahan|palengke|panaderya|botika|parmasya/i],
  ['desk',/office|school|class|\bbank\b|library|police|lobby|municipal|opisina|tanggapan|paaralan|eskwela|silid-aralan|aklatan|munisipyo|presinto/i],
  ['dining',/kitchen|dining|\btable\b|kusina|hapag|kainan|lutuan|\bmesa\b/i],
  ['bed',/bedroom|sleep|k[uw]w?arto|\bsilid\b|tulugan|tulog/i],
  ['small',/living|\bsala\b|window|door|hallway|porch|bintana|pinto|pasilyo|balkonahe/i],
];
export const tableKind=name=>kinds.find(([,words])=>words.test(name??''))?.[0]??'dining';
/** Small tables hold only what lies on them, so without that there is none. */
export const smallTables=['small','bed','steel'];
/** Rooms with tiles underfoot, whatever colour the design gave the floor. */
export const tiled=name=>['steel','desk','stall'].includes(tableKind(name));
/** A place without the hour in its name: "Sala (gabi)" and "Sala sa umaga" are one room. */
const hour=/\b(?:(?:sa|in the|at|tuwing)\s+)?(?:gabi|umaga|hapon|tanghali|madaling[- ]araw|takipsilim|night|morning|afternoon|evening|noon|day|dawn|dusk|sunset|sunrise)\b/gi;
export const roomName=name=>(name??'').toLowerCase().replace(hour,' ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/** The table of every place, by the id of its design. A place added later never changes the ones before it. */
export function tablesOf(environments=[]){
  const count={},rooms=new Map();
  return new Map(environments.filter(e=>e?.identity?.id).map(e=>{
    const room=roomName(e.name)||e.name;
    if(!rooms.has(room)){const kind=tableKind(e.name);rooms.set(room,{kind,n:count[kind]??0});count[kind]=(count[kind]??0)+1;}
    return ['place-'+e.identity.id,rooms.get(room)];
  }));
}
