/** What changes about a person from shot to shot: the face they keep when no feeling is planned, and which of their clothes they wear. Read from the plan's own words; the rest of the look stays that of the whole video. */
import {garments,dresses,lowers,shoes,tops,peopleOf} from './hints.mjs';
import {inEnglish} from '../filipino.mjs';

const without=text=>text.replace(/\b(?:no|not|without|never|nothing|instead of)\b[^,.;]*/g,'');
/** The words of each person in a line such as “Eli cold, eyes lowered; Mang Dado puzzled.” `main` is meant when nobody is named. */
export function wordsOf(text,people,main){
  const out=new Map(),plain=v=>v.toLowerCase().replace(/[’]/g,"'"),all=people.map(p=>({...p,parts:[...new Set(plain(p.name).split(/[\s.]+/))].filter(w=>w.length>2&&!/^(?:the|ang|nina)$/.test(w))}));
  const own=all.map(p=>({...p,parts:p.parts.filter(w=>all.filter(o=>o.parts.includes(w)).length===1)})),say=(ids,words)=>ids.forEach(id=>out.set(id,(out.get(id)??'')+words));
  const find=own.flatMap(p=>p.parts.map(w=>[w,p.id]));if(people.some(p=>p.baby)&&!find.some(([w])=>w==='baby'))find.push(['baby',people.find(p=>p.baby).id]);
  const names=find.length?new RegExp(`\\b(${find.map(([w])=>w.replace(/[^\p{L}\d']/gu,'\\$&')).join('|')})\\b(?:'s)?`,'gu'):null;
  let now=main?[main]:[];
  for(const sentence of plain(text).split(/(?<=[.;])\s+/)){
    let from=0,last=-9;
    if(/^(?:both|they|all)\b/.test(sentence))now=people.map(p=>p.id);
    for(const m of names?sentence.matchAll(names):[]){
      const id=find.find(([w])=>w===m[1])[1],before=sentence.slice(from,m.index);
      // “Watches Eli”, “at Mang Dado”: they are looked at, and the words go on about the other one. “Mang” and “Dado” are one name.
      if(/\b(?:at|on|to|with|of|for|behind|toward|towards|beside|from|than|over|follow\w*|watch\w*|hug\w*|avoid\w*)\s+(?:the\s+|young\s+|\w+\s+)?$/.test(before)&&before.trim().split(/\s+/).length>1&&last!==m.index)continue;
      const joined=from>0&&/^\s*(?:and|,|&|, and)?\s*$/.test(before);
      if(!joined){say(now,before);now=[];}
      if(!now.includes(id))now=[...now,id];
      from=last=m.index+m[0].length;
    }
    say(now,sentence.slice(from)+' ');
  }
  return out;
}

const DOWN=[['fear',/\b(?:afraid|fright\w*|scared|terrif\w*|fear|panic\w*)\b/],['angry',/\b(?:ang(?:ry|er)|furious|resent\w*|glar\w+|bitter\w*|jaw (?:is )?(?:set|tight)|tight(?: |-)jaw\w*|set jaw|eyes narrow\w*(?! with worry)|narrowed(?! with worry))\b/],
  ['sad',/\b(?:sad\w*|hurt|guilt\w*|asham\w*|shame|regret\w*|tears|grief|griev\w*|sorrow\w*|sorry|heavy|betray\w*|lonely|cry\w*|weep\w*|glisten\w*|eyes shin\w*|wet|disappoint\w*|frown\w*|trembl\w*)\b/],
  ['worried',/\b(?:worr\w*|uneas\w*|tense|anxi\w*|nervous\w*|guarded|wary|stun\w*|startl\w*|shock\w*|concern\w*|troubl\w*|unsure|unsatisf\w*|watchful|hurried|apolog\w*|plead\w*|strain\w*|stiff|brows draw\w*|(?:mouth|lips) (?:pressed|tight\w*)|tight mouth)\b/],['confused',/\b(?:puzzl\w*|confus\w*)\b/]];
