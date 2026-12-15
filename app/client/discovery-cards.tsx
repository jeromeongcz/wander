import {useState} from 'react';
import {Dialog} from './dialog.tsx';
import type {StoryCard} from '../shared/discovery.ts';

const seconds=(n:number)=>n>=60?`${Math.floor(n/60)} min${n%60?` ${n%60} s`:''}`:`${n} s`;
/** Nothing here has been researched, so anything that sounds like a fact says so. */
const unchecked=(card:StoryCard)=>card.type==='Fact-based'||card.type==='Folklore';
const about=(card:StoryCard)=>[card.genre,card.durationSeconds?seconds(card.durationSeconds):''].filter(Boolean).join(' · ');
const versionNote=(card:StoryCard)=>card.revisesNumber?`New version of #${card.revisesNumber}`:'';

export function StoryCards({cards}:{cards:StoryCard[]}){
  const [open,setOpen]=useState<StoryCard|null>(null);
  return <>
    <ul className="discovery-cards">{cards.map(card=><li key={card.id}><article aria-label={`Idea ${card.number}: ${card.title}`}>
      <div className="discovery-card-top"><b>#{card.number}</b><span className="tag">{card.type}{unchecked(card)?' · not checked':''}</span></div>
      <h3>{card.title}</h3>
      {(about(card)||versionNote(card))&&<small>{[about(card),versionNote(card)].filter(Boolean).join(' · ')}</small>}
      <p>{card.premise}</p>
      {card.hook&&<p className="discovery-hook">{card.hook}</p>}
      <button type="button" onClick={()=>setOpen(card)}>View details</button>
    </article></li>)}</ul>
    {open&&<Dialog title={open.title} close={()=>setOpen(null)}>
      <div className="discovery-details">
        <p><b>#{open.number}</b> · {open.type}{unchecked(open)?' · not checked against any source':''}{about(open)?' · '+about(open):''}{versionNote(open)?' · '+versionNote(open):''}</p>
        <h3>Premise</h3><p>{open.premise}</p>
        {open.hook&&<><h3>Hook</h3><p>{open.hook}</p></>}
        {open.details&&<><h3>Details</h3><p>{open.details}</p></>}
      </div>
    </Dialog>}
  </>;
}
