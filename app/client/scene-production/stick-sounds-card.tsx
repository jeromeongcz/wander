import {Footprints} from 'lucide-react';
import type {Production} from './use-production.ts';

const names={footstep:'Footsteps',door:'Doors',paper:'Paper',phone:'Phone messages',room:'Room tone',outside:'Outdoors',rain:'Rain',engine:'Vehicle engines'} as const;

/** Which sound plays for what is on screen: the app's own simple ones, or any from your audio library. */
export function StickSoundsCard({production}:{production:Production}){
  const {sheet,act,busy}=production,sounds=sheet?.stickSounds;
  if(!sounds)return null;
  const save=(kind:string,assetId:string,gain:number)=>void act('Saving automatic sound','/stick-sounds',{kind,assetId:assetId||null,gain});
  return <details className="audio-group"><summary><i className="audio-group-icon" aria-hidden="true"><Footprints size={17}/></i><strong>Automatic sounds</strong><span>{Object.keys(sounds.choices).length} of {Object.keys(names).length} chosen</span></summary>
    <small className="muted">Timed to the picture. A kind with no sound stays silent. You can also use your own or licensed sounds from Assets, Audio. The built-in footsteps follow the floor of each shot: wood, concrete, tile, grass, gravel or water. A footstep sound of your own is used on every floor.</small>
    {Object.keys(names).some(kind=>!sounds.choices[kind])&&<button type="button" className="primary" disabled={busy} onClick={()=>void act('Adding built-in sounds','/stick-sounds',{builtIn:true})}>Use built-in sounds</button>}
    {sounds.music===false&&!sheet.placements?.length&&<p role="status" className="message">This video has no background music yet. Add music you may use in Audio Mixing.</p>}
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