const WARM=/\b(?:smil\w*|grin\w*|warm\w*|gentl\w*|kind|tender\w*|cheer\w*|proud\w*|pride|glad|happy|hope\w*|relie\w*|shy|easy|friendly|curious|touched|polite|bright|eased|loyal|innocent|careless|dimple\w*|soft)\b/,PLAIN=/\b(?:calm|quiet\w*|tired|still|determin\w*|focus\w*|thoughtful|thought|serious\w*|silent\w*|professional|patient|steady|searching|cold|closed|distant|asleep|wide|widen\w*|eyes (?:down|lowered))\b/;
/** The feeling some words describe: the first dark one, else a warm one, else a plain face; undefined when they name none. */
const moodIn=words=>DOWN.map(([mood,find])=>[mood,words.search(find)]).filter(f=>f[1]>=0).sort((a,b)=>a[1]-b[1])[0]?.[0]??(WARM.test(words)?'warm':PLAIN.test(words)?'calm':undefined);
/** How a face begins and ends: “a smile that fades into quiet sadness”. */
export function moodOf(text){
  let words=without(inEnglish(text).toLowerCase());
  // “A faint smile near the end” is the end, wherever it stands.
  const late=/[^,.;]*\b(?:near|at|toward) the end\b/.exec(words);if(late)words=words.replace(late[0],'')+' then '+late[0];
  const cut=/\bthen\b|\bfad\w+(?: into| to)?\b|\bturn\w* (?:in)?to\b|\bfrom\b(?=.*\bto\b)/.exec(words);
  if(!cut)return {from:moodIn(words)};
  const [a,b]=cut[0]==='from'?words.slice(cut.index).split(/\bto\b/):[words.slice(0,cut.index),words.slice(cut.index+cut[0].length)],from=moodIn(a),to=moodIn(b)??(/^fad/.test(cut[0])?'calm':undefined);
  return {from:from??to,to:to??from};
}
const planned=['smile','sad','fear','angry','surprised','cry','laugh','think','confused','tired','worried','proud'];
/** The resting face of everybody in a shot. Whoever the plan says nothing about keeps the friendly one, unless somebody there is down. */
export function moodsOf(shot,people){
  const text=shot.fields?.Expressions,out={};if(!text?.trim()||!people.length)return out;
  const said=wordsOf(text,people,people.some(p=>p.id===shot.stage?.focus)?shot.stage.focus:people[0].id),mood=new Map(people.map(p=>[p.id,moodOf(said.get(p.id)??'')])),down=[...mood.values()].some(m=>m.from&&!['warm','calm'].includes(m.from)||m.to&&!['warm','calm'].includes(m.to));
  for(const p of people){
    if(p.baby)continue;
    const m=mood.get(p.id),from=m.from??(down||said.get(p.id)?.trim()?'calm':'warm'),to=m.to??from;if(from==='warm'&&to==='warm')continue;
    // The change comes with the last feeling that is planned, else in the middle.
    const at=(shot.stage?.actions??[]).filter(a=>a.subject===p.id&&planned.includes(a.kind)&&a.start>.3).map(a=>a.start).sort((a,b)=>b-a)[0]??shot.seconds/2;
    out[p.id]=from===to?{from}:{from,to,at:Math.round(at*100)/100};
  }
  return out;
}

