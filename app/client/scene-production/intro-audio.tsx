import {useState} from 'react';
import {timeText} from '../../shared/audio-placements.ts';
import {audioTypes,type AudioType} from '../../shared/audio-labels.ts';
import type {MixAsset} from './audio-mixing-picker.tsx';
import type {Intro,SavedPlacement} from './production-types.ts';

/** The sound a video opens with. It plays once over the first pictures, and can be given to every new video. */
export function IntroAudio({intro,usual,assets,over,busy,onSave}:{intro:Intro|null;usual:{assetId:string;name:string}|null;assets:MixAsset[]|null;/** Placements that begin while the intro plays. */over:SavedPlacement[];busy:boolean;
  onSave:(change:{assetId?:string|null;gain?:number;everyVideo?:boolean})=>Promise<unknown>}){
  const [gain,setGain]=useState<number|null>(null),shown=gain??intro?.gain??0,list=assets??[],length=intro?.seconds??0;
  const saveGain=()=>{if(gain!==null&&gain!==intro?.gain)void onSave({gain}).then(()=>setGain(null));};
  const group=(label:string,items:MixAsset[])=>items.length>0&&<optgroup key={label} label={label}>{items.map(a=><option key={a.id} value={a.id}>{a.name} · {timeText(a.duration)}</option>)}</optgroup>;
  // A sound tagged Intro is listed with the intros, whatever its type.
  const typeOf=(a:MixAsset):AudioType=>a.tags?.includes('Intro')?'intro':a.category??'music';
  return <section className="mix-intro" aria-label="Intro audio">
    <label><strong>Intro audio</strong><select disabled={busy||!assets} value={intro?.assetId??''} onChange={e=>void onSave({assetId:e.target.value||null})}>
      <option value="">No intro</option>
      {intro&&!list.some(a=>a.id===intro.assetId)&&<option value={intro.assetId}>{intro.name??'Missing audio'}</option>}
      {[...audioTypes].sort((a,b)=>Number(b[0]==='intro')-Number(a[0]==='intro')).map(([id,label])=>group(label,list.filter(a=>typeOf(a)===id)))}
    </select></label>
    <small className="muted">Plays once at the start of the video, lower while people speak. The background music waits for it.</small>
    {intro&&<>
      {intro.name===null&&<p role="alert" className="error">Its audio file is gone. Choose another.</p>}
      <audio controls preload="none" src={'/api/assets/'+encodeURIComponent(intro.assetId)} aria-label="Listen to the intro"/>
      <label>Intro volume {Math.round(shown*100)}%<input type="range" min={0} max={100} step={1} disabled={busy} value={Math.round(shown*100)} onChange={e=>setGain(+e.target.value/100)} onPointerUp={saveGain} onKeyUp={saveGain} onBlur={saveGain}/></label>
      {length>30&&<small className="muted">This is {timeText(length)} long. For a short intro, trim it in Assets &gt; Audio and choose the trimmed copy.</small>}
      {over.map(p=><small key={p.id} className="warn-text">“{p.assetName??'Missing audio'}” plays at the same time. To keep the intro clear, let it start at {timeText(length)}.</small>)}
      <label className="inline"><input type="checkbox" disabled={busy} checked={usual?.assetId===intro.assetId} onChange={e=>void onSave({everyVideo:e.target.checked})}/> Start every new video with this intro</label>
    </>}
    {usual&&usual.assetId!==intro?.assetId&&<div className="line"><small className="muted">New videos start with “{usual.name}”.</small><button type="button" disabled={busy} onClick={()=>void onSave({everyVideo:false})}>Stop that</button></div>}
  </section>;
}
