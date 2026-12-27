/** The six people of Cinematic Cartoon 3D, after the owner's sheets: a man, a woman, a boy, a girl, a grandmother and a grandfather.
 * They are drawings for the rig of Storybook Cartoon 3D and hold what people.mjs holds: `body`, `head` and `hair`. No story in another style gets them.
 * Heads are written around the middle of the face, y up from the chin as minus; from the side x runs forward from the neck. All six share the ears, eyes and profile of the sheets. */
import {map} from './shapes.mjs';

const Z=5,front=d=>map(d,(x,y)=>[Math.round(1000+x*Z),Math.round(1000+y*Z)]),side=d=>map(d,(x,y)=>[Math.round(3000+x*Z),Math.round(1000+y*Z)]),y=v=>1000+v*Z;
const SHOE='#83502f',HAIR='#392e3a',GREY='#aba5a8';

/** A round head with small dark eyes. `eye`, `ear`, `mouth`, `brow` and `nose` are heights over the chin, `apart` is how far the eyes are from the middle. */
const head=({eye,apart,ear,mouth,brow,nose,wide=66,browed=.1,...more})=>({k:.38,neck:100,chin:1000,x:1000,sx:3000,dot:true,ys:[[y(-170),y(-170)],[y(eye),y(eye)],[y(mouth),y(mouth)],[1000,1000]],
  face:front(`M${-wide} -62 C${-wide} -20 -40 0 0 0 C40 0 ${wide} -20 ${wide} -62 L${wide} -104 C${wide-4} -130 32 -138 0 -138 C-32 -138 ${4-wide} -130 ${-wide} -104 Z`),
  ear:front(`M${3-wide} ${ear-12} C${-wide-6} ${ear-24} ${-wide-28} ${ear-24} ${-wide-28} ${ear-1} C${-wide-27} ${ear+20} ${-wide-12} ${ear+25} ${6-wide} ${ear+17} Z`),
  fold:front(`M${-wide-20} ${ear} C${-wide-18} ${ear-11} ${-wide-8} ${ear-12} ${-wide-6} ${ear-2} C${-wide-11} ${ear-6} ${-wide-16} ${ear-5} ${-wide-20} ${ear} Z`),
  eyes:[[1000-apart*Z,37,55,0,37,55]],eye:y(eye),brow:front(`M${-apart-15} ${brow+5} C${-apart-6} ${brow-6} ${-apart+8} ${brow-6} ${-apart+15} ${brow} C${-apart+6} ${brow+1} ${-apart-6} ${brow+2} ${-apart-15} ${brow+5} Z`),browed,
  nose:[y(nose??-50),.4],nosed:nose!==undefined,mouth:front(`M-13 ${mouth} C-6 ${mouth+6} 6 ${mouth+6} 13 ${mouth}`),crease:front(`M-3 -14 C-1 -13 1 -13 3 -14`),
  side:{face:side('M60 -138 C69 -120 74 -100 74 -80 C74 -70 85 -68 86 -58 C86 -49 79 -47 78 -41 C75 -18 50 0 22 0 C4 0 -8 -8 -14 -18 L-40 -60 L-20 -130 Z'),jaw:side('M60 -138 C69 -120 74 -100 74 -80 C74 -70 85 -68 86 -58 C86 -49 79 -47 78 -41 C75 -18 50 0 22 0 C4 0 -8 -8 -13 -17'),
    ear:side(`M-7 ${ear-10} C-14 ${ear-25} -38 ${ear-24} -39 ${ear} C-39 ${ear+20} -24 ${ear+25} -10 ${ear+17} C-5 ${ear+8} -4 ${ear-2} -7 ${ear-10} Z`),fold:side(`M-31 ${ear} C-29 ${ear-12} -17 ${ear-12} -14 ${ear-2} C-19 ${ear-6} -25 ${ear-6} -31 ${ear} Z`),
    eye:[3000+61*Z,y(eye),70,110,35,55],brow:side(`M34 ${brow+4} C44 ${brow-7} 56 ${brow-6} 66 ${brow} C56 ${brow} 46 ${brow+1} 34 ${brow+4} Z`),mouth:side(`M55 ${mouth} C60 ${mouth+4} 67 ${mouth+4} 73 ${mouth+1}`),nose:[3000+82*Z,y(-58)],cheek:[3000+40*Z,y(-36)]},...more});

