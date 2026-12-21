import type {Production} from './use-production.ts';

const names={footstep:'Footsteps',engine:'Vehicle engines',rain:'Rain'} as const;

/** Which of your own audio library sounds plays for what is on screen. None ship with the app. */
export function StickSoundsCard({production}:{production:Production}){
  const {sheet,act,busy}=production,sounds=sheet?.stickSounds;
  if(!sounds)return null;
  const save=(kind:string,assetId:string,gain:number)=>void act('Saving automatic sound','/stick-sounds',{kind,assetId:assetId||null,gain});
  return <details className="audio-group"><summary><strong>Automatic sounds</strong><span>{Object.keys(sounds.choices).length} of 3 chosen</span></summary>
    <small className="muted">Footsteps, engines and rain are timed to the picture. Add your own or licensed sounds in Assets, Audio; a kind with no sound stays silent.</small>
    {(Object.keys(names) as (keyof typeof names)[]).map(kind=>{
      const choice=sounds.choices[kind],gain=choice?.gain??1;
      return <div className="audio-cue-actions" key={kind}>
        <label>{names[kind]}<select disabled={busy} value={choice?.assetId??''} onChange={e=>save(kind,e.target.value,gain||1)}>
          <option value="">No sound</option>{sounds.library.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        {choice&&<>
          <label>Volume<input key={gain} type="range" min={0} max={2} step={.05} defaultValue={gain} disabled={busy} onPointerUp={e=>save(kind,choice.assetId,Number(e.currentTarget.value))} onKeyUp={e=>save(kind,choice.assetId,Number(e.currentTarget.value))}/></label>
          <button type="button" disabled={busy} onClick={()=>save(kind,choice.assetId,gain?0:1)}>{gain?'Mute':'Unmute'} {names[kind].toLowerCase()}</button>
        </>}
      </div>;
    })}
  </details>;
}
