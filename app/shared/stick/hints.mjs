import {isBook} from './treatment.mjs';
import {characterGender,aboutSelf} from '../gender.mjs';
import {inEnglish} from '../filipino.mjs';
import {kindOf,people as drawn} from './bookrig/people.mjs';
import {dark} from './paint.mjs';
/** What a character's description says about the stock figure drawn until they have a design of their own: hair, hair colour and trousers. */
const hairColors=[[/\bdark brown\b/,'#3b271d'],[/\b(gr[ae]y|silver)/,'#8a8790'],[/\bwhite\b/,'#d8d5da'],[/\bblond/,'#d9b45f'],[/\b(red|auburn|ginger|copper)/,'#8a4a24'],[/\bbrown\b/,'#5a3b2a'],[/\bblack\b/,'#1d1a22']];
const styles=[[/\bbuns?\b|\bchignon/,'bun'],[/ponytail|pigtail|\bbraid/,'ponytail'],[/\blong\b|shoulder|waist/,'long'],[/\bshort\b|\bbald|cropped|crew cut|buzz/,'short']];
const cloth=[[/dark blue|navy/,'#263a59'],[/charcoal|dark gr[ae]y/,'#3a3d45'],[/black/,'#24222b'],[/gr[ae]y/,'#6f7178'],[/khaki|beige|tan\b|cream/,'#a98f68'],[/brown/,'#6b4b35'],[/blue|denim|jeans/,'#334f78'],[/green|olive/,'#3f6650'],[/red|maroon/,'#7a4b52'],[/purple|violet/,'#5b5470'],[/white/,'#d9d6cf']];
// The first one mentioned wins: "short gray and black hair" is grey.
const first=(text,table)=>table.map(([match,value])=>({at:text.search(match),value})).filter(f=>f.at>=0).sort((a,b)=>a.at-b.at)[0]?.value;
export function describedLook(character){
  const f=character?.identity?.fields??{},hairText=inEnglish(f.Hair).toLowerCase(),clothes=inEnglish(f.Clothing).toLowerCase();
  const style=/\b(cap|hat)\b/.test(clothes)?'cap':first(hairText,styles),hair=first(hairText,hairColors),legs=/([^,.;]*)\b(trousers|pants|jeans|shorts|skirt|slacks|leggings)\b/.exec(clothes),trousers=legs&&first(legs[0],cloth);
  return {...(style?{style}:{}),...(hair?{hair}:{}),...(trousers?{trousers}:{})};
}
export const castHints=characters=>Object.fromEntries((characters??[]).filter(c=>c.identity?.id).map(c=>[c.identity.id,describedLook(c)]).filter(([,look])=>Object.keys(look).length));

