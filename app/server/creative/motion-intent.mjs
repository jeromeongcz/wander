import {creativeTextProblem} from '../../shared/creative-text.ts';
import { evaluateMotionAtExportRates } from '../../shared/motion-coverage.ts';
import { CreativeError } from './providers.mjs';

const bad=label=>{throw new CreativeError(400,'Invalid motion intent '+label+'.','validation');};
const key=value=>typeof value==='string'&&/^[\w-]{1,80}$/.test(value);
const checkText=(value,label)=>{const problem=creativeTextProblem(value,label);if(problem)throw new CreativeError(400,problem,'validation');};

const stepFits=(step,last,start,end)=>!!step&&typeof step==='object'&&Number.isFinite(step.at)&&step.at>last&&step.at>=start&&step.at<end&&typeof step.visible==='string'&&!!step.visible.trim()&&step.visible.length<=200;
/** Steps are optional text a planner adds. Keep the ones that fit the movement and drop the rest, so one slip cannot reject a whole scene plan. */
export function sanitizeSteps(raw,start,end){
  if(!Array.isArray(raw))return {steps:[],dropped:raw===undefined||raw===null?0:1};
  let last=-Infinity;const steps=[];
  for(const step of raw.slice(0,16))if(stepFits(step,last,start,end)&&!creativeTextProblem(step.visible,'Movement step')){steps.push({at:step.at,visible:step.visible.trim()});last=step.at;}
  return {steps,dropped:raw.length-steps.length};
}
export function validateMotionIntents(input,{sequences=[],seconds,subjects,actionRefs,aliases,ai}){
  if(input===undefined)return undefined; // Legacy drafts are not rewritten.
  if(!Array.isArray(input)||input.length>32)bad('collection');
  const seen=new Set();
  return input.map(raw=>{
    if(!raw||!key(raw.id)||seen.has(raw.id))bad('identifier');
    seen.add(raw.id);
    const normalized=String(raw.subjectId).trim().toLowerCase();
    const candidates=ai?[...new Set(Object.values(aliases??{}).map(group=>group[normalized]).filter(x=>subjects.includes(x)))]:[];
    const subjectId=subjects.includes(raw.subjectId)?raw.subjectId:candidates.length===1?candidates[0]:null;
    const type=typeof raw.type==='string'?raw.type.trim():'';
    let planning;
    if(raw.planning!==undefined&&raw.planning!==null){
      const v=raw.planning;if(typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!['category','pattern','complexity','continuous','storyCritical'].includes(k)))bad('planning hints');
      planning={};
      for(const k of ['category','pattern'])if(v[k]!==undefined&&v[k]!==null){checkText(v[k],'Movement planning '+k);if(v[k].length>100)bad('planning '+k);planning[k]=v[k].trim();}
      if(v.complexity!==undefined&&v.complexity!==null){if(!['simple','moderate','complex'].includes(v.complexity))bad('planning complexity');planning.complexity=v.complexity;}
      for(const k of ['continuous','storyCritical'])if(v[k]!==undefined&&v[k]!==null){if(typeof v[k]!=='boolean')bad('planning '+k);planning[k]=v[k];}
    }
    if(!subjectId)bad('subject');
    checkText(raw.type,'Movement type');
    if(!['required','optional'].includes(raw.importance))bad('importance');
    checkText(raw.visible,'Visible movement description');
    checkText(raw.evidence,'Movement supporting evidence');
    if(!Number.isFinite(raw.start)||!Number.isFinite(raw.end)||raw.start<0||raw.end>seconds||raw.end<=raw.start)bad('timing');
    if(!Array.isArray(raw.actionIds)||raw.actionIds.length>32||raw.actionIds.some(x=>!key(x)))bad('action references');
    const rawSequenceIds=raw.sequenceIds??[];
    if(!Array.isArray(rawSequenceIds)||rawSequenceIds.length>32||rawSequenceIds.some(x=>!key(x)))bad('sequence references');
    const actionIds=[...new Set(raw.actionIds.map(x=>ai?(actionRefs.get(x)??x):x))];
    let steps;
    if(raw.steps!==undefined&&raw.steps!==null){
      if(ai){
        steps=sanitizeSteps(raw.steps,raw.start,raw.end).steps;
      }else{
        if(!Array.isArray(raw.steps)||raw.steps.length>16)bad('steps');
        let last=-Infinity;
        steps=raw.steps.map(step=>{
          if(!stepFits(step,last,raw.start,raw.end))bad('steps');
          checkText(step.visible,'Movement step');last=step.at;
          return {at:step.at,visible:step.visible.trim()};
        });
      }
    }
    const {sequenceIds,coverage,reason}=evaluateMotionAtExportRates({...raw,subjectId,type,actionIds,sequenceIds:rawSequenceIds},sequences,true,{seconds,subjects});
    return {...(planning&&Object.keys(planning).length?{planning}:{}),id:raw.id,subjectId,type,visible:raw.visible.trim(),start:raw.start,end:raw.end,evidence:raw.evidence.trim(),
      importance:raw.importance,actionIds,sequenceIds,coverage,reason,...(steps?.length?{steps}:{})};
  });
}
