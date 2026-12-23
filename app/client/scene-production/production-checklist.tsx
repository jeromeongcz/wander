import {Check,Lock,LockOpen} from 'lucide-react';
import {unapprovedDesigns} from '../../shared/stick/designs.mjs';
import type {Production,StickTab} from './use-production.ts';

const count=(n:number,word:string)=>n+' '+word+(n===1?'':'s');

/** What still has to be approved before Video Production opens, counted by the rules the server unlocks it with. */
export function ProductionChecklist({production}:{production:Production}){
  const {sheet,setTab,setScene,setShot,resetScopeFeedback}=production;
  if(!sheet?.shots.length)return null;
  const designs=sheet.stickDesigns,drawn=unapprovedDesigns({...designs,approved:{}},sheet.shots).length,refsLeft=unapprovedDesigns({approved:{},...designs},sheet.shots).length;
  const waiting=sheet.audio.filter(a=>!a.hasAudio&&a.pending).length,missing=sheet.audio.filter(a=>!a.hasAudio&&!a.pending).length,long=sheet.audio.filter(a=>a.hasAudio&&a.overlong).length,soundLeft=waiting+missing+long;
  const decisions=sheet.approvals.shots,approved=decisions.filter(q=>q.approved&&!q.timingBlocked).length,shotsLeft=sheet.shots.length-approved,open=!shotsLeft;
  const next=decisions.find(q=>!q.approved&&q.ready),stuck=decisions.find(q=>!q.ready&&q.reason);
  const hint=open?'Every shot is approved. Video Production is open.'
    :'Next: '+(refsLeft?`approve ${count(refsLeft,'reference')}.`:missing?`make ${count(missing,'missing recording')}.`:waiting?`approve ${count(waiting,'recording')} waiting for review.`:long?`shorten ${count(long,'recording')} that ${long===1?'is':'are'} too long.`
      :next?`watch and approve ${count(shotsLeft,'shot')}.`:stuck?.reason??`approve ${count(shotsLeft,'shot')}.`);
  const go=(tab:StickTab)=>{
    if(tab==='Motion & Animation'&&next){setScene(next.sceneId);setShot(next.id);resetScopeFeedback();}
    setTab(tab);document.querySelector('.sequence-production-panel .seq-views')?.scrollIntoView({block:'start'});
  };
  const steps:[string,number,number,StickTab][]=[['References',drawn-refsLeft,drawn,'References'],['Recordings',sheet.audio.length-soundLeft,sheet.audio.length,'Audio'],['Shots',approved,sheet.shots.length,'Motion & Animation']];
  return <section className="production-checklist" aria-label="Before Video Production">
    <ol>{steps.map(([name,done,total,tab],i)=><li key={name} data-done={done===total||undefined}>
      <button type="button" aria-label={`${name}: ${done} of ${total} approved. Open`} onClick={()=>go(tab)}><b aria-hidden="true">{done===total?<Check size={13}/>:i+1}</b><span>{name}</span><small>{done}/{total}</small></button></li>)}
      <li data-done={open||undefined}><div><b aria-hidden="true">{open?<LockOpen size={13}/>:<Lock size={13}/>}</b><span>Video</span><small>{open?'Open':'Locked'}</small></div></li></ol>
    <p role="status">{hint}</p>
  </section>;
}
