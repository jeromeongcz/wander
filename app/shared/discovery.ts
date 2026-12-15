/** Story Discovery: what the server and the screen share. */
export const storyTypes=['Fiction','Fact-based','Folklore','Adaptation'] as const;
export const discoveryModes=['auto','brainstorm','surprise'] as const;
export type DiscoveryMode=typeof discoveryModes[number];
export type StoryCard={id:string;ideaId:string;number:number;revisesNumber:number|null;title:string;premise:string;genre:string;hook:string;
  type:typeof storyTypes[number];details:string;durationSeconds:number;savedId:string|null;savedEdited:boolean};
export type CardText=Pick<StoryCard,'title'|'premise'|'genre'|'hook'|'type'|'details'|'durationSeconds'>;
export type SavedStory={id:string;card:CardText;edited:boolean;created:number;conversationId:string|null};
/** The quick refinements. "similar" asks for other stories, so it makes no new version of the card. */
export const refinements=[['Darker','Make #n darker.'],['Plot twist','Add a plot twist to #n.'],['More emotional','Make #n more emotional.'],['Simplify','Simplify #n.'],
  ['Change setting','Change the setting of #n.'],['Change ending','Change the ending of #n.'],['Short video','Make #n work as a short video.'],['Longer','Make #n longer.'],['Similar stories','Give me stories similar to #n.']] as const;
type RouteLike={provider:string;model:string;reasoning:string};
/** The route a Story Discovery request will use: its own override in Settings, or the default. */
export const routeFor=<T,>(routes:{default:T|null;overrides:Record<string,T>},process:string)=>routes.overrides[process]??routes.default;
/** What the user confirmed. A different provider, model or reasoning level has to be confirmed again. */
export const routeKey=(route:RouteLike)=>[route.provider,route.model,route.reasoning].join('|');
export type DiscoveryMessage={id:string;role:'user'|'assistant';origin:'user'|'ai'|'imported'|'saved';refine:number|null;content:string;note:string;created:number;
  route:RouteLike|null;usage:{input:number|null;output:number|null}|null;cards:StoryCard[]};
export type DiscoveryJobState={id:string;messageId:string;state:string;stage:string;detail:string|null};
export type DiscoveryConversation={id:string;title:string;created:number;updated:number;confirmedRoute:string;messages:DiscoveryMessage[];job:DiscoveryJobState|null};
