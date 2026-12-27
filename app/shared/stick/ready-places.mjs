/** The homes the app draws itself, each seen from outside and from its rooms. A project saves the number of a view,
 * so a view keeps its number for good: new ones only get numbers after the last. The user took these homes off the lists
 * to choose from; they stay drawn in a project that has one. */
const homes=[['Barangay house',1,0,5,6],['Seaside house',2,7,8,9],['Bahay kubo',4,3,10,11],['Walk-up apartment',12,13,14,15],['Condo tower',16,17,18,19],['Concrete house',20,21,22,23],['Ancestral house',24,25,26,27],['Barong-barong',28,29,30,31],['Old wooden house',32,33,34,35],['Squatter area house',36,37,38,39],['Riverside shanty',40,41,42,43]];
export const homeViews=['outside','sala','kitchen','bedroom'];
export const readyPlaces=[];
for(const [home,...numbers] of homes)numbers.forEach((n,i)=>{readyPlaces[n]={name:`${home}, ${homeViews[i]}`,home,view:homeViews[i],environment:i?'room':'village'};});
/** Places outdoors, numbered on after the homes. */
export const readyOutdoors=[['Rice field','village'],['Beach','village'],['City street','village'],['Market','village'],['Town plaza','village'],['Basketball court','village'],['Forest path','forest'],...['School yard','Hospital','Barangay hall','Police station','Airport','Bus terminal','Office district','Subdivision street','Sari-sari store','Carinderia','Playground','Cemetery','Country road','Riverside','Mountain view','Ferry pier'].map(name=>[name,'village'])].map(([name,environment])=>readyPlaces.push({name,environment})-1);
/** Every home with the numbers of its views, in the order of `homeViews`. */
export const readyHomes=homes.map(([name,...views])=>({name,views}));
/** The number of the view drawn for this location, or undefined. A design of its own comes first.
 * `view` is what one shot asks for: another side of the same home. */
export const readyPlaceOf=(id,designs,view)=>{const n=designs?.looks?.[id],chosen=readyPlaces[n];
  if(!chosen||designs.models?.some(m=>m.id===id))return undefined;
  return chosen.home&&homeViews.includes(view)?readyHomes.find(h=>h.name===chosen.home).views[homeViews.indexOf(view)]:n;};
/** The stage as it is drawn: a chosen home also decides whether the shot is indoors. */
export function withReadyPlace(stage,designs){
  const ready=readyPlaces[readyPlaceOf(stage.place,designs,stage.homeView)];
  return ready?{...stage,environment:ready.environment}:stage;
}