/** Everything a storybook person is drawn from. Read from the story's own words; what it does not say comes from the place in the cast, so people still differ. */
const dyes=[[/\bteal|turquoise/,'#12998f'],[/navy|dark blue/,'#2b4170'],[/charcoal|dark gr[ae]y/,'#474b55'],[/orange/,'#f07b24'],[/purple|violet/,'#8347a8'],[/lavender|lilac/,'#a98bd0'],[/pink|rose/,'#e2718f'],[/maroon|burgundy|wine/,'#8b2f3f'],[/\bred\b|crimson/,'#cf3f3a'],[/yellow|mustard|gold/,'#e8b33a'],[/olive|khaki/,'#8a8a4a'],[/mint/,'#86c9a8'],[/green/,'#4b9460'],[/light blue|sky blue/,'#7db6dd'],[/blue|denim/,'#3f74b8'],[/black/,'#33303a'],[/gr[ae]y|silver/,'#8b8e98'],[/cream|beige|tan\b|ivory/,'#dcc79c'],[/brown/,'#80552f'],[/white/,'#f2efe8']];
const skins=[[/\b(dark|deep|ebony)/,'#8a5a3c'],[/light brown|\btan|olive|morena|moreno|kayumanggi|caramel/,'#cf9768'],[/medium[- ]brown/,'#a56a45'],[/\bbrown/,'#b47a4e'],[/beige|(warm|medium|golden)(?![- ]brown)/,'#e6b88f'],[/fair|pale|light|porcelain/,'#f3cfae']];
const clause=(text,words)=>text.split(/[,.;]| and | with /).find(part=>words.test(part))??'';
// How the cloth of the top looks; the names are the patterns the figures can wear.
const patterns=[[/flower|floral/,'flower'],[/strip/,'stripe'],[/dots?\b|polka/,'dots'],[/plaid|tartan/,'plaid'],[/check|gingham/,'check']];
const detailed=/mess|uneven|tousl|spik|wild|comb|part|crew|buzz|cropp|curl|wav|frizz|quiff|pompadour|bowl|bang|fringe|braid|pixie|band|ribbon|bob\b/;
// What a cut may become when somebody of the same kind already has it. Only cuts that keep to what the words say.
const others={messy:['messy','side','crew','undercut','bowl'],long:['long','headband','fringe'],bob:['bob','pixie']};
// "Dressed in", "dress shirt", "on top of" and "investor" name no dress, top or vest.
export const dresses=/\b(?:sun|night|house)?dress(?:es)?\b(?![- ]shirt)|gown/,tops=new RegExp(dresses.source+/|blouse|shirt|(?<!\bon )\btop\b(?![- ]?knot| of)|jacket|coats?\b|sweater|cardigan|hoodie|\bpolo|uniform|\bvests?\b|barong|tunic|\bsando\b/.source),lowers=/trousers|pants|jeans|slacks|leggings|shorts|skirt/;
// "No jacket" and "instead of a jacket" name what is not worn.
const kept=text=>text.replace(/\b(?:no|not|without|instead of|rather than)\b(?:(?! (?:but|and|with|in) )[^,.;])*/g,'');
export const shoes=/shoes?|sandals?|slippers?|boots?|sneakers?/;
/** The clothes some words describe, already in English. A colour the words do not give is left out. */
export function garments(words,fem){
  const clothes=kept(words);
  // "Damit" is a dress when a woman wears it, and otherwise just clothes.
  const gown=fem&&!tops.test(clothes)&&/\bdamit\b/.test(clothes),topText=clause(clothes,gown?/\bdamit\b/:tops),lowText=clause(clothes,lowers),full=gown||dresses.test(topText),pattern=/sleeve/.test(topText)?undefined:first(topText,patterns);
  return {top:/coat|jacket|cardigan|hoodie/.test(topText)?'coat':full?'dress':/blouse|polo|uniform|barong/.test(topText)||(fem&&/shirt\b/.test(topText)&&!/t-?shirt/.test(topText))?'blouse':'tee',topColor:first(topText,dyes)??null,
    long:/long[- ]sleeve|sweater|jacket|coat|cardigan|hoodie|barong/.test(clothes),lower:full?'dress':/skirt/.test(lowText)?'skirt':/shorts/.test(lowText)?'shorts':'trousers',lowerColor:first(lowText,dyes),...(pattern?{pattern}:{})};
}
/** What a design says its person wears; empty when it says nothing about a top. */
export function wornIn(description,fem){
  const words=kept(inEnglish(description).toLowerCase());if(!tops.test(words))return {};
  const {top,long,lower,lowerColor,pattern}=garments(words,fem);
  return {top,long,pattern,...(lowers.test(words)||lower==='dress'?{lower}:{}),...(lowerColor?{lowerColor}:{})};
}
export function storyLook(character,place=0){
  const f=character?.identity?.fields??{},read=k=>inEnglish(f[k]).toLowerCase(),told=inEnglish(character?.description).toLowerCase(),hairText=read('Hair'),clothes=read('Clothing'),faceText=read('Facial characteristics'),bodyText=read('Physical appearance'),all=[told,faceText,bodyText,hairText,clothes].join('. ').toLowerCase();
  const gender=characterGender(character),fem=gender==='female',seen=describedLook(character),{style}=seen;
  const ageText=read('Age')+' '+told+' '+inEnglish(character?.name).toLowerCase(),years=Number(/\b(\d{1,2})\s*(?:s\b|years?|$|\D)/.exec(read('Age'))?.[1]);
  const decade=/(late|early|mid)?[- ]*\b([1-9])0s/.exec(read('Age')),age=decade?Number(decade[2])*10+({late:7,mid:5}[decade[1]]??2):Number.isFinite(years)?years:/elderly|\bold (wo)?man|grand(mother|father|ma|pa)|\blol[ao]\b/.test(ageText)?68:/\bteen|\bbinatilyo|\bdalagita|\btinedyer/.test(ageText)?16:/\b(child|kid|boy|girl|toddler)\b/.test(ageText)?9:30;
  const curly=/curl|afro|frizz|wav|kulot/.test(hairText),bald=/\bbald|shaved head|no hair/.test(hairText);
  const plain=fem?['long','bob','bun','ponytail'][place%4]:'messy';
  const short=/comb[^,.;]*side|side[- ]part/.test(hairText)?'side':/crew|buzz|cropp/.test(hairText)?'crew':'messy';
  // A few looks a woman's words can ask for, before the plain ones.
  const own=fem?/braid/.test(hairText)?'braids':/pixie/.test(hairText)?'pixie':/headband|hairband|ribbon/.test(hairText)?'headband':/bangs|fringe/.test(hairText)&&style==='long'?'fringe':/wav/.test(hairText)&&style==='long'?'wavy':/flower/.test(hairText)?'flower':null:/quiff|pompadour/.test(hairText)?'quiff':/bowl cut/.test(hairText)?'bowl':/mohawk/.test(hairText)?'mohawk':/\bbun\b|top ?knot/.test(hairText)?'manbun':/shoulder/.test(hairText)?'shoulder':null;
  const hat=/headscarf|head scarf|hijab|\bveil\b/.test(hairText+' '+clothes)&&fem?'headscarf':/straw hat/.test(clothes)?'strawhat':/beanie/.test(clothes)?'beanie':null;
  const cut=hat??(bald?'bald':style==='cap'?'cap':own??(['bun','ponytail','long'].includes(style)?style:curly||(style==='short'&&fem&&age>=50)?'curly':style==='short'?fem?'bob':short:plain));
  const {pattern,...worn}=garments(clothes,fem),shoeText=clause(clothes,shoes);
  // "No beard or moustache" names both and means neither.
  const present=all.replace(/\b(no|without)\b(?:(?! but )[^,.;])*/g,''),has=word=>word.test(present)&&!/no facial hair|clean-shaven/.test(all);
  return {fem,old:age>=55,child:age<=12,...(age>12&&age<20?{teen:true}:{}),cut,hair:seen.hair??['#231e2a','#4a2f22','#2b2233','#6b3f24'][place%4],skin:first(clause(faceText+','+bodyText,/skin|complexion/),skins)??'#e3b48c',
    build:/stocky|heavy|plump|chubby|\bfat\b|large|round body/.test(bodyText)?1.17:/broad|muscular|strong/.test(bodyText)?1.1:/slim|thin|slender|petite|lean/.test(bodyText)?.96:1.02,
    ...worn,lowerColor:worn.lowerColor??['#2b4170','#474b55','#5a4636','#3f5a4a'][place%4],
    shoe:first(shoeText,dyes)??(fem?'#3a3038':'#6f4a30'),mole:/\bmole\b/.test(present),glasses:/glasses|spectacles/.test(present),beard:has(/\bbeard/),moustache:has(/moustache|mustache|bigote/),
    ...(pattern?{pattern}:{}),...(/(?:stripe|line|wrinkle|crow)[^,.;]*eye/.test(faceText)?{lines:true}:{})};
}
/** How Cinematic Cartoon draws the same people. A grandfather nobody described further gets a beard, a cream polo and slippers; what the story says about him wins. */
function cinematicPeople(characters){
  const people=storyPeople(characters);
  for(const c of characters??[]){
    const look=people[c.identity?.id];if(!look?.old||look.fem)continue;
    const f=c.identity.fields??{},words=[c.name,c.description,...Object.values(f)].filter(v=>typeof v==='string').join('. '),all=(words+'. '+inEnglish(words)).toLowerCase(),told=kept(all),clothes=inEnglish(f.Clothing).toLowerCase(),grandfather=/\bgrand(?:father|pa|dad)|\blolo\b/.test(all);
    look.slippers=/slippers?|sandals?|flip[- ]?flops?/.test(told)||grandfather&&!shoes.test(told);
    if(grandfather&&!/beard|shaven?\b|moustache|mustache|facial hair|balbas|bigote/.test(all))look.beard=look.moustache=true;
    if(grandfather&&!tops.test(clothes))Object.assign(look,{top:'blouse',topColor:'#e8d6ac',long:false,...(lowers.test(clothes)?{}:{lower:'trousers',lowerColor:'#5a3a2c'})});
    if(grandfather&&!describedLook(c).hair)look.hair='#b9b4b6';
  }
  return people;
}
// What a part of a sentence calls its person, after a few words at most: "Ana's little cousin", "she owns the sari-sari store". Somebody who only visits one is not.
const calls=words=>new RegExp('^(?:[^ ]+ (?:is|ay) )?(?:(?:si|ang|isang|an?|the|his|her|their|my|\\S+[\u2019\']s) (?:(?!whose |with |of |to |visit|has |her |his )[\\p{L}-]+ ){0,2}?)?(?:(?:young|younger|little|older|old|batang) )?(?:'+words+')(?![\\u2019\'][\\p{L}])','iu');
const cousin=calls('cousin\\b|pinsan\\b'),shop='(?:sari[- ]sari )?(?:store|shop|tindahan)\\b',keeper=calls('tindera\\b|(?:sari[- ]sari )?(?:store|shop)[- ]?(?:owner|keeper)|(?:owner|may-ari) (?:of|ng) (?:(?:the|a|an|isang) )?(?:\\p{L}+ ){0,2}?'+shop+'|(?:(?:she|who) )?(?:owns|runs) (?:the|a|her) (?:\\p{L}+ ){0,2}?'+shop);
const dyeOf=text=>first(text,dyes),infant=calls('(?:newborn|infant|baby|sanggol)\\b'),small=calls('(?:toddler|paslit)\\b'),jumper=/overalls?|dungarees?|jumpsuit|romper/,wrap=/blanket|swaddl|wrapp|kumot|lampin/;
/** Whether somebody is a baby (not one year old) or a toddler (up to three), by their age or by what the story calls them. */
function littleOne(age,said){
  const months=/\b(\d+)[- ]*(?:months?|weeks?|days?|buwan|linggo|araw)\b/.exec(age),years=/\b(\d+)\b/.exec(age);
  if(months)return !/month|buwan/.test(months[0])||+months[1]<12?'baby':+months[1]<48?'toddler':null;
  if(years)return +years[1]<1?'baby':+years[1]<4?'toddler':null;
  return /newborn|infant|\bbaby\b|sanggol/.test(age)||said.some(v=>infant.test(v))?'baby':/toddler|paslit/.test(age)||said.some(v=>small.test(v))?'toddler':null;
}
/** Storybook Cartoon 3D draws them the same way, in slippers unless the story gives them shoes. Teenagers, grandparents, little girls, cousins and the owner of a store have a drawing of their own: its hair and clothes are used where the story does not say, its colours for the first of each. */
function storybookPeople(characters,cinema=false){
  const people=cinematicPeople(characters),met=new Set();
  for(const c of characters??[]){
    const look=people[c.identity?.id];if(!look)continue;if(cinema)look.cinema=true;
    const words=[c.description,...Object.values(c.identity.fields??{})].filter(v=>typeof v==='string').join('. '),told=kept((words+'. '+inEnglish(words)).toLowerCase());
    look.slippers=/slippers?|sandals?|flip[- ]?flops?|barefoot/.test(told)||!cinema&&look.top!=='coat'&&!/\b(shoes?|boots?|sneakers?|heels?)\b/.test(told);
    const f=c.identity.fields??{};
    // An uncle or an aunt, unless the story makes them younger than that. Words about somebody else's do not count.
    if(!look.old&&!look.child&&!look.teen&&/\b(?:tit[oa]|tiy[oa]|tiyuhin|tiyahin|uncle|aunt(?:ie|y)?)\b/i.test([c.name,c.description].filter(v=>typeof v==='string').map(aboutSelf).join(' '))&&!/\b(?:2\d|3[0-4])s?\b|twent/i.test(f.Age??''))look.mid=true;
    const said=[c.name,c.description].filter(v=>typeof v==='string').flatMap(v=>aboutSelf(v).split(/[,.;]| and | at /)).map(v=>v.trim());
    if(look.child&&said.some(v=>cousin.test(v)))look.cousin=true;
    const little=cinema&&littleOne((f.Age??'').toLowerCase(),aboutSelf(c.description??'').split(/[,.;]| and | at /).map(v=>v.trim()));
    if(little)Object.assign(look,{child:true,old:false,teen:false,mid:false,shop:false,[little]:true});
    if(look.fem&&!look.old&&!look.child&&!look.teen&&said.some(v=>keeper.test(v)))look.shop=true;
    const kind=kindOf(look),own=drawn[kind]?.look;if(!own)continue;
    const hair=inEnglish(f.Hair).toLowerCase(),clothes=kept(inEnglish(f.Clothing).toLowerCase()),{style,hair:dyed}=describedLook(c),first=!met.has(kind);met.add(kind);
    const plain=!detailed.test(hair)&&!style||/ponytail|pigtail/.test(hair)&&own.cut==='ponytail'||style==='bun'&&own.cut==='bun'||style==='short'&&['teenboy','cousinboy','cineman','cineboy','cineteenboy','cinebaby','cinetoddler'].includes(kind)&&!detailed.test(hair)||(kind==='cousinboy'||kind==='cineteenboy')&&/mess|tousl|spik/.test(hair)||kind==='cousingirl'&&/braid/.test(hair)||kind==='tita'&&/shoulder/.test(hair)||kind==='cineteengirl'&&/shoulder|\bbob\b/.test(hair);
    // Hair that is getting thin is the grandfather's and the uncle's own; a bald man stays bald.
    if(look.cut!=='headscarf'&&!/hat$|beanie|cap/.test(look.cut)&&(plain&&look.cut!=='bald'||(kind==='lolo'||kind==='tito'||kind==='cinelolo')&&(/balding|thinning|receding/.test(hair)||style==='short'&&look.cut!=='bald'&&!detailed.test(hair))))Object.assign(look,{cut:own.cut,book:own.book});
    if((look.old||cinema)&&!dyed)look.hair=own.hair;
    if(look.baby){
      // There is no knitted cap for so small a head; the cap of the others has a peak.
      if(/hat$|beanie|cap/.test(look.cut))Object.assign(look,{cut:own.cut,book:own.book});
      const blanket=dyeOf(clause(clothes,wrap));Object.assign(look,{top:own.top,lower:own.lower,long:false,topColor:blanket??own.topColor,lowerColor:blanket?dark(blanket,.25):own.lowerColor});continue;}
    if(look.toddler){
      // Dungarees are what the drawing brings; other clothes of the story take their place.
      const worn=jumper.test(clothes);look.barefoot=!shoes.test(told);look.overalls=worn||!tops.test(clothes)&&!lowers.test(clothes);
      if(worn)Object.assign(look,{lower:'shorts',lowerColor:dyeOf(clause(clothes,jumper))??own.lowerColor,...(tops.test(clothes)?{}:{topColor:own.topColor})});
      if(look.overalls&&!tops.test(clothes)){Object.assign(look,{top:own.top,long:false,...(worn?{}:{lower:own.lower,lowerColor:own.lowerColor,topColor:own.topColor})});continue;}
    }
    if((kind==='lolo'||kind==='cinelolo')&&!/beard|shaven?\b|moustache|mustache|facial hair|balbas|bigote/.test(told))Object.assign(look,{beard:false,moustache:true});
    if(!tops.test(clothes)){
      const legs=lowers.test(clothes);
      Object.assign(look,{top:legs&&own.top==='dress'?'tee':own.top,long:false,...(first?{topColor:own.topColor}:{}),...(legs?{}:{lower:own.lower,...(first?{lowerColor:own.lowerColor}:{})})});
    }
  }
  return people;
}
/** The people of a video as its style draws them. */
export const peopleOf=(style,characters)=>style==='Cinematic Cartoon'?cinematicPeople(characters):isBook(style)?storybookPeople(characters,style==='Cinematic Cartoon 3D'):storyPeople(characters);
export function storyPeople(characters){
  const people=(characters??[]).flatMap((c,i)=>c.identity?.id?[{id:c.identity.id,look:storyLook(c,i),open:!detailed.test(inEnglish(c.identity.fields?.Hair).toLowerCase())}]:[]);
  // Two people of the same kind whose hair is described no further would have the same head, so the next one gets another cut.
  const open=p=>p.open&&others[p.look.cut],key=(look,cut=look.cut)=>[look.child,look.fem,cut].join(),taken=new Set(people.filter(p=>!open(p)).map(p=>key(p.look)));
  for(const {look} of people.filter(open)){look.cut=others[look.cut].find(cut=>!taken.has(key(look,cut)))??look.cut;taken.add(key(look));}
  return Object.fromEntries(people.map(p=>[p.id,p.look]));
}
