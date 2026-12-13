/** A corrected shot prompt, assembled from approved requirements and user corrections. No arbitrary word/character truncation. */
import {promptDiagnostics} from './prompt-diagnostics.ts';
type Fragment={label:string;value:string};
const stateLabels=['Current visual state','Complete artwork direction','Shot description','Visible subjects'];
const identity=(label:string)=>/identity if visible$|continuity|^visible text$|^elements changing now$/i.test(label);
const scene=/^(shot composition|shot framing|framing|camera angle|camera direction|perspective|visual focus|subject placement|composition|location appearance|lighting|atmosphere|foreground|midground|background|state precedence)$/i;
export function assembleCorrection({prompt,fragments=[],style,correction}:{prompt:string;fragments?:Fragment[];style:{name:string;positive:string};correction:string}){
  const line=(f:Fragment)=>f.label+': '+f.value;
  const rest=fragments.filter(f=>f.label!=='Rendering style'&&f.value);
  const pick=(match:(label:string)=>boolean)=>rest.filter(f=>match(f.label)).map(line);
  const state=pick(l=>stateLabels.includes(l)).sort((a,b)=>stateLabels.findIndex(l=>a.startsWith(l))-stateLabels.findIndex(l=>b.startsWith(l)));
  const required=['Rendering style: '+style.name+'; '+style.positive,
    ...(rest.length?state:[prompt]),'Correction: '+correction.trim(),...pick(identity)];
  const used=new Set([...state,...pick(identity)]);
  const optional=[...pick(l=>scene.test(l)),...pick(l=>!scene.test(l)&&!identity(l)&&!stateLabels.includes(l))].filter(x=>!used.has(x));
  const positive=[...required,...optional].filter(Boolean).join(', ');
  return {positive,omitted:[] as string[],tokenDiagnostics:promptDiagnostics(positive,'',{priorityOrder:['Current visual state','Identity','Style','Composition','Other authored detail'],omissions:[]})};
}
