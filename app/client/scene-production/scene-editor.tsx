import type {Production} from './use-production.ts';
import {MotionAnimationPanel} from './motion-animation-panel.tsx';
import {AudioEffectsPanel} from './audio-effects-panel.tsx';

/** Motion & Animation, or Audio & Effects, under one heading. */
export function SceneEditor({production}:{production:Production}){
  const {reviewOnly,sheet,view,tab,audioFocus}=production;
  if(!sheet)return null;
  return <>
      {!reviewOnly&&view==='Animation'&&tab==='Generate Motion'&&<>
        <h3>{audioFocus?'Audio & Effects':'Motion & Animation'}</h3>
        <MotionAnimationPanel production={production}/>
        <AudioEffectsPanel production={production}/>
      </>}
    </>;
}