// ---- hair
const ROUND='C-98 -114 -66 -166 0 -166 C66 -166 98 -114',ARCS=[front('M-64 -104 C-54 -134 -30 -148 2 -151'),front('M34 -149 C54 -142 68 -126 74 -106')],BEHIND={mass:front('M-60 -70 L-46 -16 L46 -16 L60 -70 Z')};
const REAR=front('M-81 -56 C-96 -112 -66 -166 0 -166 C66 -166 96 -112 81 -56 C72 -20 44 -1 0 -1 C-44 -1 -72 -20 -81 -56 Z'),NAPE='C-56 -162 -90 -128 -90 -82 C-90 -36 -64 -3 -28 -1 C-18 -3 -13 -11 -13 -20';
const BUN={mass:'M-1 0 C-1 -.56 -.56 -1 0 -1 C.56 -1 1 -.56 1 0 C1 .56 .56 1 0 1 C-.56 1 -1 .56 -1 0 Z',strands:['M-.62 -.12 C-.5 -.5 -.1 -.66 .24 -.56','M-.3 .12 C-.2 -.12 .06 -.2 .26 -.12']};
const hair=(id,o)=>({id,ears:true,rim:0,behind:BEHIND,rear:REAR,...o});
/** Hair swept to one side from a parting at `x`,`v`: its front, and `low`, how far it comes down at the temples. */
const swept=(x,v,low,by)=>`M-86 -58 ${ROUND} 86 -58 L67 -58 C68 -84 ${x+14} ${v+14} ${x} ${v} C${x-26} ${v+18} ${by-60} ${low-14} -66 ${low} L-66 -56 Z`;

