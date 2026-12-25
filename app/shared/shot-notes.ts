// A line that names a part of the notes: # Markdown, **bold**, or all in capitals. A smaller number is a larger part.
function headingLevel(line:string){
  const text=line.trim(),hashes=/^(#{1,6})\s+\S/.exec(text);
  if(hashes)return hashes[1]!.length;
  if(/^\*\*[^*]+\*\*:?$/.test(text))return 7;
  return text.length<=80&&/\p{Lu}{3}/u.test(text)&&!/\p{Ll}/u.test(text)?8:0;
}
/** Finds the storyboard and shot planning parts of the story notes, by their headings. `rest` is the notes without them. */
export function splitShotNotes(notes:string){
  const headings:string[]=[],rest:string[]=[];let inside=0;
  for(const line of notes.split('\n')){
    const level=headingLevel(line);
    if(level&&/\b(storyboard|shot[ -]?(planning|plan|list|breakdown))\b/i.test(line)){if(!inside||level<=inside){headings.push(line.replace(/[#*]/g,'').trim().replace(/:$/,''));inside=level;}}
    else if(level&&level<=inside)inside=0;
    if(!inside)rest.push(line);
  }
  const text=rest.join('\n').trim();
  // Notes that are only a storyboard are the story itself.
  return text&&headings.length?{headings,rest:text}:{headings:[],rest:notes};
}
