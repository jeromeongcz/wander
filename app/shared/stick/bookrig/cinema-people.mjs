/** The people of Cinematic Cartoon 3D, after the owner's sheets: a man, a woman, a boy, a girl, a grandmother, a grandfather, a teenage boy and a teenage girl.
 * They are drawings for the rig of Storybook Cartoon 3D and hold what people.mjs holds: `body`, `head` and `hair`. No story in another style gets them.
 * Heads are written around the middle of the face, y up from the chin as minus; from the side x runs forward from the neck. The first six share the ears, eyes and profile of the sheets, the two teenagers have those of theirs. */
import {INK,map} from './shapes.mjs';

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

/** The narrower face of the teenagers: larger eyes, small plain ears and a flatter profile. */
const teenHead=o=>{const h=head({eye:-64,apart:28.5,ear:-46,mouth:-31,brow:-90,browed:.1,wide:58,k:.32,young:true,eyes:[[1000-28.5*Z,44,66,0,44,66]],...o});
  Object.assign(h,{face:front('M-58 -64 C-57 -30 -36 0 0 0 C36 0 57 -30 58 -64 L58 -104 C54 -130 32 -138 0 -138 C-32 -138 -54 -130 -58 -104 Z'),ear:front('M-55 -58 C-60 -69 -77 -68 -78 -46 C-77 -26 -63 -21 -50 -29 Z'),fold:'',mouth:front('M-18 -31 C-9 -20 9 -20 18 -31')});
  h.side={...h.side,face:side('M56 -138 C68 -120 72 -100 72 -80 C72 -72 69 -68 71 -63 C73 -60 78 -58 78 -50 C78 -40 74 -30 66 -20 C58 -8 48 0 32 0 C20 0 13 -7 9 -16 L-34 -60 L-18 -130 Z'),jaw:side('M56 -138 C68 -120 72 -100 72 -80 C72 -72 69 -68 71 -63 C73 -60 78 -58 78 -50 C78 -40 74 -30 66 -20 C58 -8 48 0 32 0 C20 0 13 -7 9 -15'),
    ear:side('M6 -56 C0 -67 -13 -71 -21 -62 C-30 -50 -28 -28 -14 -26 C-8 -25 -4 -26 1 -28 Z'),fold:'',eye:[3000+56*Z,y(-64),84,132,42,66],mouth:side('M48 -36 C50 -29 56 -26 63 -28'),nose:[3000+74*Z,y(-51)],cheek:[3000+36*Z,y(-34)]};return h;};
/** The orange light on the crown and the tapered ink lines between two tufts. */
const shine=d=>({d,c:'shine'}),nick=d=>({d,c:INK,soft:true});
/** The ends of the bob from the side, and its other half in front of the neck. */
const ENDS=['M-66 -11 C-64 2 -60 13 -52 21 C-64 16 -70 4 -66 -11 Z','M-38 0 C-36 10 -32 18 -24 24 C-36 20 -41 11 -38 0 Z'].map(d=>nick(side(d))),FAR=side('M18 -10 L44 -10 C46 4 44 18 36 22 C28 24 20 21 14 12 Z');

