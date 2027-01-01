import {useSequenceProduction,type SequenceProductionProps} from './scene-production/use-production.ts';
import {ShotCheck} from './scene-production/shot-check.tsx';
import {StickProduction} from './scene-production/stick-production.tsx';
import {VideoStage} from './scene-production/video-stage.tsx';

// Scene Production and Automatic composition share one state hook.
export function SequenceProduction(props:SequenceProductionProps){
  const production=useSequenceProduction(props);
  if(!props.reviewOnly)return <><StickProduction production={production} references={props.references}/>{props.check&&<ShotCheck production={production} references={props.references} ask={props.check}/>}</>;
  return <VideoStage production={production} check={props.check} references={props.references}/>;
}