// A ceremony at school is a ceremony, and a room in a hospital is nobody's home.
const KINDS=[['ceremony',/ceremon|graduation|recognition|award|medal|wedding|parangal|seremonya|pagtatapos|pagkilala|kasal/],['school',/school|classroom|campus|canteen|paaralan|eskwela|silid-aralan|kantina/],['hospital',/hospital|clinic|ospital|klinika/],['church',/church|\bmass\b|simbahan|\bmisa\b/],['work',/\bwork\b(?! ?(?:shirt|pants|shoes|trousers|boots|clothes))|\boffice|factory|\bjob\b|trabaho|opisina|pabrika/],['home',/\bhome\b|\bhouse\b|kitchen|living room|bedroom|\byard\b|bahay|kusina|\bsala\b|kuwarto|kwarto|hapag|bakuran/]];
const kindsIn=text=>KINDS.filter(([,find])=>find.test(text)).map(([kind])=>kind),kindOfPlace=text=>kindsIn(text)[0];
const worn=words=>[tops,lowers,shoes].some(find=>find.test(words));
/** The clothes a character has for different places: “At home: a yellow T-shirt …”, “a clean polo at the school ceremonies”. Empty when they always wear the same. */
export function outfitsOf(clothing){
  const outfits=[],base=[];
  for(const part of String(clothing??'').split(/[.;]\s+|[.;]$/).filter(p=>p.trim())){
    const lead=/^\s*(?:at|in|on|for|during|when|while|sa|kapag|tuwing)\s+([^:,]{2,40}?)(?::|,|\s+(?:he|she|they)\s+wears?)\s*(.+)$/i.exec(part),when=lead&&kindOfPlace(lead[1].toLowerCase());
    if(when){if(worn(inEnglish(lead[2]).toLowerCase()))outfits.push({when,words:lead[2]});continue;}
    const stay=[];
    for(const piece of part.split(/,\s*(?:and\s+)?/)){
      const tail=/^(.+?)\s+(?:at|for|on|during|sa|tuwing)\s+(.{3,40})$/i.exec(piece),kind=tail&&kindOfPlace(tail[2].toLowerCase());
      if(kind&&worn(inEnglish(tail[1]).toLowerCase()))outfits.push({when:kind,words:tail[1],over:true});else stay.push(piece);
    }
    if(stay.length)base.push(stay.join(', '));
  }
  if(!outfits.length)return [];
  const rest=base.join('. ');
  // One garment for the occasion is worn with the rest. A coat over a dress leaves its skirt to be seen.
  return [...(worn(inEnglish(rest).toLowerCase())?[{words:rest}]:[]),...outfits.map(({over,...o})=>over?{...o,words:o.words+', '+(dresses.test(o.words.toLowerCase())?rest:rest.replace(new RegExp(dresses.source,'gi'),'skirt'))}:o)];
}
/** How well some words of a shot fit an outfit; what they do not mention does not count. */
function fits(said,outfit,fem){
  const a=garments(said,fem),b=garments(inEnglish(outfit.words).toLowerCase(),fem);if(!tops.test(said)||!a.topColor)return 0;
  return a.topColor!==b.topColor?0:2+(a.top===b.top?1:0)+(lowers.test(said)?(a.lower===b.lower?1:-1)+(a.lowerColor&&a.lowerColor===b.lowerColor?1:0):0);
}
/** Which outfit everybody wears in every shot, by its place in `outfitsOf`: what the shot says, else the place, else what they had on. */
export function outfitsIn(scenes,characters,people){
  const out=new Map(),has=characters.map(c=>({id:c.identity?.id,name:c.name,outfits:outfitsOf(c.identity?.fields?.Clothing)})).filter(c=>c.outfits.length);
  for(const c of has){
    let before;
    for(const scene of scenes){
      const shots=(scene.production?.shots??[]).filter(q=>q.stage?.actors?.some(a=>a.id===c.id)),place=kindOfPlace(String(scene.environment??'').toLowerCase()),festive=!/classroom|silid-aralan|canteen|kantina/i.test(scene.environment)&&kindsIn(`${scene.title} ${scene.beat}`.toLowerCase()).includes('ceremony');
      const here=[...(festive&&place!=='home'?['ceremony']:[]),place].map(kind=>c.outfits.findIndex(o=>o.when===kind)).find(i=>i>=0)??(place&&c.outfits.some(o=>!o.when)?c.outfits.findIndex(o=>!o.when):undefined);
      const said=shots.map(q=>{
        const names=q.stage.actors.map(a=>({id:a.id,name:characters.find(x=>x.identity?.id===a.id)?.name??''})),text=q.fields?.['Clothing variations'];if(!text||text.length<4)return undefined;
        const own=inEnglish(wordsOf(text,names,names.length===1?c.id:undefined).get(c.id)??'').toLowerCase(),score=c.outfits.map(o=>fits(own,o,people[c.id]?.fem)),best=Math.max(...score);
        return best>=2&&score.filter(s=>s===best).length===1?score.indexOf(best):undefined;
      });
      // One shot that disagrees with both of its neighbours is a slip of the plan.
      const told=said.map((v,i)=>i>0&&i<said.length-1&&v!==undefined&&said[i-1]!==undefined&&said[i-1]===said[i+1]?said[i-1]:v);
      let now=told.find(v=>v!==undefined)??here??before??c.outfits.findIndex(o=>!o.when);if(now<0)now=0;
      shots.forEach((q,i)=>{now=told[i]??now;out.set(q.id,{...out.get(q.id),[c.id]:now});});if(shots.length)before=now;
    }
  }
  return out;
}
/** Everybody as each shot shows them; a person whose look is that of the whole video is the very same object. */
export function peopleInShots({style,scenes=[],characters=[],people}){
  const worn=outfitsIn(scenes,characters,people),made=new Map(),wearing=(id,n)=>{
    const key=id+n;if(!made.has(key)){const outfit=outfitsOf(characters.find(c=>c.identity?.id===id).identity.fields.Clothing)[n];made.set(key,peopleOf(style,characters.map(c=>c.identity?.id===id?{...c,identity:{...c.identity,fields:{...c.identity.fields,Clothing:outfit.words}}}:c))[id]);}
    return made.get(key);
  };
  return new Map(scenes.flatMap(s=>s.production?.shots??[]).filter(q=>q.stage).map(q=>{
    const cast=[...new Set((q.stage.actors??[]).map(a=>a.id))].filter(id=>people[id]).map(id=>({id,name:characters.find(c=>c.identity?.id===id)?.name??'',baby:people[id].baby})),moods=moodsOf(q,cast),own={};
    for(const {id} of cast){const n=worn.get(q.id)?.[id],look=n===undefined?people[id]:wearing(id,n);own[id]=moods[id]?{...look,mood:moods[id]}:look;}
    return [q.id,own];
  }));
}
