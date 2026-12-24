/** How a chat looks in each messaging app: colours, header and bubbles only, never a logo. */
export const chatLooks={
  text:{label:'Text message',head:'#f6f6f8',name:'#1c1c1e',back:'#ffffff',mine:['#1f6fe5','#ffffff'],theirs:['#e5e5ea','#1c1c1e'],round:4,centre:true},
  messenger:{label:'Messenger',head:'#ffffff',name:'#1c1c1e',accent:'#7a3cf0',back:'#ffffff',mine:['#7a3cf0','#ffffff'],theirs:['#ececf0','#1c1c1e'],round:5.5,faces:true},
  whatsapp:{label:'WhatsApp',head:'#0b5d52',name:'#ffffff',accent:'#ffffff',back:'#efe7dd',mine:['#d9fdd3','#1c1c1e'],theirs:['#ffffff','#1c1c1e'],round:2.2,inside:true},
  viber:{label:'Viber',head:'#5f4bc0',name:'#ffffff',accent:'#ffffff',back:'#f1eefa',mine:['#d8d0fa','#1c1c1e'],theirs:['#ffffff','#1c1c1e'],round:3,inside:true},
  telegram:{label:'Telegram',head:'#2f6a96',name:'#ffffff',accent:'#ffffff',back:'#cfdfcf',mine:['#e4fbd2','#1c1c1e'],theirs:['#ffffff','#1c1c1e'],round:4,inside:true},
  instagram:{label:'Instagram',head:'#ffffff',name:'#1c1c1e',accent:'#1c1c1e',back:'#ffffff',mine:['#a3259c','#ffffff'],theirs:['#efefef','#1c1c1e'],round:5.5,ring:'#d6336c',faces:true}
};
export const chatApps=Object.keys(chatLooks);
const quiet='#4a4f58';
// Close to the real width of each letter, so a bubble is exactly as large as its words.
const wide=(t,size)=>[...t].reduce((sum,c)=>sum+(/[iljtfrI.,'’!|:; ]/.test(c)?.31:/[mwMW@%]/.test(c)?.88:/[A-Z0-9]/.test(c)?.68:/[ -ɏ]/.test(c)?.56:1.05),0)*size;
function broken(t,size,max){
  const lines=[];let line='';
  for(let word of t.split(/\s+/)){
    // A link or a script without spaces is cut where the bubble ends.
    while(wide(word,size)>max){let n=1;while(wide(word.slice(0,n+1),size)<=max)n++;if(line){lines.push(line);line='';}lines.push(word.slice(0,n));word=word.slice(n);}
    if(line&&wide(line+' '+word,size)>max){lines.push(line);line=word;}else line=line?line+' '+word:word;
  }
  return line?[...lines,line]:lines;
}
/** `tools` are the text helpers of the inserts, so words are measured the same way everywhere. */
export function chatItems(o,w,h,{text1,widthOf}){
  const look=chatLooks[o.app],sw=w-6,name=o.title??o.author??'',items=[],rect=(x,y,w2,h2,fill,radius=0)=>({kind:'rect',x,y,w:w2,h:h2,radius,fill}),dot=(x,y,r,fill)=>({kind:'ellipse',x,y,rx:r,ry:r,fill});
  const face=(x,y,r)=>[...(look.ring?[dot(x,y,r+.9,look.ring)]:[]),dot(x,y,r,'#c8ccd6'),dot(x,y-r*.22,r*.34,'#ffffff'),dot(x,y+r*.52,r*.5,'#ffffff')];
  const head=look.centre?27:21;
  items.push(rect(0,0,w,h,'#111114',8),rect(3,3,sw,h-6,look.back,6),rect(3,3,sw,head-3,look.head,6),rect(3,head-6,sw,6,look.head));
  if(look.centre){const one=widthOf(name,4.8,true)<=w-14;items.push(...face(w/2,13,3.8),text1(w/2,one?23:21,name,one?4.8:4.5,look.name,{bold:true,align:'center',max:w-14,lines:one?1:2}));}
  else{const one=widthOf(name,4.8,true)<=w-31;items.push({kind:'line',x:8.6,y:11.4,x2:6.4,y2:13.6,color:look.accent,lineWidth:.9},{kind:'line',x:6.4,y:13.6,x2:8.6,y2:15.8,color:look.accent,lineWidth:.9},...face(14.5,13.6,3.4),
    text1(20,one?15.2:12.6,name,one?4.8:4.5,look.name,{bold:true,max:w-31,lines:one?1:2}),dot(w-7.4,13.6,1.7,look.accent));}
  items.push(rect(3,head,sw,.4,'#d5d7dc'),rect(w/2-8,5,16,2.4,'#111114',1.2));
  let y=head+4;
  for(const m of o.messages??[]){
    const mine=m.from==='me',[fill,ink]=mine?look.mine:look.theirs,edge=!mine&&look.faces?11:5,noted=m.note&&look.inside?wide(m.note,4.5):0;
    const lines=broken(m.text,4.6,w-edge-13),bw=Math.max(noted,...lines.map(l=>wide(l,4.6)))+6.5,inside=look.inside&&m.note,bh=4+lines.length*5.6+(inside?4.8:0),x=mine?w-5-bw:edge;
    items.push(rect(x,y,bw,bh,fill,look.round),...lines.map((l,i)=>text1(x+3,y+6.4+i*5.6,l,4.6,ink,{max:w})));
    if(!mine&&look.faces)items.push(...face(7.4,y+bh-2.6,2.2));
    if(inside)items.push({...text1(x+bw-2.6,y+bh-2.2,m.note,4.5,quiet,{align:'right',max:w}),quiet:true});
    y+=bh+3;
    if(m.note&&!inside){items.push({...text1(mine?w-6:edge+1,y+1.8,m.note,4.5,quiet,{align:mine?'right':'left',max:w}),quiet:true});y+=5.5;}
  }
  // The box to write in, when the messages leave room for it.
  if(y<h-16)items.push(rect(3,h-15,sw,6,look.centre||look.faces?look.back:'#f4f5f7'),rect(3,h-11,sw,8,look.centre||look.faces?look.back:'#f4f5f7',6),rect(7,h-13.5,w-23,7,look.inside?'#ffffff':'#ececf0',3.5),dot(w-9.5,h-10,3.3,look.centre?'#1f6fe5':look.inside?look.head:look.accent));
  return items;
}