export const cinemaPeople={
  cineteenboy:{look:{fem:false,teen:true,cut:'messy',top:'tee',lower:'trousers'},
    body:{who:'father',garment:'round',sleeve:'short',lower:'trousers',crown:970,chin:705,neckTop:720,neck:680,shoulder:630,waist:432,hip:380,knee:212,ankle:48,
      x:{shoulder:82,hip:43},arm:[126,110],spread:[7,2],r:{shoulder:28,elbow:21,wrist:18,hip:40,knee:37,ankle:24},bare:[25,20.5],pants:[37,35],hand:.86,foot:.8,cuffed:[70,35,30],
      fit:[[908,722,.8,.85],[850,676,.92,.95],[788,636,.8,.82],[742,592,.74,.78],[600,510,.86,.88],[494,416,.84,.84]],band:12,sneaker:true,top:'#4b6d94',low:'#43414f'},
    head:teenHead({}),
    hair:hair('cinetousled',{behind:{mass:front('M-50 -70 L-36 -20 L36 -20 L50 -70 Z')},mass:front('M-70 -65 C-84 -78 -86 -96 -80 -106 L-88 -106 C-84 -124 -66 -142 -42 -148 L-59 -151 C-44 -162 -22 -166 -3 -166 C10 -166 22 -163 30 -158 L25 -165 C38 -161 47 -153 49 -143 L53 -153 C52 -148 52 -144 54 -141 C62 -143 68 -140 72 -134 L60 -134 C74 -122 81 -108 79 -95 C78 -82 70 -72 66 -62 L57 -60 C60 -76 60 -84 56 -88 C46 -98 40 -108 37 -121 C28 -106 8 -94 -15 -95 C-12 -99 -10 -103 -9 -107 C-20 -98 -36 -94 -53 -91 C-56 -82 -57 -74 -56 -60 Z'),streaks:['M-42 -108 C-48 -98 -54 -90 -58 -86 L-52 -90 C-47 -94 -44 -100 -42 -108 Z','M-2 -117 C-5 -107 -8 -103 -12 -99 L-9 -107 Z'].map(d=>nick(front(d))).concat(shine(front('M-80 -112 C-72 -126 -56 -140 -39 -147 L-54 -150 C-36 -158 -14 -160 0 -160 C16 -160 28 -155 34 -148 C18 -154 6 -156 -4 -155 C-28 -152 -46 -142 -60 -124 C-70 -114 -74 -104 -77 -94 C-78 -102 -76 -108 -73 -114 Z'))),
      back:{mass:front('M-62 -62 C-78 -78 -80 -112 -62 -133 L-72 -134 C-66 -141 -56 -143 -47 -141 C-49 -148 -47 -153 -42 -157 L-39 -146 C-30 -160 -14 -166 2 -166 C22 -166 40 -161 58 -151 L41 -147 C62 -142 80 -124 86 -105 L73 -112 C84 -96 82 -76 68 -62 C60 -30 38 2 0 2 C-38 2 -56 -30 -62 -62 Z'),
        streaks:['M-64 -90 C-64 -78 -62 -68 -57 -56 L-62 -62 C-67 -72 -67 -80 -64 -90 Z','M64 -90 C64 -78 62 -68 57 -56 L62 -62 C67 -72 67 -80 64 -90 Z'].map(d=>nick(front(d))).concat(shine(front('M-73 -90 C-76 -112 -66 -128 -45 -135 C-38 -150 -22 -160 2 -161 C18 -161 32 -158 44 -152 C28 -156 16 -157 4 -156 C-16 -154 -30 -146 -40 -132 C-58 -124 -68 -110 -73 -90 Z')))},
      side:{mass:side('M80 -148 C68 -151 48 -154 34 -158 C20 -166 -4 -168 -30 -158 L-31 -163 C-44 -160 -52 -148 -54 -136 C-68 -134 -78 -122 -85 -107 L-73 -110 C-84 -92 -82 -72 -70 -54 C-58 -36 -40 -20 -23 -12 L-12 -20 L-5 -32 L-10 -52 L7 -58 C13 -68 17 -80 19 -94 C25 -94 31 -96 35 -99 L36 -104 C48 -106 58 -112 62 -122 C67 -112 74 -104 82 -101 C88 -112 88 -128 79 -138 C74 -142 70 -142 66 -142 Z'),
        streaks:[shine(side('M-74 -84 C-78 -98 -74 -108 -68 -114 L-78 -115 C-70 -124 -62 -129 -52 -131 C-50 -140 -48 -146 -44 -150 L-42 -143 C-30 -154 -12 -160 6 -160 C18 -160 24 -158 30 -155 C44 -152 56 -149 70 -147 C58 -145 48 -146 38 -148 C26 -153 16 -155 6 -155 C-16 -154 -36 -142 -50 -126 C-62 -116 -70 -102 -74 -84 Z'))]},
      left:{mass:side('M86 -137 C74 -148 54 -156 34 -158 L41 -161 C26 -167 -8 -169 -28 -157 L-27 -164 C-42 -160 -52 -148 -54 -135 C-68 -131 -78 -120 -84 -106 L-73 -111 C-84 -92 -82 -72 -70 -54 C-58 -36 -40 -20 -23 -12 L-12 -20 L-5 -32 L-10 -52 L7 -58 C12 -66 15 -76 17 -88 L24 -84 C23 -90 22 -94 22 -98 C32 -102 39 -112 41 -122 C48 -110 58 -104 68 -101 C70 -96 76 -92 82 -91 C90 -102 91 -118 84 -131 Z'),
        streaks:[shine(side('M84 -110 C82 -122 76 -130 66 -137 L80 -136 C66 -146 50 -152 32 -153 L38 -157 C22 -161 0 -162 -14 -158 C-24 -155 -32 -150 -38 -144 C-26 -151 -14 -155 0 -155 C24 -154 46 -144 62 -132 C74 -126 80 -118 84 -110 Z'))]}})},
  cineteengirl:{look:{fem:true,teen:true,cut:'bob',top:'tee',lower:'trousers'},
    body:{who:'mother',garment:'round',sleeve:'short',lower:'trousers',skirtHem:100,crown:965,chin:700,neckTop:715,neck:676,shoulder:626,waist:430,hip:380,knee:212,ankle:48,
      x:{shoulder:78,hip:42},arm:[126,110],spread:[7,1.5],r:{shoulder:27,elbow:20.5,wrist:17.5,hip:39,knee:36,ankle:23},bare:[24.5,20],pants:[36,34],hand:.83,foot:.8,cuffed:[66,34,29],
      fit:[[838,718,1,1.05],[788,672,1.12,1.02],[728,632,1,.96],[692,592,.94,.98],[594,510,1.13,1.04],[516,416,1.08,1.08]],straight:true,band:12,sneaker:true,top:'#b89ac8',low:'#43414f'},
    head:teenHead({browed:.08}),
    hair:hair('cinebob',{mass:front('M-56 -58 L-55 -77 C-28 -82 14 -96 28 -122 C32 -104 44 -88 55 -80 L57 -58 L66 -30 L66 0 C66 10 64 16 60 21 C78 30 92 14 89 -10 C87 -40 84 -80 74 -112 C68 -132 54 -146 38 -146 C26 -160 10 -166 -6 -166 C-44 -166 -70 -140 -78 -106 C-86 -76 -90 -44 -94 -14 C-96 14 -80 30 -60 21 C-66 14 -70 4 -70 -8 L-70 -30 Z'),
      behind:{mass:front('M-72 -50 L-66 16 C-50 24 -40 20 -24 16 L24 16 C40 20 52 24 66 16 L70 -50 Z')},
      streaks:['M-22 -108 C-28 -96 -40 -84 -56 -79 C-62 -78 -66 -77 -69 -78 C-60 -82 -34 -92 -22 -108 Z','M-72 -12 C-71 4 -66 16 -59 23 C-70 18 -76 4 -72 -12 Z','M67 -12 C66 4 62 15 55 22 C65 18 71 4 67 -12 Z'].map(d=>nick(front(d))).concat(shine(front('M-79 -94 C-74 -128 -52 -154 -18 -157 C-8 -158 0 -157 6 -156 C-8 -155 -20 -153 -30 -148 C-54 -138 -70 -118 -79 -94 Z'))),
      back:{mass:front('M-57 23 C-78 28 -92 14 -89 -10 C-86 -44 -82 -80 -74 -110 C-64 -146 -36 -166 0 -166 C36 -166 64 -146 74 -110 C82 -80 86 -44 89 -10 C92 14 78 28 57 23 C46 26 38 25 30 24 C12 31 -12 31 -30 24 C-38 25 -46 26 -57 23 Z'),
        streaks:['M-64 -12 C-62 4 -58 16 -50 24 C-62 18 -68 4 -64 -12 Z','M-34 3 C-32 14 -28 20 -20 26 C-32 21 -37 14 -34 3 Z','M64 -12 C62 4 58 16 50 24 C62 18 68 4 64 -12 Z','M34 3 C32 14 28 20 20 26 C32 21 37 14 34 3 Z'].map(d=>nick(front(d))).concat(shine(front('M-71 -94 C-66 -126 -44 -154 -10 -158 C-2 -159 6 -158 12 -156 C0 -155 -12 -153 -22 -148 C-46 -138 -62 -118 -71 -94 Z')))},
      side:{mass:side('M74 -80 C84 -98 82 -118 70 -134 C54 -156 32 -165 4 -165 C-36 -165 -62 -138 -72 -104 C-80 -76 -86 -44 -89 -12 C-92 12 -80 22 -60 19 C-52 25 -42 26 -32 23 C-20 26 -8 22 3 16 C-2 2 -4 -14 -4 -28 L-10 -50 L8 -56 C12 -66 16 -76 19 -86 C36 -88 52 -102 58 -121 C62 -106 66 -90 74 -80 Z'),far:FAR,
        streaks:[...ENDS,nick(side('M34 -111 C30 -100 24 -90 14 -83 L20 -86 C28 -92 33 -100 34 -111 Z')),shine(side('M-67 -102 C-60 -132 -40 -154 -8 -157 C8 -158 20 -154 30 -148 C18 -150 6 -152 -6 -150 C-32 -148 -54 -130 -67 -102 Z'))]},
      left:{mass:side('M78 -76 C92 -96 88 -120 72 -136 C56 -156 32 -165 4 -165 C-36 -165 -62 -138 -72 -104 C-80 -76 -86 -44 -89 -12 C-92 12 -80 22 -60 19 C-52 25 -42 26 -32 23 C-20 26 -8 22 3 16 C-2 2 -4 -14 -4 -28 L-10 -50 L8 -56 C12 -62 14 -68 17 -75 C32 -86 41 -102 43 -122 C54 -108 64 -100 74 -94 C72 -86 74 -80 78 -76 Z'),far:FAR,
        streaks:[...ENDS,shine(side('M83 -108 C78 -128 58 -148 30 -155 C12 -159 -4 -156 -16 -149 C-4 -151 10 -152 22 -149 C50 -144 68 -128 83 -108 Z'))]}})},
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
      side:{mass:side('M14 -122 C-12 -132 -32 -136 -52 -132 C-74 -120 -82 -98 -81 -74 C-79 -44 -58 -18 -30 -12 L-13 -18 L-7 -58 C-2 -66 1 -64 3 -58 C18 -82 22 -106 14 -122 Z M71 -124 C64 -152 40 -163 8 -163 C-28 -163 -46 -150 -54 -132 C-14 -118 34 -132 71 -124 Z'),strands:[side('M-8 -150 C10 -154 28 -152 42 -146'),side('M-62 -92 C-58 -104 -52 -112 -44 -118')]}})},
  cinetoddler:{look:{fem:false,child:true,toddler:true,overalls:true,barefoot:true,cut:'swept',top:'tee',lower:'shorts'},
    body:{who:'child',garment:'round',sleeve:'short',lower:'shorts',overalls:true,barefoot:true,throat:1.25,crown:816,chin:500,neckTop:512,neck:484,shoulder:440,waist:250,hip:222,knee:104,ankle:48,
      x:{shoulder:95,hip:55},armhole:.62,arm:[88,80],spread:[13,3],r:{shoulder:33,elbow:30,wrist:23,hip:60,knee:42,ankle:37},bare:[41,38],pants:[50,48],hand:1.09,foot:.8,cuffed:[62,48,40],
      fit:[[664,516,1.3,.9],[630,472,1.6,1.05],[575,440,1.1,1],[538,412,1.08,1.05],[450,322,1.05,1],[368,236,1,1]],band:9,top:'#fdf0d5',low:'#eeae33'},
    head:head({eye:-71,apart:26,ear:-43,mouth:-36,brow:-94,nose:-54,wide:60,browed:.1,eyes:[[1000-26*Z,41,61,0,41,61]]}),
    hair:hair('cinetoddle',{behind:{mass:front('M-52 -70 L-38 -16 L38 -16 L52 -70 Z')},mass:front(`M-86 -58 ${ROUND} 86 -58 L60 -58 C61 -84 55 -108 42 -122 C10 -124 -18 -117 -36 -104 C-50 -93 -58 -78 -60 -56 Z`),notch:front('M42 -122 C46 -127 48 -131 48 -136'),strands:[front('M-42 -132 C-26 -144 0 -152 26 -152'),front('M-48 -118 C-30 -134 -4 -143 24 -143'),front('M-72 -92 C-70 -108 -62 -122 -50 -130')],combed:[front('M-54 -108 C-46 -128 -32 -140 -14 -146'),front('M-38 -98 C-28 -116 -8 -126 20 -124')],
      side:{mass:side(`M78 -98 C74 -142 40 -166 0 -166 ${NAPE} L4 -50 C14 -54 14 -60 18 -72 C26 -98 42 -116 62 -122 C70 -118 75 -110 78 -98 Z`),strands:[side('M-40 -124 C-22 -144 0 -152 26 -152'),side('M-22 -118 C-6 -134 14 -142 38 -140')]},
      left:{mass:side(`M78 -104 C74 -144 40 -166 0 -166 ${NAPE} L4 -50 C10 -52 14 -56 15 -62 C22 -84 20 -108 28 -130 C46 -128 64 -120 78 -104 Z`),strands:[side('M66 -128 C54 -140 36 -148 14 -150'),side('M10 -130 C-12 -126 -30 -114 -40 -98')]}})},
  // A baby in a blanket: a head and a bundle. The joints are only there for whoever asks where they are; nothing is drawn on them.
  cinebaby:{look:{fem:false,child:true,baby:true,cut:'messy',top:'tee',lower:'shorts',hair:'#4a3434'},
    body:{who:'child',bundle:true,garment:'round',sleeve:'short',lower:'shorts',crown:651,chin:334,neckTop:346,neck:326,shoulder:290,waist:200,hip:120,knee:84,ankle:48,
      x:{shoulder:70,hip:30},arm:[60,50],spread:[4,2],r:{shoulder:22,elbow:20,wrist:16,hip:30,knee:24,ankle:20},bare:[24,20],pants:[26,24],hand:.76,foot:.6,cuffed:[40,26,24],
      fit:[[664,352,1.5,1.4],[582,280,1.5,1.4]],top:'#b9d0ea',low:'#7eaadb'},
    head:head({eye:-61,apart:33,ear:-42,mouth:-28,brow:-92,nose:-44,wide:66,browed:.07,eyes:[[1000-33*Z,43,68,0,43,68]]}),
    hair:hair('cinetuft',{mass:front('M-80 -54 C-86 -76 -84 -96 -77 -112 L-85 -112 C-78 -130 -64 -144 -48 -150 L-62 -147 C-44 -160 -18 -168 6 -166 C2 -170 -4 -175 -13 -178 C4 -181 22 -172 30 -158 C33 -164 32 -170 27 -177 C36 -172 40 -164 39 -155 C50 -158 60 -154 68 -146 C60 -149 54 -149 48 -147 C66 -138 78 -120 82 -98 C84 -82 82 -68 79 -54 L64 -58 C65 -88 58 -118 33 -135 C26 -124 10 -114 -10 -111 C-4 -116 0 -122 3 -129 C-6 -120 -20 -112 -39 -110 C-34 -115 -29 -121 -26 -127 C-44 -118 -60 -98 -64 -56 Z'),
      strands:[front('M-22 -146 C-34 -142 -44 -136 -52 -128'),front('M4 -146 C-6 -140 -14 -136 -22 -134'),front('M24 -146 C18 -138 14 -134 8 -130'),front('M50 -132 C58 -124 64 -114 67 -104')],combed:[front('M-26 -146 C-38 -138 -46 -128 -50 -116'),front('M-10 -142 C-18 -134 -24 -126 -26 -116'),front('M22 -144 C32 -136 38 -128 42 -118'),front('M40 -148 C52 -140 60 -130 64 -120')],
      rear:front('M-72 -52 C-88 -84 -88 -112 -72 -132 L-79 -133 C-62 -154 -34 -166 -6 -164 C-12 -170 -18 -175 -28 -177 C-10 -181 2 -172 7 -160 C11 -170 20 -176 32 -174 C24 -169 18 -164 17 -158 C56 -156 84 -128 86 -94 C86 -78 80 -64 74 -52 C64 -20 36 -4 0 -4 C-36 -4 -62 -20 -72 -52 Z'),
      side:{mass:side('M78 -116 C74 -142 56 -162 30 -167 C10 -170 -12 -166 -26 -158 C-20 -168 -8 -176 6 -178 C-16 -183 -30 -172 -36 -160 C-40 -166 -40 -172 -36 -178 C-46 -172 -48 -162 -45 -153 C-54 -156 -64 -154 -72 -148 C-62 -149 -56 -148 -52 -146 C-78 -134 -90 -110 -90 -82 C-90 -44 -60 -12 -28 -8 C-16 -8 -8 -14 -6 -22 L2 -52 L9 -50 C9 -70 14 -84 24 -96 C30 -108 28 -124 22 -138 C32 -128 40 -122 50 -119 C46 -126 44 -132 43 -138 C58 -136 70 -130 78 -116 Z'),
        strands:[side('M-22 -142 C-10 -138 -2 -130 4 -120'),side('M-38 -140 C-36 -130 -32 -122 -28 -116'),side('M-58 -134 C-64 -126 -68 -118 -70 -110'),side('M10 -152 C26 -152 40 -148 52 -142')]}})}
};
// The ears of the two smallest lie further forward.
for(const id of ['cinetoddler','cinebaby']){const v=cinemaPeople[id].head.side,on=d=>map(d,(a,b)=>[a+10*Z,b]);Object.assign(v,{ear:on(v.ear),fold:on(v.fold)});}
Object.assign(cinemaPeople.cinelola.head.side,{folds:side('M47 -39 C53 -35 54 -28 51 -22')});
Object.assign(cinemaPeople.cinelolo.head.side,{folds:side('M42 -38 C48 -34 50 -28 48 -22'),stache:side('M84 -34 C80 -47 62 -47 53 -30 C64 -25 76 -27 84 -34 Z'),hairs:side('M70 -42 L68 -34')});
// Smooth cloth, closed shoes and mitten hands, as on all sheets.
for(const p of Object.values(cinemaPeople)){Object.assign(p.body,{plain:true,shoe:SHOE,hair:p.body.hair??HAIR});p.look={...p.look,cinema:true,shoe:SHOE,slippers:false,hair:p.look.hair??HAIR};}
