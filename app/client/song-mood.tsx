import {useState} from 'react';
import {request} from './api.ts';
import {songMoods,type SongMood} from '../shared/auto-music.ts';

export type SongTag={assetId:string;filipino:boolean;moods:SongMood[];credit:string};
export const moodNames:Record<SongMood,string>={happy:'Happy',calm:'Calm',sad:'Sad',tense:'Tense',hopeful:'Hopeful',christmas:'Christmas'};
/** Marks one audio file as a song Create with AI may choose, and what it suits. A file with no mood is never chosen. */
export function SongMoods({assetId,name,tag,onSaved,onError}:{assetId:string;name:string;tag?:SongTag;onSaved:()=>unknown;onError:(message:string)=>void}){
  const [credit,setCredit]=useState(tag?.credit??''),[busy,setBusy]=useState(false),moods=tag?.moods??[],filipino=tag?.filipino??false;
  const save=async(change:Partial<SongTag>)=>{setBusy(true);onError('');try{await request('/assets/'+assetId+'/music',{moods,filipino,credit:credit.trim(),...change});await onSaved();}catch(e){onError(e instanceof Error?e.message:'The song was not saved.');}finally{setBusy(false);}};
  return <div className="song-mood" role="group" aria-label={'Use as music: '+name}><small className="muted">Use as music in Create with AI. Pick the moods it suits; use only music you are allowed to use.</small>
    <div>{songMoods.map(m=><button type="button" key={m} aria-pressed={moods.includes(m)} disabled={busy} onClick={()=>void save({moods:moods.includes(m)?moods.filter(x=>x!==m):[...moods,m]})}>{moodNames[m]}</button>)}
      {moods.length>0&&<button type="button" aria-pressed={filipino} disabled={busy} onClick={()=>void save({filipino:!filipino})}>Filipino song</button>}</div>
    {moods.length>0&&<label>Credit, if the licence asks for one<input value={credit} maxLength={300} placeholder="Song by artist, licence" onChange={e=>setCredit(e.target.value)} onBlur={()=>{if(credit.trim()!==(tag?.credit??''))void save({});}}/></label>}</div>;
}
