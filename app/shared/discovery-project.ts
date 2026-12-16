/** How a story card fills the normal new-video screen. It only prefills: the user creates, generates and approves as usual. */
import {genres} from './creative.ts';
import {kinds,type Project} from './model.ts';
import {storyFields,type CardText} from './discovery.ts';

/** The longest story idea a project holds. A story over this is reported to the user, never shortened. */
export const premiseLimit=40_000;
export type StoryDraft={title:string;kind:Project['kind'];premise:string;tooLong:boolean;skippedSources:number;
  config:{duration?:number;genre?:string[];sources:{id:string;title:string;url:string;excerpt:string;verified:false}[]}};
/** Sources need a passage as evidence. None has been read here, so the user pastes it after opening the link. */
const excerpt='Not checked yet. Open the link and replace this with the passage that supports your story.';

export function projectFromStory(card:CardText):StoryDraft{
  const genre=genres.find(g=>g!=='AI decides'&&g.toLowerCase()===card.genre.toLowerCase());
  const kind:Project['kind']=card.type==='Folklore'?'Folklore':card.type==='Fact-based'?'Facts & discoveries':kinds[0];
  const usable=(card.sources??[]).filter(s=>s.url.startsWith('https://')&&s.url.length<=500);
  const premise=[card.premise,card.hook&&'Hook: '+card.hook,card.details,
    ...storyFields.map(([key,label])=>card.story?.[key]?`${label}: ${card.story[key]}`:''),
    card.genre&&!genre?'Genre: '+card.genre:'',
    card.type==='Adaptation'?'This is an adaptation.':'',
    card.type==='Fact-based'?'The facts in this idea have not been checked by WanderHub.':''].filter(Boolean).join('\n\n');
  return {title:card.title.slice(0,100),kind,premise,tooLong:premise.length>premiseLimit,skippedSources:(card.sources??[]).length-Math.min(usable.length,8),
    config:{...(card.durationSeconds>=3&&card.durationSeconds<=600?{duration:card.durationSeconds}:{}),...(genre?{genre:[genre]}:{}),
      sources:usable.slice(0,8).map(s=>({id:'S'+crypto.randomUUID().slice(0,8),title:(s.title||s.url).slice(0,120),url:s.url,excerpt,verified:false as const}))}};
}
