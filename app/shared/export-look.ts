// Caption styling and title cards for the export. Shared by the export options (server), the export form (client) and the
// composition script that is rendered, so the layout that is saved is the layout that is drawn.

export type CaptionSize='small'|'medium'|'large';
/** 'bottom' and 'top' are the two ends; a number from 0 (bottom) to 1 (top) puts it anywhere between. */
export type CaptionPosition='bottom'|'top'|number;
export type CaptionStyle={size:CaptionSize;position:CaptionPosition};
export type TitleCard={text:string;seconds:number};

export const captionSizes:Record<CaptionSize,number>={small:.028,medium:.035,large:.045};
export const defaultCaptionStyle:CaptionStyle={size:'medium',position:'bottom'};
export const TITLE_MAX_CHARS=120;
export const TITLE_SECONDS={min:1,max:6,default:2.5};
export const emptyTitle:TitleCard={text:'',seconds:TITLE_SECONDS.default};

/** Font size and baseline of an embedded caption. The default (medium, bottom) is the layout the export has always used. */
export function captionLayout(style:CaptionStyle,w:number,h:number){
  return {font:Math.round(h*captionSizes[style.size]),y:h*(90-80*(style.position==='top'?1:typeof style.position==='number'?style.position:0))/100,maxWidth:w*.92};
}

/** A title card is shown only when it has text; an empty card adds no time to the video. */
export function titleSeconds(card:TitleCard){return card.text.trim()?card.seconds:0;}

/** Opacity of a title card at q seconds into a card of the given length: fades in and out over 0.4 s. */
export function titleAlpha(seconds:number,q:number){const fade=.4;return Math.max(0,Math.min(1,q/fade,(seconds-q)/fade));}

/** How black the picture is q seconds into a teaser: it goes to black at its end, so the story clearly starts afterwards. */
export function teaserFade(seconds:number,q:number){return Math.max(0,Math.min(1,1-(seconds-q)/.35));}

/** Draws a title card on an opaque background. */
export function drawTitleCard(ctx:CanvasRenderingContext2D,w:number,h:number,text:string,alpha:number){
  ctx.fillStyle='#101019';ctx.fillRect(0,0,w,h);
  if(!text||alpha<=0)return;
  const font=Math.round(h*.06);
  ctx.globalAlpha=alpha;ctx.fillStyle='#f8f8f5';ctx.font='600 '+font+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(text,w/2,h/2,w*.86);ctx.globalAlpha=1;
}
