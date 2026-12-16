/** Story Discovery: what the server and the screen share. */
export const storyTypes=['Fiction','Fact-based','Folklore','Adaptation'] as const;
export const discoveryModes=['auto','brainstorm','surprise','research'] as const;
/** Providers whose web search WanderHub can check. Codex and OpenRouter Free do not return what they searched. */
export const researchProviders:readonly string[]=['Claude Code'];
export type Source={url:string;title:string};
export const findingKinds=['Fact','Folklore','Speculation'] as const;
/** A "Fact" without a source to open is shown as unverified. */
export type Finding={claim:string;kind:typeof findingKinds[number]|'Unverified';sources:Source[]};
/** `checked` means the links came from a search this app ran. It does not mean a page says what is claimed. */
export type Research={findings:Finding[];sources:Source[];checked:boolean;removed:number};
export type DiscoveryMode=typeof discoveryModes[number];
/** What an Intelligent Discovery story carries beyond title, premise, hook, genre and length, in the order it is shown. */
export const storyFields=[
  ['synopsis','Synopsis'],['tone','Tone'],['worldRules','World rules'],['mainCharacter','Main character'],['supportingCharacters','Supporting characters'],
  ['emotionalMotivation','Emotional motivation'],['incitingIncident','Inciting incident'],['conflict','Conflict'],['escalation','Escalation'],
  ['foreshadowing','Foreshadowing'],['revelation','Revelation'],['ending','Ending'],['finalPayoff','Final payoff'],['narrationPerspective','Narration perspective'],
  ['visualPotential','Visual storytelling'],['productionComplexity','Production complexity'],['strengths','Strengths'],['concerns','Concerns'],
] as const;
export type StoryFields=Record<typeof storyFields[number][0],string>;
/** Creative directions are guidance for the AI, not formulas. */
export const directions=[
  {name:'Strange Town',blurb:'One place, one impossible rule',guidance:'A community living with one strange condition that everyone else treats as normal. Do not open with a stock phrase such as "In this town".'},
  {name:'Impossible World',blurb:'The world itself works differently',guidance:'A world where something fundamental works differently, shown through what ordinary life has become.'},
  {name:'Emotional Twist',blurb:'A turn that changes what it meant',guidance:'Built around people who matter to each other, with a discovery that changes what earlier moments meant.'},
  {name:'Unexpected Horror',blurb:'Ordinary, then deeply wrong',guidance:'Dread that grows out of something ordinary or comforting. Unease before shocks.'},
  {name:'Absurd Comedy',blurb:'Ridiculous, played straight',guidance:'A ridiculous premise taken completely seriously, with humor from logistics, logic and character.'},
  {name:'Surprise Me',blurb:'Anything at all',guidance:'Explore widely. Make the ideas as different from each other as possible, while respecting what the user asked for.'},
] as const;
export const influences=[
  {id:'light',label:'Light',guidance:'use the techniques as general inspiration and keep maximum creative freedom.'},
  {id:'balanced',label:'Balanced',guidance:'combine the techniques with your own independent exploration.'},
  {id:'strong',label:'Strong',guidance:'follow the profile\'s structure, pacing, emotional progression and techniques closely.'},
] as const;
export type IntelligentSettings={genre:string;direction:string;influence:typeof influences[number]['id'];durationSeconds:number;count:number;instructions:string;profiles:{id:string;name:string;version:number}[]};
export type StoryCard={id:string;ideaId:string;number:number;revisesNumber:number|null;title:string;premise:string;genre:string;hook:string;
  type:typeof storyTypes[number];details:string;durationSeconds:number;sources:Source[];sourcesChecked:boolean;savedId:string|null;savedEdited:boolean;story?:StoryFields};
export type CardText=Pick<StoryCard,'title'|'premise'|'genre'|'hook'|'type'|'details'|'durationSeconds'|'sources'|'sourcesChecked'|'story'>;
export type SavedStory={id:string;card:CardText;edited:boolean;created:number;conversationId:string|null};
/** The quick refinements. "similar" asks for other stories, so it makes no new version of the card. */
export const refinements=[['Darker','Make #n darker.'],['Plot twist','Add a plot twist to #n.'],['More emotional','Make #n more emotional.'],['Simplify','Simplify #n.'],
  ['Change setting','Change the setting of #n.'],['Change ending','Change the ending of #n.'],['Short video','Make #n work as a short video.'],['Longer','Make #n longer.'],['Similar stories','Give me stories similar to #n.']] as const;
type RouteLike={provider:string;model:string;reasoning:string};
/** The route a Story Discovery request will use: its own override in Settings, or the default. */
export const routeFor=<T,>(routes:{default:T|null;overrides:Record<string,T>},process:string)=>routes.overrides[process]??routes.default;
/** What the user confirmed. A different provider, model or reasoning level has to be confirmed again. */
export const routeKey=(route:RouteLike)=>[route.provider,route.model,route.reasoning].join('|');
/** Searching the web is confirmed on its own, and leaving Research is confirmed again. */
export const confirmKey=(route:RouteLike,mode:DiscoveryMode)=>routeKey(route)+(mode==='research'?'|research':'');
export type DiscoveryMessage={id:string;role:'user'|'assistant';origin:'user'|'ai'|'imported'|'saved'|'restored';refine:number|null;content:string;note:string;created:number;
  route:RouteLike|null;usage:{input:number|null;output:number|null}|null;research:Research|null;cards:StoryCard[]};
export type DiscoveryJobState={id:string;messageId:string;state:string;stage:string;detail:string|null};
export type DiscoveryConversation={id:string;title:string;created:number;updated:number;confirmedRoute:string;intelligent:IntelligentSettings|null;messages:DiscoveryMessage[];job:DiscoveryJobState|null};
