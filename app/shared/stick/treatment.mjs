// Pure, deterministic color and artwork treatments shared by player and renderer.
// Never fetch external assets; changing artwork never changes an actor's pose.
const hex=rgb=>'#'+rgb.map(x=>Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0')).join('');
const base={id:'plain',color:c=>c};
export const defaultTreatment=Object.freeze(base);
export function artTreatment(style,region='environment'){return paintedStyles.includes(style)&&region==='environment'?(isFine(style)?cinematic:storytime):defaultTreatment}
/** The styles whose rooms are painted: a table in front, a drifting camera and lamp light. They differ in how people are drawn. */
export const paintedStyles=['Bold Line Cartoon Stickman','Storytime Stickman','Cinematic Cartoon','Storybook Cartoon 3D','Cinematic Cartoon 3D'];
/** Styles with full-bodied people, whose places are drawn as solid, lit material. */
export const isFine=style=>style==='Cinematic Cartoon'||isBook(style);
/** The styles whose people are those of the storybook rig: the same drawings, measures and movements in another light. */
export const isBook=style=>style==='Storybook Cartoon 3D'||style==='Cinematic Cartoon 3D';
/** Painted places are a little richer in colour than their designs. */
const storytime=Object.freeze({...base,id:'Storytime Stickman',color:c=>{if(!/^#[a-f\d]{6}$/i.test(c??''))return c;const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),l=.3*rgb[0]+.59*rgb[1]+.11*rgb[2];return hex(rgb.map(v=>l+(v-l)*1.28));}});
/** `fine` draws designed places and things as solid, lit material. */
const cinematic=Object.freeze({...storytime,id:'Cinematic Cartoon',fine:true});
const silhouette=Object.freeze({...base,color:()=>'#1a1723'});
export const silhouetteTreatment=()=>silhouette;
// Grey scenes keep glowing shapes in colour, because those are drawn with the default treatment.
export function greyTreatment(treatment){return {...treatment,color:c=>{const out=treatment.color(c);if(!/^#[a-f\d]{6}$/i.test(out??''))return out;const [r,g,b]=[1,3,5].map(i=>parseInt(out.slice(i,i+2),16)),l=.2126*r+.7152*g+.0722*b;return hex([l,l,l])}}}
