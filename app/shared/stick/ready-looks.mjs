/** Looks a person can be given by hand in the cartoon styles. Skin and clothes stay their own.
 * A project saves the number of a look, so new ones go at the end and none is taken out: one marked `gone` is no longer offered, but stays drawn where it was chosen. The first six numbers are the older looks every style has. */
import {FAMILY} from './bookrig/family.mjs';
import {kindOf,people} from './bookrig/people.mjs';
export const firstReady=6;
const woman=(name,cut,more)=>({name,look:{fem:true,beard:false,moustache:false,cut,...more}}),man=(name,cut,more)=>({name,look:{fem:false,beard:false,moustache:false,cut,...more}});
// With the features of a comic face: staring ring eyes, dotted cheeks and a wide mouth. Skin, hair and clothes keep their own colours.
const comicWoman=(name,cut,more)=>woman('Comic '+name,cut,{face:'comic',...more}),comicMan=(name,cut,more)=>man('Comic '+name,cut,{face:'comic',...more});
// Hair of Storybook Cartoon 3D: `book` is its drawing there, `cut` the nearest hair in the other styles. `sheet` lists it under its own heading, in that style only.
const father=(name,cut,book=cut)=>({...man(name,cut,{book}),sheet:'Storybook men'}),mother=(name,cut,book=cut)=>({...woman(name,cut,{book}),sheet:'Storybook women'}),boy=(name,cut,book=cut)=>({...man(name,cut,{book}),sheet:'Storybook boys'});
// Hair in its own silver or white, shown `on` a grandparent.
const silver=(sheet,on,name,cut,book,hair)=>({name,look:{...sheet(name,cut,book).look,hair},sheet:sheet(name,cut).sheet,on});
const his=(...a)=>silver(father,'Storybook grandfather',...a),hers=(...a)=>silver(mother,'Storybook grandmother',...a),young=l=>({...l,young:true});
// Whole people of that style, who bring their age and clothes with them.
// `hair` is the name of their hairstyle where others may have it too: thinning hair fits only the head it was drawn for.
const character=(name,id,hair)=>({name,look:people[id].look,sheet:'Storybook characters',...(hair?{hair}:{})});
// Those of Cinematic Cartoon 3D, in the same way.
const cinematic=(name,id,hair)=>({...character(name,id,hair),sheet:'Cinematic characters'});
// The first family, in the clothes of the family picture.
const family=(name,id,look)=>({name,look:{fem:false,child:false,baby:false,toddler:false,old:false,teen:false,mid:false,cousin:false,shop:false,beard:false,moustache:false,long:false,...look,book:look.cut,topColor:FAMILY[id].top,lowerColor:FAMILY[id].low},sheet:'Storybook characters'});
const gone=look=>({...look,gone:true});
export const readyLooks=[
  woman('Long hair','long'),woman('Fringe','fringe'),woman('Headband','headband'),woman('Two braids','braids'),woman('Ponytail','ponytail'),woman('Bun','bun'),woman('Bob','bob'),woman('Pixie cut','pixiecut'),woman('Curls','curly'),
  man('Spiky hair','spiky'),man('Side parting','sidepart'),man('Crew cut','crew'),gone(man('Quiff','quiff')),man('Bowl cut','bowl'),man('Curly hair','curly'),man('Bald','bald'),man('Cap','cap'),man('Moustache','side',{moustache:true}),gone(man('Full beard','crew',{beard:true})),
  woman('Wavy hair','wavylong'),woman('Space buns','spacebuns'),woman('High ponytail','highpony'),woman('Flower in the hair','flower'),woman('Headscarf','headscarf'),woman('Bob and glasses','bob',{glasses:true}),woman('Grandmother','bun',{old:true,child:false,hair:'#a3a0aa',glasses:true}),
  man('Mohawk','mohawk'),man('Man bun','manbun'),man('Shoulder length','shoulder'),man('Beanie','beanie'),gone(man('Straw hat','strawhat')),man('Parting and glasses','side',{glasses:true}),man('Grandfather','crew',{old:true,child:false,hair:'#a3a0aa',moustache:true,slippers:true}),
  comicMan('spikes','sketch'),comicMan('parting','side'),comicMan('crew cut','crew'),comicMan('quiff','quiff'),comicMan('curly hair','curly'),comicMan('bald head','bald'),comicMan('cap','cap'),comicMan('moustache','sketch',{moustache:true}),comicMan('beard','crew',{beard:true}),comicMan('glasses','sketch',{glasses:true}),
  comicWoman('messy bob','sketchbob'),comicWoman('long hair','long'),comicWoman('fringe','fringe'),comicWoman('braids','braids'),comicWoman('high ponytail','highpony'),comicWoman('bun','bun'),comicWoman('space buns','spacebuns'),comicWoman('curls','curly'),comicWoman('pixie cut','pixie'),comicWoman('bob and glasses','sketchbob',{glasses:true}),
  man('Buzz cut','buzz'),man('Textured crop','crop'),gone(man('Mohawk mullet','mohican')),man('Anime spikes','anime'),man('Short curls','shortcurls'),gone(man('Dreadlocks','dreads')),man('Side swept','swept'),man('Slicked back fade','slickfade'),man('Mushroom cut','mushroom'),man('Curtains','curtains'),man('Messy fringe','messyfringe'),man('Fringe over one eye','eyefringe'),man('Afro','afro'),gone(man('Wolf cut','wolf')),gone(man('Layered shag','shag')),man('Top knot fade','topknot'),gone(man('Fluffy hair','fluffy')),
  woman('Wavy curtains','wavycurtains'),woman('Long straight hair','straight'),woman('Long waves','waves'),woman('Low ponytail','lowpony'),woman('Very long hair','verylong'),woman('Long layers','layers'),woman('Side braid','sidebraid'),
  man('Messy hair','messyhair'),man('Slick back','slickback'),man('Undercut','undercut'),man('Receding hair','receding'),
  woman('Top bun','topbun'),woman('Shoulder-length hair','shoulderlong'),
  father('Original Tousled','messy'),father('Neat Side Part','sidepart'),father('Short Textured Crop','crop'),father('Slicked Back','slickback'),father('Soft Wave','swept'),father('Close Crew','crew'),father('Longer Fringe','messyfringe'),father('Casual Messy','messyhair'),
  mother('Original Side Bun','bun'),mother('Low Bun','bun','lowbun'),mother('Low Ponytail','lowpony'),mother('Wavy Chin Bob','bob','wavybob'),mother('Shoulder Waves','shoulderlong'),mother('Half-Up Style','wavylong','halfup'),mother('Braided Low Ponytail','sidebraid'),mother('Short Layered Bob','bob','layerbob'),
  boy('Original Playful Spikes','messy'),boy('Soft Side Sweep','swept','sweep'),boy('Short Crop','crop','boycrop'),boy('Bedhead Tousled','messyhair','bedhead'),boy('Bowl Cut','bowl'),boy('Wavy Fringe','messyfringe','wavyfringe'),boy('Neat School Cut','sidepart','school'),boy('Tiny Quiff','quiff','tinyquiff'),
  character('Teenage boy','teenboy','Tousled Crop'),character('Teenage girl','teengirl','Long Ponytail'),character('Storybook grandfather','lolo'),character('Storybook grandmother','lola'),character('Little girl','girl','Pigtails'),character('Tito','tito'),character('Tita','tita','Long Flipped Waves'),
  family('Little boy','child',{child:true,cut:'messy',top:'tee',lower:'shorts'}),family('Mother','mother',{fem:true,cut:'bun',top:'blouse',lower:'skirt'}),family('Father','father',{cut:'messy',top:'blouse',lower:'trousers'}),
  character('Cousin boy','cousinboy','Short Messy'),character('Cousin girl','cousingirl','Shoulder Braid'),character('Sari-sari store owner','tindera'),
  young(father('Curly Top','shortcurls','curlytop')),young(father('Buzz Cut','buzz')),young(father('Curtain Parting','curtains')),young(father('Silver Waves','swept','silverwaves')),father('Textured Quiff','quiff'),father('Wavy Medium','shoulder','wavymedium'),
  mother('High Ponytail','highpony'),mother('Pixie','pixiecut'),mother('Twin Braids','braids'),mother('Long Straight','straight'),mother('Side Part Bob','bob','sidebob'),
  his('Silver Side Part','sidepart','silverpart','#a9a29f'),his('Thin Crown','receding','thincrown','#a39d9a'),his('White Waves','swept','whitewaves','#e9e4da'),his('Short Gray Curls','shortcurls','graycurls','#9c9693'),
  hers('Silver Low Bun','bun','silverbun','#b5acab'),hers('Short White Curls','curly','whitecurls','#efebe4'),hers('Gray Braid','sidebraid','graybraid','#9d9492'),hers('Soft Silver Bob','bob','silverbob','#c4bbba'),
  cinematic('Cinematic man','cineman','Rounded Crop'),cinematic('Cinematic woman','cinewoman','High Side Bun'),cinematic('Cinematic boy','cineboy','Rounded Side Sweep'),cinematic('Cinematic girl','cinegirl','Round Pigtails'),cinematic('Cinematic grandmother','cinelola'),cinematic('Cinematic grandfather','cinelolo'),cinematic('Cinematic teenage boy','cineteenboy','Tousled Side Sweep'),cinematic('Cinematic teenage girl','cineteengirl','Smooth Shoulder Bob'),
  cinematic('Cinematic baby','cinebaby','Baby Tuft'),cinematic('Cinematic toddler','cinetoddler','Smooth Side Sweep'),
];
/** Where the middle of the head is in a close picture of somebody of Storybook Cartoon 3D, from the top (0) to the bottom (1): the taller, the higher. */
export const headHeight=look=>.46+(960-FAMILY[kindOf(look)].crown)*.00113+(look.child?.06:0);
/** The hairstyles one of the Storybook or Cinematic characters can have, their own first: those of the hair sheet for somebody like them, then those of the other characters of the same style. Silver hair comes first for a grandparent, last for a grown-up and not at all for the young. `n` is the number a project saves. */
export const hairsFor=n=>{
  const {look:own,sheet:from}=readyLooks[n-firstReady],sheet='Storybook '+(own.fem?'women':own.child?'boys':'men');
  const fits=readyLooks.flatMap(({name,look,sheet:list,hair,on,young},i)=>look.book!==own.book&&!(on&&(own.child||own.teen))&&(list===sheet||(hair&&list===from||young&&own.child)&&look.fem===own.fem)?[{name:hair??name,n:i+firstReady,on}]:[]);
  return [{name:'Own hair',n},...fits.sort((a,b)=>(own.old?-1:1)*(Number(!!a.on)-Number(!!b.on))).map(({name,n})=>({name,n}))];
};
