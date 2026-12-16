// Intelligent Discovery: the form's settings, and what they add to a Story Discovery request. Nothing here calls a provider.
import {directions,influences,storyFields} from '../../shared/discovery.ts';
import {DiscoveryError} from './conversations.mjs';

const bad=message=>{throw new DiscoveryError(400,message);};
const line=(value,max,what)=>{
  if(value===undefined||value==='')return '';
  if(typeof value!=='string'||value.length>max||value.includes('\0'))bad(`Keep ${what} under ${max.toLocaleString('en-US')} characters.`);
  return value.trim();
};

/** Checks the form and pins the chosen DNA versions: their guidance is copied in, so later changes to a profile do not change this conversation. */
export function readConfig(input,storyDna){
  if(!input||typeof input!=='object')bad('Choose your discovery settings.');
  const count=input.count;
  if(!Number.isInteger(count)||count<1||count>6)bad('Ask for between 1 and 6 ideas.');
  const direction=directions.find(d=>d.name===input.direction)?.name??bad('Choose a creative direction.');
  const influence=influences.find(i=>i.id===input.influence)?.id??bad('Choose how much the Story DNA should count.');
  const durationSeconds=input.durationSeconds;
  if(!Number.isInteger(durationSeconds)||durationSeconds<0||durationSeconds>600)bad('Choose a length of up to 10 minutes, or leave it to the AI.');
  const ids=input.profiles??[];
  if(!Array.isArray(ids)||ids.length>3||new Set(ids).size!==ids.length)bad('Choose up to 3 Story DNA profiles.');
  const profiles=ids.map(id=>storyDna.ready(String(id))??bad('One of the Story DNA profiles has no finished DNA yet. Build it first, or untick it.'));
  return {genre:line(input.genre,60,'the genre'),direction,influence,durationSeconds,count,instructions:line(input.instructions,2000,'the instructions'),profiles};
}

/** The first message of the conversation: what was asked for, in words the user can read back. */
export function openingMessage(config){
  return [`Find ${config.count} story idea${config.count===1?'':'s'}.`,
    'Genre: '+(config.genre||'any'),'Direction: '+config.direction,
    config.durationSeconds?`Length: about ${config.durationSeconds} seconds`:'',
    config.profiles.length?`Story DNA: ${config.profiles.map(p=>p.name).join(', ')} (${config.influence})`:'',
    config.instructions].filter(Boolean).join('\n');
}

/** What the screen may know about a conversation's settings. The guidance text stays on the server. */
export const publicConfig=config=>config&&{...config,profiles:config.profiles.map(({id,name,version})=>({id,name,version}))};

const text={type:'string'};
export const storySchema={type:'object',properties:Object.fromEntries(storyFields.map(([key])=>[key,text])),required:storyFields.map(([key])=>key),additionalProperties:false};

const craft=`Each card also has "story", an object with these fields, all strings: ${storyFields.map(([key,label])=>`${key} (${label.toLowerCase()})`).join('; ')}.
Keep each field to one to four sentences (synopsis: up to eight). Use an empty string for a field that does not fit this kind of story, for example a villain or a twist the story does not need.
productionComplexity is Low, Medium or High with a short reason. strengths and concerns are your own brief editorial review: hook, clarity, originality, logic, payoff, and anything that feels too close to a reference story or to another idea in the same answer. Do not promise originality or popularity.
Aim for immediate curiosity, a premise that is easy to picture, people worth caring about, rules that hold, discoveries that build and an ending worth waiting for. Not every story needs the supernatural, a twist, a villain or a cliffhanger. For factual, educational or documentary ideas, never invent facts or sources for effect.
When refining a card, return its complete "story", with every field you were given: change what was asked and whatever logically follows from it, and copy the rest unchanged.`;

export function intelligentBlock(config){
  if(!config)return [craft];
  const direction=directions.find(d=>d.name===config.direction);
  const lines=[craft,`Settings the user chose for this conversation. Their own words in the conversation win over them.
- Number of new ideas: ${config.count}
- Genre: ${config.genre||'any'}
- Creative direction: ${config.direction}. ${direction?.guidance??''}
${config.durationSeconds?`- Target video length: about ${config.durationSeconds} seconds\n`:''}${config.instructions?`- Additional instructions: ${JSON.stringify(config.instructions)}\n`:''}`.trim()];
  if(config.profiles.length){
    const influence=influences.find(i=>i.id===config.influence);
    lines.push(`Story DNA. The user chose ${config.profiles.length===1?'this storytelling profile':'these storytelling profiles; merge what they share and resolve conflicts sensibly'}. ${influence.label} influence: ${influence.guidance}
Start from a premise as big, strange and visual as the DNA asks for, then apply its techniques. It is craft guidance only and never permission to copy a reference's plot, characters, lines, jokes or ending.
${config.profiles.map(p=>`Profile ${JSON.stringify(p.name)}:\n${p.guidance}${p.doNotCopy.length?'\nNever reuse or lightly disguise any of these, which belong to the reference stories:\n- '+p.doNotCopy.join('\n- '):''}`).join('\n\n')}`);
  }
  return lines;
}
