export const newVideoId='new-video';

/** Restore the correct workspace when a link is opened or the page is refreshed. */
export function studioRoute(hash:string):{page:'Create'|'Workspace';selected:string}|null{
  if(hash==='#create')return {page:'Create',selected:newVideoId};
  if(hash==='#create-video')return {page:'Workspace',selected:newVideoId};
  if(hash.startsWith('#autopilot=')&&hash.length>11)return {page:'Create',selected:hash.slice(11)};
  if(hash.startsWith('#project=')&&hash.length>9)return {page:'Workspace',selected:hash.slice(9)};
  return null;
}
