/** What a character's description says about the stock figure drawn until they have a design of their own: hair, hair colour and trousers. */
const hairColors=[[/\bdark brown\b/,'#3b271d'],[/\b(gr[ae]y|silver)/,'#8a8790'],[/\bwhite\b/,'#d8d5da'],[/\bblond/,'#d9b45f'],[/\b(red|auburn|ginger|copper)/,'#8a4a24'],[/\bbrown\b/,'#5a3b2a'],[/\bblack\b/,'#1d1a22']];
const styles=[[/\bbuns?\b|\bchignon/,'bun'],[/ponytail|pigtail|\bbraid/,'ponytail'],[/\blong\b|shoulder|waist/,'long'],[/\bshort\b|\bbald|cropped|crew cut|buzz/,'short']];
const cloth=[[/dark blue|navy/,'#263a59'],[/charcoal|dark gr[ae]y/,'#3a3d45'],[/black/,'#24222b'],[/gr[ae]y/,'#6f7178'],[/khaki|beige|tan\b|cream/,'#a98f68'],[/brown/,'#6b4b35'],[/blue|denim|jeans/,'#334f78'],[/green|olive/,'#3f6650'],[/red|maroon/,'#7a4b52'],[/purple|violet/,'#5b5470'],[/white/,'#d9d6cf']];
// The first one mentioned wins: "short gray and black hair" is grey.
const first=(text,table)=>table.map(([match,value])=>({at:text.search(match),value})).filter(f=>f.at>=0).sort((a,b)=>a.at-b.at)[0]?.value;
export function describedLook(character){
  const f=character?.identity?.fields??{},hairText=String(f.Hair??'').toLowerCase(),clothes=String(f.Clothing??'').toLowerCase();
  const style=/\b(cap|hat)\b/.test(clothes)?'cap':first(hairText,styles),hair=first(hairText,hairColors),legs=/([^,.;]*)\b(trousers|pants|jeans|shorts|skirt|slacks|leggings)\b/.exec(clothes),trousers=legs&&first(legs[0],cloth);
  return {...(style?{style}:{}),...(hair?{hair}:{}),...(trousers?{trousers}:{})};
}
export const castHints=characters=>Object.fromEntries((characters??[]).filter(c=>c.identity?.id).map(c=>[c.identity.id,describedLook(c)]).filter(([,look])=>Object.keys(look).length));
