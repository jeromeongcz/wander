/** Which mouth a face makes while it says a word. Filipino is written as it sounds, so the letters are enough; English comes close. */
const shapes=[[/a/,'A',2],[/[eiy]/,'E',2],[/[ouw]/,'O',2],[/[mbp]/,'M',1],[/[fv]/,'F',1],[/[szcjx]/,'S',1],[/[ltdnr]/,'L',1]],spelled=new Map();
/** The shapes of a word in turn, with how long each lasts against the others. Letters said at the back of the mouth (k, g, h, ng) leave it as it is. */
export function shapesOf(word){
  if(!spelled.has(word)){
    if(spelled.size>2000)spelled.clear();
    const out=[];for(const letter of word.normalize('NFD').toLowerCase().replace(/ng/g,'')){const s=shapes.find(([m])=>m.test(letter));if(s&&out.at(-1)?.[0]!==s[1])out.push([s[1],s[2]]);}
    spelled.set(word,out);
  }
  return spelled.get(word);
}
/** The mouth at a moment of a line: from shape `a` to `b`, `p` of the way. `words` have their times in the shot. */
export function mouthAt(words,t){
  const i=words.findIndex(w=>t<w.end);if(i<0||t<words[i].start)return {a:'rest',b:'rest',p:0};
  const {text,start,end}=words[i],list=shapesOf(text);if(!list.length)return {a:'L',b:'L',p:0};
  const total=list.reduce((n,[,w])=>n+w,0);let at=(t-start)/(end-start)*total,k=0;
  while(k<list.length-1&&at>=list[k][1])at-=list[k++][1];
  const next=list[k+1]?.[0]??(words[i+1]&&words[i+1].start-end<.08?shapesOf(words[i+1].text)[0]?.[0]:undefined)??'rest';
  return {a:list[k][0],b:next,p:Math.min(1,Math.max(0,(at/list[k][1]-.55)/.45))};
}
