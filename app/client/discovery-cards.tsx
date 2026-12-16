import {useState,type ReactNode} from 'react';
import {Bookmark,BookmarkCheck} from 'lucide-react';
import {Dialog} from './dialog.tsx';
import {copyText} from './copy-text.ts';
import {storyFields,type CardText,type Research,type Source,type StoryCard} from '../shared/discovery.ts';

const seconds=(n:number)=>n>=60?`${Math.floor(n/60)} min${n%60?` ${n%60} s`:''}`:`${n} s`;
/** Nothing here has been researched, so anything that sounds like a fact says so. */
const unchecked=(card:CardText)=>card.type==='Fact-based'||card.type==='Folklore';
const tag=(card:CardText)=>card.sources.length?(card.sourcesChecked?' · has sources':' · links not checked'):unchecked(card)?' · not checked':'';
const checkNote=(card:CardText)=>card.sources.length?(card.sourcesChecked?'sources found by web search':'links not checked by WanderHub'):unchecked(card)?'not checked against any source':'';
const about=(card:CardText)=>[card.genre,card.durationSeconds?seconds(card.durationSeconds):''].filter(Boolean).join(' · ');
const asText=(card:CardText)=>[card.title,`${card.type}${checkNote(card)?` (${checkNote(card)})`:''}${about(card)?' · '+about(card):''}`,
  card.premise,card.hook&&'Hook: '+card.hook,card.details,...storyFields.map(([key,label])=>card.story?.[key]?`${label}: ${card.story[key]}`:''),card.sources.length&&['Sources:',...card.sources.map(s=>s.url)].join('\n')].filter(Boolean).join('\n\n');

export const SourceLinks=({sources}:{sources:Source[]})=><ul className="discovery-sources">{sources.map(source=>
  <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a></li>)}</ul>;

/** What a research answer says is known, told and guessed, kept apart from the story ideas. */
export function ResearchNotes({research}:{research:Research}){
  return <section className="discovery-research" aria-label="Research">
    {!!research.findings.length&&<ul className="discovery-findings">{research.findings.map((finding,i)=><li key={i}>
      <span className="tag">{finding.kind}</span><p>{finding.claim}</p>{!!finding.sources.length&&<SourceLinks sources={finding.sources}/>}</li>)}</ul>}
    {!!research.sources.length&&<details><summary>{research.checked?`${research.sources.length} source${research.sources.length===1?'':'s'} from the web search`
      :`${research.sources.length} link${research.sources.length===1?'':'s'} from outside, not checked`}</summary><SourceLinks sources={research.sources}/></details>}
    <small>{research.checked?'A link shows the search found that page, not that it says what is claimed. Open it before relying on it.'
      :'WanderHub did not search for these. Open each link and check it before relying on it.'}</small>
  </section>;
}

/** One story, as it looks both in a conversation and in Saved Stories. */
export function StoryBody({card,label,number,note,children}:{card:CardText;label:string;number?:number;note?:string;children:ReactNode}){
  const [open,setOpen]=useState(false),[copied,setCopied]=useState('');
  const copy=()=>void copyText(asText(card)).then(()=>setCopied('Copied'),()=>setCopied('Copy refused'))
    .then(()=>setTimeout(()=>setCopied(''),2000));
  return <article aria-label={label}>
    <div className="discovery-card-top">{number?<b>#{number}</b>:<span/>}<span className="tag">{card.type}{tag(card)}</span></div>
    <h3>{card.title}</h3>
    {(about(card)||note)&&<small>{[about(card),note].filter(Boolean).join(' · ')}</small>}
    <p>{card.premise}</p>
    {card.hook&&<p className="discovery-hook">{card.hook}</p>}
    {card.story&&<dl className="discovery-review">{([['productionComplexity','Production'],['strengths','Strengths'],['concerns','Concerns']] as const).map(([key,label])=>
      card.story![key]?<div key={key}><dt>{label}</dt><dd>{card.story![key]}</dd></div>:null)}</dl>}
    <div className="discovery-actions">
      <button type="button" onClick={()=>setOpen(true)}>View details</button>
      <button type="button" onClick={copy} aria-live="polite">{copied||'Copy'}</button>
      {children}
    </div>
    {open&&<Dialog title={card.title} close={()=>setOpen(false)}>
      <div className="discovery-details">
        <p>{number?<><b>#{number}</b> · </>:null}{card.type}{checkNote(card)?' · '+checkNote(card):''}{about(card)?' · '+about(card):''}{note?' · '+note:''}</p>
        <h3>Premise</h3><p>{card.premise}</p>
        {card.hook&&<><h3>Hook</h3><p>{card.hook}</p></>}
        {card.details&&<><h3>Details</h3><p>{card.details}</p></>}
        {storyFields.map(([key,label])=>card.story?.[key]?<section key={key}><h3>{label}</h3><p>{card.story[key]}</p></section>:null)}
        {!!card.sources.length&&<><h3>Sources</h3><SourceLinks sources={card.sources}/></>}
      </div>
    </Dialog>}
  </article>;
}

export function StoryCards({cards,disabled,canRefine,superseded,onSave,onRefine,onRestore,onCreate}:{cards:StoryCard[];disabled:boolean;canRefine:boolean;superseded:(card:StoryCard)=>boolean;
  onSave:(card:StoryCard)=>void;onRefine:(card:StoryCard)=>void;onRestore:(card:StoryCard)=>void;onCreate:(card:StoryCard)=>void}){
  return <ul className="discovery-cards">{cards.map(card=><li key={card.id}>
    <StoryBody card={card} number={card.number} label={`Idea ${card.number}: ${card.title}`} note={card.revisesNumber?`New version of #${card.revisesNumber}`:''}>
      <button type="button" disabled={disabled||!canRefine} onClick={()=>onRefine(card)}>Refine</button>
      <button type="button" disabled={disabled} aria-pressed={!!card.savedId} onClick={()=>onSave(card)}>
        {card.savedId?<><BookmarkCheck size={15}/> Saved</>:<><Bookmark size={15}/> Save</>}</button>
      <button type="button" onClick={()=>onCreate(card)}>Create Project</button>
      {superseded(card)&&<button type="button" disabled={disabled||!canRefine} onClick={()=>onRestore(card)}>Restore this version</button>}
    </StoryBody>
  </li>)}</ul>;
}
