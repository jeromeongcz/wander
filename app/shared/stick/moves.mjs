/** What a design is when it moves. One saved as a plain object, but with wheels or a propeller, is the vehicle it looks like. */
export const categoryOf=model=>{const kind=model?.category;return kind&&kind!=='object'?kind:(model?.parts??[]).some(p=>p.spin==='wheel')?'land':(model?.parts??[]).length?'air':kind;};
/** From where a vehicle can be seen, besides its own two sides. */
export const objectViews=['front','back'];
export const objectMoves={object:['path'],land:['drive','path'],water:['sail','path'],air:['fly','path']};
