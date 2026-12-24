/** What the numbers of posts say, and which comments a person must answer. Worked out here, without AI. */
export type Numbers={views:number|null;avgSeconds:number|null;/** Share still watching at equal steps from start to end. */retention:number[]|null;reactions:number|null;comments:number|null;shares:number|null};
export type PostFacts={seconds:number;hook:string|null;scenes:{title:string;start:number;seconds:number}[]};
export type SocialVideo={id:string;title:string;text:string;created:number;seconds:number|null;link:string|null;numbers:Numbers|null;measured:number|null;before:Numbers|null;facts:PostFacts|null;projectId:string|null;/** Facebook has a picture of it. */picture:boolean};
export type Point={id:string;title:string;advice:string;numbers:string};
export const MIN_POSTS=5;

export const numberText=(n:number|null|undefined)=>n===null||n===undefined?'Not available':n>=1e6?(n/1e6).toFixed(1).replace(/\.0$/,'')+'M':n>=10_000?(n/1000).toFixed(1).replace(/\.0$/,'')+'K':Math.round(n).toLocaleString('en');
export const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');

/** Where the most viewers leave after the first moments, and the scene that plays there. */
export function biggestDrop(v:SocialVideo){
  const r=v.numbers?.retention,seconds=v.facts?.seconds??v.seconds;if(!r||r.length<5||!seconds)return null;
  let best={fall:0,at:0};
  for(let i=1;i<r.length;i++){const at=i/(r.length-1)*seconds,fall=r[i-1]!-r[i]!;if(at>Math.min(3,seconds*.15)&&at<seconds*.95&&fall>best.fall)best={fall,at};}
  if(best.fall<.04)return null;
  const scene=v.facts?.scenes.find(s=>best.at>=s.start&&best.at<s.start+s.seconds);
  return {at:best.at,fall:best.fall,scene:scene?.title??null,text:`${Math.round(best.fall*100)}% of viewers leave around ${clock(best.at)}${scene?`, during “${scene.title}”`:''}.`};
}
const mean=(list:number[])=>list.reduce((n,x)=>n+x,0)/list.length;
/** Compares groups of posts. Each point needs at least two posts on both sides and a clear difference, and shows its numbers. */
export function improvements(videos:SocialVideo[],hourOf:(at:number)=>number=at=>new Date(at).getHours()):Point[]|null{
  const seen=videos.filter(v=>v.numbers?.views!=null);if(seen.length<MIN_POSTS)return null;
  const points:Point[]=[],views=(v:SocialVideo)=>v.numbers!.views!;
  const compare=(id:string,groups:{name:string;advice:string;posts:SocialVideo[]}[],title:(name:string)=>string)=>{
    const ranked=groups.filter(g=>g.posts.length>1).map(g=>({...g,views:mean(g.posts.map(views))})).sort((a,b)=>b.views-a.views);if(ranked.length<2)return;
    const best=ranked[0]!,rest=ranked.at(-1)!;if(best.views<Math.max(rest.views*1.25,rest.views+10))return;
    points.push({id,title:title(best.name),advice:best.advice,numbers:`${best.name}: ${numberText(best.views)} views on average over ${best.posts.length} posts. ${rest.name}: ${numberText(rest.views)} over ${rest.posts.length}.`});
  };
  const drops=seen.map(v=>({v,drop:biggestDrop(v)})).filter(x=>x.drop),early=drops.filter(x=>x.drop!.at<(x.v.facts?.seconds??x.v.seconds??0)*.35);
  if(early.length>1&&early.length>=drops.length/2)points.push({id:'opening',title:'Viewers leave early',advice:'Start with the most surprising moment, or turn on the teaser.',numbers:`In ${early.length} of ${drops.length} posts the biggest loss is in the first third. ${early[0]!.v.title}: ${early[0]!.drop!.text}`});
  const long=seen.filter(v=>v.seconds).sort((a,b)=>a.seconds!-b.seconds!),middle=long[Math.floor(long.length/2)]?.seconds;
  if(middle)compare('length',[{name:`Under ${Math.round(middle)} seconds`,advice:'Keep the next video on the short side.',posts:long.filter(v=>v.seconds!<middle)},{name:`${Math.round(middle)} seconds or longer`,advice:'Give the next story the same room.',posts:long.filter(v=>v.seconds!>=middle)}],n=>n+' does better');
  const hooked=seen.filter(v=>v.facts);
  compare('hook',[{name:'Thumbnail with a question',advice:'Ask a question on the thumbnail that the video answers.',posts:hooked.filter(v=>v.facts!.hook?.includes('?'))},{name:'Thumbnail without a question',advice:'Your viewers react better to a statement than to a question.',posts:hooked.filter(v=>v.facts!.hook&&!v.facts!.hook.includes('?'))},
    {name:'No thumbnail of your own',advice:'The picture Facebook picks does as well. Compare again after more posts.',posts:hooked.filter(v=>!v.facts!.hook)}],n=>n+' does better');
  compare('text',[{name:'Short description',advice:'Keep the description to one or two lines.',posts:seen.filter(v=>v.text.length<=150)},{name:'Long description',advice:'Your viewers like to read more. Keep telling the story in the description.',posts:seen.filter(v=>v.text.length>150)}],n=>n+' does better');
  const part=(from:number,to:number)=>seen.filter(v=>{const h=hourOf(v.created);return from<to?h>=from&&h<to:h>=from||h<to;});
  compare('time',[{name:'Morning',advice:'Post in the morning, from 5 to 11.',posts:part(5,11)},{name:'Midday and afternoon',advice:'Post between 11 and 17.',posts:part(11,17)},{name:'Evening',advice:'Post in the evening, from 17 to 22.',posts:part(17,22)},{name:'Night',advice:'Late posts do well for you, after 22.',posts:part(22,5)}],n=>n+' posts do better');
  return points;
}