export const cinemaPeople={
  cineman:{look:{fem:false,cut:'crew',top:'tee',lower:'trousers'},
    body:{who:'father',garment:'round',sleeve:'short',lower:'trousers',crown:1008,chin:692,neckTop:706,neck:668,shoulder:604,waist:366,hip:318,knee:182,ankle:48,
      x:{shoulder:98,hip:45},arm:[126,106],spread:[8,2],r:{shoulder:33,elbow:27,wrist:22,hip:43,knee:41,ankle:26},bare:[33,26],pants:[41,40],hand:1.05,foot:.8,cuffed:[66,45,38],
      fit:[[908,718,.9,.9],[850,658,1.12,1],[788,612,.9,.86],[742,566,.74,.76],[600,456,.86,.9],[494,352,.87,1.1]],band:14,pleats:[[-40,-52],[-14,-17],[22,26],[44,54]],patch:true,top:'#eab04f',low:'#3a466f'},
    head:head({eye:-79,apart:26,ear:-45,mouth:-39,brow:-100,nose:-60}),
    hair:hair('cinecap',{mass:front(`M-86 -58 ${ROUND} 86 -58 L67 -58 C69 -86 64 -110 48 -118 C20 -125 -20 -125 -48 -118 C-64 -110 -69 -86 -67 -58 Z`),strands:ARCS,combed:ARCS,
      side:{mass:side(`M72 -118 C62 -150 32 -164 0 -164 ${NAPE} L-7 -52 C2 -66 2 -88 5 -104 C7 -114 14 -114 26 -114 C42 -113 58 -114 72 -118 Z`),strands:[side('M-74 -82 C-72 -118 -44 -144 -8 -149'),side('M10 -150 C30 -148 46 -140 56 -128')]}})},
  cinewoman:{look:{fem:true,cut:'bun',top:'tee',lower:'trousers'},
    body:{who:'mother',garment:'round',sleeve:'short',lower:'trousers',skirtHem:100,crown:1008,chin:692,neckTop:706,neck:668,shoulder:608,waist:362,hip:318,knee:182,ankle:48,
      x:{shoulder:86,hip:44},arm:[128,108],spread:[8,1],r:{shoulder:30,elbow:24.5,wrist:20,hip:42,knee:40,ankle:24},bare:[31,24],pants:[40,39],hand:.95,foot:.8,cuffed:[62,43,36],
      fit:[[838,718,1.2,1.2],[788,664,1.28,1.3],[728,614,1.1,1.05],[692,570,.92,1],[594,462,1.16,1.24],[516,348,1.11,1.5]],band:14,pleats:[[-36,-50],[-12,-16],[20,24],[42,54]],patch:true,top:'#ecb155',low:'#3b476d'},
    head:head({eye:-74,apart:27,ear:-43,mouth:-36,brow:-95,nose:-56,wide:62,browed:.075,lash:true,ring:[-70,-22],sideRing:[-12,-17]}),
    hair:hair('cinebun',{mass:front('M-86 -58 '+ROUND+' 86 -58 L63 -56 C66 -82 60 -104 42 -120 C6 -118 -44 -108 -61 -54 Z'),behind:{mass:front('M-85 -62 C-80 -30 -62 -8 -34 -2 L30 -14 L50 -70 Z')},
      strands:[front('M38 -124 C0 -124 -46 -104 -70 -70'),front('M36 -132 C-6 -138 -52 -118 -78 -84'),front('M22 -146 C-12 -150 -44 -138 -64 -116')],combed:[ARCS[0]],
      side:{mass:side(`M66 -116 C52 -150 28 -164 0 -164 ${NAPE} L-7 -52 C8 -74 28 -102 66 -116 Z`),strands:[side('M52 -122 C18 -112 -14 -86 -24 -60'),side('M36 -138 C-4 -132 -44 -102 -56 -62'),side('M16 -152 C-26 -146 -62 -118 -72 -84')]},
      left:{mass:side(`M74 -82 C78 -134 40 -164 0 -164 ${NAPE} L-7 -52 C6 -70 14 -92 20 -124 C46 -120 64 -106 74 -82 Z`),strands:[side('M6 -122 C2 -100 -8 -78 -24 -64'),side('M-4 -134 C-30 -118 -46 -90 -48 -58'),side('M60 -124 C46 -142 24 -150 0 -152')]},
      bun:{hair:BUN,x:-78*Z,y:y(-133),z:87*Z,rx:27*Z,ry:26*Z,rz:26*Z,under:true}})},
  cineboy:{look:{fem:false,child:true,cut:'swept',top:'tee',lower:'shorts'},
    body:{who:'child',garment:'round',sleeve:'short',lower:'shorts',crown:826,chin:509,neckTop:521,neck:490,shoulder:440,waist:250,hip:214,knee:98,ankle:48,
      x:{shoulder:80,hip:47},arm:[92,82],spread:[9,2],r:{shoulder:31,elbow:26,wrist:21.5,hip:44,knee:32,ankle:27},bare:[31,28],pants:[42,40],hand:1.02,foot:.8,cuffed:[56,43,36],
      fit:[[664,528,1.3,1.2],[630,484,1.52,1.4],[575,444,1.1,1.05],[538,412,1.08,1.05],[450,322,1.16,1.18],[368,236,1.06,1.34]],band:12,patch:true,top:'#bf4d4d',low:'#3c4b76'},
    head:head({eye:-61,apart:30,ear:-39,mouth:-29,brow:-82,nose:-47,wide:67}),
    hair:hair('cinesweep',{mass:front(swept(48,-121,-80,10)),notch:front('M48 -121 C57 -130 60 -140 57 -149'),strands:[ARCS[0]],combed:[ARCS[0]],
      side:{mass:side(`M73 -108 C68 -146 36 -164 0 -164 ${NAPE} L-7 -46 C4 -62 6 -84 14 -102 C32 -106 54 -104 73 -108 Z`),strands:[side('M-70 -96 C-62 -126 -38 -144 -6 -147')]}})},
  cinegirl:{look:{fem:true,child:true,cut:'ponytail',top:'dress',lower:'dress'},
    body:{who:'child',garment:'dress',sleeve:'short',lower:'dress',crown:826,chin:509,neckTop:521,neck:490,shoulder:440,waist:250,hip:214,knee:98,ankle:48,
      x:{shoulder:76,hip:45},arm:[92,82],spread:[11,3],r:{shoulder:30,elbow:24.5,wrist:20.5,hip:42,knee:31,ankle:26},bare:[30,27],pants:[40,38],hand:.98,foot:.8,cuffed:[50,42,35],
      fit:[[664,528,1.3,1.2],[630,484,1.52,1.4],[575,444,1.05,1.05],[538,412,1,1.05],[450,322,1.29,1.45,12],[368,236,1.4,1.64,12]],skirt:{hem:141,drape:.42,front:[1.34,.95],side:[1.42,1.1]},seam:'none',band:0,top:'#c19ec7',low:'#c19ec7'},
    head:head({eye:-61,apart:30,ear:-39,mouth:-30,brow:-82,wide:68}),
    hair:hair('cinepigtails',{mass:front(swept(40,-121,-78,4)),strands:[ARCS[0]],combed:[ARCS[0]],
      tail:{x:74*Z,y:y(-26),z:58*Z,pair:true,round:{locks:[map('M-6 -4 C4 -20 44 -18 49 13 C50 32 40 44 28 54 C27 46 24 42 19 40 C-4 34 -12 14 -6 -4 Z',(a,b)=>[a*Z,b*Z])],strands:[]},locks:[map('M4 -8 C-10 -24 -48 -14 -53 14 C-55 36 -43 48 -31 60 C-29 52 -25 47 -20 43 C4 37 14 12 4 -8 Z',(a,b)=>[a*Z,b*Z])],strands:[]},
      side:{mass:side(`M78 -92 C74 -142 40 -164 0 -164 ${NAPE} L-7 -46 C12 -66 32 -94 42 -125 C58 -118 70 -108 78 -92 Z`),strands:[side('M0 -142 C-20 -140 -38 -130 -50 -114')]}})},
  cinelola:{look:{fem:true,old:true,cut:'bun',hair:GREY,top:'tee',lower:'skirt'},
    body:{who:'mother',garment:'round',sleeve:'short',lower:'skirt',crown:866,chin:543,neckTop:556,neck:520,shoulder:480,waist:306,hip:262,knee:152,ankle:48,
      x:{shoulder:80,hip:48},arm:[104,92],spread:[14,5],r:{shoulder:31,elbow:26,wrist:21.5,hip:50,knee:34,ankle:27},bare:[33,27],pants:[42,40],hand:1.02,foot:.8,cuffed:[58,41,35],
      fit:[[838,566,1.3,1.3],[788,524,1.26,1.3],[728,486,1.08,1.05],[692,452,.98,1.1],[594,378,1.24,1.72],[516,286,1.05,1.5]],skirt:{hem:72,drape:.62,front:[1.62,.95],side:[1.66,1.1]},band:0,grey:true,hair:GREY,top:'#bd9bbf',low:'#6f4267'},
    head:head({eye:-65,apart:31,ear:-52,mouth:-32,brow:-87,wide:69,browed:.07,ring:[-73,-32],sideRing:[-8,-27],folds:front('M-20 -39 C-27 -35 -29 -29 -27 -23')}),
    hair:hair('cinegreybun',{mass:front(swept(36,-134,-82,-14)),strands:[ARCS[0]],combed:[ARCS[0]],bun:{hair:BUN,x:0,y:y(-14),z:58*Z,rx:34*Z,ry:31*Z,rz:29*Z,under:true,hides:true},
      side:{mass:side(`M80 -90 C76 -140 42 -164 0 -164 ${NAPE} L-7 -58 C12 -76 34 -102 48 -128 C64 -120 74 -108 80 -90 Z`),strands:[side('M-26 -142 C-12 -148 4 -148 20 -142')]}})},
  cinelolo:{look:{fem:false,old:true,cut:'side',moustache:true,hair:GREY,top:'blouse',lower:'trousers'},
    body:{who:'father',garment:'shirt',sleeve:'short',lower:'trousers',crown:885,chin:568,neckTop:582,neck:548,shoulder:508,waist:312,hip:270,knee:160,ankle:48,
      x:{shoulder:106,hip:61},arm:[112,96],spread:[12,3],r:{shoulder:36,elbow:30,wrist:23,hip:60,knee:57,ankle:27},bare:[36,27],pants:[56,53],hand:1.1,foot:.84,cuffed:[74,43,38],
      fit:[[908,592,.92,.95],[868,566,.92,1.02],[788,512,.94,.95],[742,462,.94,1],[600,384,1.18,1.3,-4],[494,300,1.05,1.32,-8]],open:true,wing:'M44 884 L64 876 L84 806 L27 802 L40 834 Z',grey:true,hair:GREY,top:'#fbe2c3',low:'#64412f'},
    head:head({eye:-66,apart:32,ear:-50,mouth:-28,brow:-90,wide:70,folds:front('M-55 -53 C-51 -52 -47 -51 -43 -50 M-37 -36 C-40 -32 -40 -28 -38 -24'),stache:front('M-29 -30 C-25 -45 -10 -49 0 -43 C10 -49 25 -45 29 -30 C19 -25 8 -28 0 -34 C-8 -28 -19 -25 -29 -30 Z'),hairs:front('M0 -42 L0 -35')}),
    hair:hair('cineparting',{mass:front('M-79 -122 L-50 -120 C-62 -104 -68 -84 -68 -60 L-80 -58 C-84 -76 -85 -100 -79 -122 Z M46 -131 C54 -144 62 -144 68 -138 C86 -122 90 -90 80 -58 L69 -60 C69 -86 62 -114 46 -131 Z M-80 -112 C-74 -148 -42 -168 0 -168 C28 -168 50 -160 58 -146 C56 -138 52 -134 48 -131 C6 -112 -40 -118 -80 -112 Z'),seam:front('M-80 -112 C-68 -115 -58 -116 -48 -117 M48 -131 C53 -134 56 -139 58 -146'),strands:[front('M-54 -134 C-40 -146 -22 -150 0 -152')],combed:[front('M-62 -104 C-54 -122 -44 -132 -34 -138')],
      rear:front('M-82 -58 C-90 -98 -80 -122 -62 -136 C-48 -156 -28 -167 0 -167 C62 -167 94 -118 82 -58 C72 -26 42 -12 0 -12 C-42 -12 -72 -26 -82 -58 Z'),
      side:{mass:side('M14 -122 C-12 -132 -32 -136 -52 -132 C-74 -120 -82 -98 -81 -74 C-79 -44 -58 -18 -30 -12 L-13 -18 L-7 -58 C-2 -66 1 -64 3 -58 C18 -82 22 -106 14 -122 Z M71 -124 C64 -152 40 -163 8 -163 C-28 -163 -46 -150 -54 -132 C-14 -118 34 -132 71 -124 Z'),strands:[side('M-8 -150 C10 -154 28 -152 42 -146'),side('M-62 -92 C-58 -104 -52 -112 -44 -118')]}})}
};
Object.assign(cinemaPeople.cinelola.head.side,{folds:side('M47 -39 C53 -35 54 -28 51 -22')});
Object.assign(cinemaPeople.cinelolo.head.side,{folds:side('M42 -38 C48 -34 50 -28 48 -22'),stache:side('M84 -34 C80 -47 62 -47 53 -30 C64 -25 76 -27 84 -34 Z'),hairs:side('M70 -42 L68 -34')});
// Smooth cloth, closed shoes and mitten hands, as on all six sheets.
for(const p of Object.values(cinemaPeople)){Object.assign(p.body,{plain:true,shoe:SHOE,hair:p.body.hair??HAIR});p.look={...p.look,cinema:true,shoe:SHOE,slippers:false,hair:p.look.hair??HAIR};}
