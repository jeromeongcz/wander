import {compileExternalPrompt} from './index.ts';
import type {ExternalGeneratorProfile,ExternalPromptResult,ExternalPromptSection,ExternalPromptWarning} from './types.ts';

export type ExternalVideoCoverage='opening'|'keyframe'|'shot';
export type ExternalVideoInput={
  coverage:ExternalVideoCoverage; renderingStyle:string; approvedStyleDirection?:string; aspectRatio:string|null; subjectHasPeople?:boolean;
  durationSeconds:number; startSeconds:number; endSeconds:number; startState:string; endingState:string;
  subjectMovements:string[]; environmentMovements:string[];
  /** Intermediate visual states with their times in seconds from the start of the video, in order. */
  timedStates?:{at:number;text:string}[];
  cameraDirection:string[]; continuity:string[]; dialogueDirection:string[]; still:boolean;
  negativeInstructions?:string; warnings?:ExternalPromptWarning[]; generatorProfile?:ExternalGeneratorProfile;
};
const section=(heading:string,values:string|string[]|undefined):ExternalPromptSection|null=>{
  const text=(Array.isArray(values)?values:values===undefined?[]:[values]).map(value=>value.trim()).filter(Boolean).join('\n');
  return text?{heading,text}:null;
};

/** Deterministic motion prompt over the existing approved shot/state/coverage data. */
export function compileExternalVideo(input:ExternalVideoInput):ExternalPromptResult{
  const warnings=[...(input.warnings??[])];
  if(!input.startState.trim())warnings.push({code:'missing-video-start-state',level:'review',message:'The approved plan has no explicit starting visual state for this video interval.',action:'Describe the starting state in the approved frame or shot plan.'});
  if(!input.endingState.trim())warnings.push({code:'missing-video-ending-state',level:'review',message:'The approved plan has no explicit ending visual state for this video interval.',action:'Describe the ending state in the approved frame or shot plan, or mark the interval as an intentional still.'});
  const hasCameraMove=input.cameraDirection.some(direction=>!(/\b(?:static|locked|fixed|stationary)\b/i.test(direction)&&!(/\b(?:pan|tilt|zoom|dolly|track|move|shake|focus pull)\b/i.test(direction))));
  const hasMovement=input.subjectMovements.length+input.environmentMovements.length>0||hasCameraMove;
  if(!input.still&&!hasMovement)warnings.push({code:'missing-video-movement',level:'review',message:'This video interval has no explicit subject, environment, or camera movement direction.',action:'Add the intended motion to the approved shot plan, or mark the interval as an intentional still.'});
  if(input.dialogueDirection.length)warnings.push({code:'dialogue-lipsync-not-guaranteed',level:'info',message:'Dialogue is listed as context only. A prompt does not guarantee accurate lip sync.',action:'Review mouth timing and speech sync in the generated video.'});
  if(!Number.isFinite(input.durationSeconds)||input.durationSeconds<=0||Math.abs((input.endSeconds-input.startSeconds)-input.durationSeconds)>0.011){
    warnings.push({code:'invalid-video-duration',level:'blocking',message:'The resolved video duration does not match the selected coverage interval.',action:'Reload the approved shot timing and resolve the coverage again.'});
  }
  const sections=[
    section('Requested duration',`Create one continuous ${input.durationSeconds} second video for the ${input.coverage} interval (${input.startSeconds}–${input.endSeconds} seconds).`),
    section('Starting state',input.startState),
    section('Required subject movement',input.subjectMovements),
    section('Environmental movement',input.environmentMovements),
    section('Camera direction',input.cameraDirection),
    section('Timed progression',(input.timedStates??[]).filter(state=>state.text.trim()&&state.at>=input.startSeconds-1e-6&&state.at<input.endSeconds-1e-6)
      .map(state=>`At ${(state.at-input.startSeconds).toFixed(1)}s: ${state.text.trim()}`)),
    section('Ending state',input.endingState),
    section('Continuity',input.continuity),
    section('Dialogue context',input.dialogueDirection),
    input.still?section('Intentional stillness','Hold this composition for the full interval. Do not add subject, object, environment, or camera movement.'):null,
  ].filter((value):value is ExternalPromptSection=>!!value);
  const result=compileExternalPrompt({assetType:'video',generatorProfile:input.generatorProfile??'universal-video',renderingStyle:input.renderingStyle,
    approvedStyleDirection:input.approvedStyleDirection,subjectHasPeople:input.subjectHasPeople??true,aspectRatio:input.aspectRatio,
    objective:'Create a continuous video using the scene directions below.',
    sections,negativeInstructions:input.negativeInstructions,
    exclusions:['unintended cuts','character morphing','unrelated subject or object changes','unplanned camera changes'] ,warnings});
  return {...result,durationSeconds:Number.isFinite(input.durationSeconds)?input.durationSeconds:undefined};
}