export const isQuestion=(text:string)=>/[?？]/.test(text)||/^\s*(?:ano|sino|saan|kailan|bakit|paano|may\s+part|kelan|asa|kanus-?a|ngano|unsa|kinsa|who|what|when|where|why|how|is there|will there)\b/iu.test(text);
export const onlyEmoji=(text:string)=>!!text.trim()&&!/[\p{L}\p{N}]/u.test(text.replace(/[#*0-9]\uFE0F?\u20E3/gu,''))&&/\p{Extended_Pictographic}/u.test(text);
/** "Next" and words like it also mean next time or next to. They count with a part or story after them, in a question, or alone. */
const nextWord='\\b(?:next(?!\\s+(?:time|to|week|month|year|door)\\b)|kasunod|susunod|sunod|tuloy)\\b';
const asks=[/\b(?:part|pt|episode|ep)\.?\s*(?:\d+|two|three|next)\b|\b(?:continuation|karugtong|to be continued|sequel)\b/iu,
  new RegExp(nextWord+'[^.!]*\\b(?:parts?|episodes?|ep|ku?wento|story|stories|videos?|chapters?)\\b','iu'),new RegExp('^[^\\p{L}\\p{N}]*'+nextWord+'(?:\\s+(?:na|po|please|pls|naman|ulit)\\b)*[^\\p{L}\\p{N}]*$','iu')];
export const asksNext=(text:string)=>asks.some(r=>r.test(text))||isQuestion(text)&&new RegExp(nextWord,'iu').test(text);

const topics:[string,RegExp][]=[
  ['a link',/https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|ph|io|ly|me|shop|xyz|info)\b/iu],
  ['personal details',/[\w.+-]+@[\w-]+\.\w+|(?:\+?\d[\s().-]*){7,}|\b(?:address|password|gcash|account number|bank account|contact number|phone number)\b/iu],
  ['a threat',/\b(?:kill|papatayin|patayin|patyon|sasaktan|bomb|shoot you|find you|hanapin kita|abangan)\b/iu],
  ['self-harm or health',/\b(?:suicid\w*|depress\w*|self.?harm|magpakamatay|magpapakamatay|gusto ko na(?:ng)? mamatay|cancer|doctor|doktor|gamot|medicine|hospital|sakit ko|may sakit)\b/iu],
  ['law',/\b(?:lawyer|abogado|lawsuit|sue|sued|copyright|dmca|legal|illegal|kasuhan|report(?:ed|ing)? (?:you|this|ka|kita))\b/iu],
  ['money',/\b(?:refund|scam\w*|bayad|pera|utang|loan|invest\w*|money|sponsor\w*|price|magkano|crypto|bitcoin)\b/iu],
  ['a complaint',/\b(?:complain\w*|reklamo|worst|disappointed|disappointing|fake news|stolen|ninakaw|nakaw|kinopya|copied|plagiari\w*|boring|pangit|basura|trash|garbage|unfollow\w*|offensive|racist)\b/iu],
  ['an insult',/\b(?:stupid|idiot|dumb|shut up|hate you|f+u+c+k+\w*|sh[i1]t\w*|bitch|asshole|bobo|tanga|gago|gaga|ulol|putang?\s*ina\w*|puta|tarantado|inutil|buang|yawa|pisti|bwisit|bwiset|kupal|loser)\b/iu],
];
/** Why a person must answer this comment, or null. Rather too careful than sorry. */
export const needsPerson=(text:string):string|null=>topics.find(([,r])=>r.test(text.normalize('NFKC')))?.[0]??null;

export type Rule={id:string;name:string;on:boolean;when:'words'|'emoji'|'next';words:string[];replies:string[]};
export function matchRule(rules:Rule[],text:string){
  const flat=text.normalize('NFKC').toLocaleLowerCase();
  return rules.find(r=>r.on&&r.replies.length&&(r.when==='emoji'?onlyEmoji(text):r.when==='next'?asksNext(text):r.words.some(w=>new RegExp('(?<![\\p{L}\\p{N}])'+w.toLocaleLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','u').test(flat))))??null;
}
/** Is this moment in the quiet hours? They may run past midnight. */
export function quiet(at:Date,from:string,to:string){
  if(!from||!to||from===to)return false;
  const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3,5)),now=at.getHours()*60+at.getMinutes(),a=minutes(from),b=minutes(to);
  return a<b?now>=a&&now<b:now>=a||now<b;
}
export type AutoSettings={on:boolean;mode:'ask'|'auto';ai:boolean;aiMode:'ask'|'auto';facts:string;perHour:number;perDay:number;quietFrom:string;quietTo:string;rules:Rule[];since:number;/** Why it stopped by itself. */stopped:string|null;/** The AI that was agreed to. */route:{provider:string;model:string;reasoning:string}|null};
export const autoDefault:AutoSettings={on:false,mode:'ask',ai:false,aiMode:'ask',facts:'',perHour:20,perDay:100,quietFrom:'22:00',quietTo:'07:00',rules:[],since:0,stopped:null,route:null};
export const COMMENT_MAX=2000;
