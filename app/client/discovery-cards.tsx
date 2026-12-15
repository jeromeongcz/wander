import {useState,type ReactNode} from 'react';
import {Bookmark,BookmarkCheck} from 'lucide-react';
import {Dialog} from './dialog.tsx';
import {copyText} from './copy-text.ts';
import type {CardText,StoryCard} from '../shared/discovery.ts';

const seconds=(n:number)=>n>=60?`${Math.floor(n/60)} min${n%60?` ${n%60} s`:''}`:`${n} s`;
/** Nothing here has been researched, so anything that sounds like a fact says so. */
const unchecked=(card:CardText)=>card.type==='Fact-based'||card.type==='Folklore';
const about=(card:CardText)=>[card.genre,card.durationSeconds?seconds(card.durationSeconds):''].filter(Boolean).join(' · ');
const asText=(card:CardText)=>[card.title,`${card.type}${unchecked(card)?' (not checked against any source)':''}${about(card)?' · '+about(card):''}`,
  card.premise,card.hook&&'Hook: '+card.hook,card.details].filter(Boolean).join('\n\n');

/** One story, as it looks both in a conversation and in Saved Stories. */
export function StoryBody({card,label,number,note,children}:{card:CardText;label:string;number?:number;note?:string;children:ReactNode}){
  const [open,setOpen]=useState(false),[copied,setCopied]=useState('');
  const copy=()=>void copyText(asText(card)).then(()=>setCopied('Copied'),()=>setCopied('Copy refused'))
    .then(()=>setTimeout(()=>setCopied(''),2000));
  return <article aria-label={label}>
    <div className="discovery-card-top">{number?<b>#{number}</b>:<span/>}<span className="tag">{card.type}{unchecked(card)?' · not checked':''}</span></div>
    <h3>{card.title}</h3>
    {(about(card)||note)&&<small>{[about(card),note].filter(Boolean).join(' · ')}</small>}
    <p>{card.premise}</p>
    {card.hook&&<p className="discovery-hook">{card.hook}</p>}
    <div className="discovery-actions">
      <button type="button" onClick={()=>setOpen(true)}>View details</button>
      <button type="button" onClick={copy} aria-live="polite">{copied||'Copy'}</button>
      {children}
    </div>
    {open&&<Dialog title={card.title} close={()=>setOpen(false)}>
      <div className="discovery-details">
        <p>{number?<><b>#{number}</b> · </>:null}{card.type}{unchecked(card)?' · not checked against any source':''}{about(card)?' · '+about(card):''}{note?' · '+note:''}</p>
        <h3>Premise</h3><p>{card.premise}</p>
        {card.hook&&<><h3>Hook</h3><p>{card.hook}</p></>}
        {card.details&&<><h3>Details</h3><p>{card.details}</p></>}
      </div>
    </Dialog>}
  </article>;
}

export function StoryCards({cards,disabled,canRefine,onSave,onRefine}:{cards:StoryCard[];disabled:boolean;canRefine:boolean;onSave:(card:StoryCard)=>void;onRefine:(card:StoryCard)=>void}){
  return <ul className="discovery-cards">{cards.map(card=><li key={card.id}>
    <StoryBody card={card} number={card.number} label={`Idea ${card.number}: ${card.title}`} note={card.revisesNumber?`New version of #${card.revisesNumber}`:''}>
      <button type="button" disabled={disabled||!canRefine} onClick={()=>onRefine(card)}>Refine</button>
      <button type="button" disabled={disabled} aria-pressed={!!card.savedId} onClick={()=>onSave(card)}>
        {card.savedId?<><BookmarkCheck size={15}/> Saved</>:<><Bookmark size={15}/> Save</>}</button>
    </StoryBody>
  </li>)}</ul>;
}
