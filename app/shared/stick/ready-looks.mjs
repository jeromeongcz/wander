/** Looks a person can be given by hand in the cartoon styles. Skin and clothes stay their own.
 * A project saves the number of a look, so new ones go at the end and none is taken out. The first six numbers are the older looks every style has. */
export const firstReady=6;
const woman=(name,cut,more)=>({name,look:{fem:true,beard:false,moustache:false,cut,...more}}),man=(name,cut,more)=>({name,look:{fem:false,beard:false,moustache:false,cut,...more}});
export const readyLooks=[
  woman('Long hair','long'),woman('Fringe','fringe'),woman('Headband','headband'),woman('Two braids','braids'),woman('Ponytail','ponytail'),woman('Bun','bun'),woman('Bob','bob'),woman('Pixie cut','pixie'),woman('Curls','curly'),
  man('Spiky hair','messy'),man('Side parting','side'),man('Crew cut','crew'),man('Quiff','quiff'),man('Bowl cut','bowl'),man('Curly hair','curly'),man('Bald','bald'),man('Cap','cap'),man('Moustache','side',{moustache:true}),man('Full beard','crew',{beard:true}),
  woman('Wavy hair','wavy'),woman('Space buns','spacebuns'),woman('High ponytail','highpony'),woman('Flower in the hair','flower'),woman('Headscarf','headscarf'),woman('Bob and glasses','bob',{glasses:true}),woman('Grandmother','bun',{old:true,child:false,hair:'#a3a0aa',glasses:true}),
  man('Mohawk','mohawk'),man('Man bun','manbun'),man('Shoulder length','shoulder'),man('Beanie','beanie'),man('Straw hat','strawhat'),man('Parting and glasses','side',{glasses:true}),man('Grandfather','crew',{old:true,child:false,hair:'#a3a0aa',moustache:true}),
];
