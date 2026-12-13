const longShot=(name,movement)=>`${name} ${movement} with the camera tracking across the entire room, a detailed background containing tables, windows, shelves and several framed pictures, carefully placed subjects on opposite sides of the frame, expressive facial reaction, precise spatial arrangement, and a long continuity note that describes what the camera sees before the next visual state begins.`;
const seq=(id,poses,subjectStates)=>({id,fullFrame:true,method:'frames',poses,visualStateIds:poses.map((_,index)=>`${id}-state-${index+1}`),stateDirections:poses.map((_,index)=>({stateId:`${id}-state-${index+1}`,subjectStates:[subjectStates[index]]}))});

export function appearanceFixture(){
  const shige='grandmother-shige',sato='sato-ren';
  const shigeShots=[
    seq('shige-shot-1',[longShot('Grandmother Shige','sits beside the window')],[{identityId:shige,pose:'Seated beside the window',expression:'Thoughtful',placement:'Left side of room',action:'Turns a page'}]),
    seq('shige-shot-2',[longShot('Grandmother Shige','stands near the doorway')],[{identityId:shige,pose:'Standing at doorway',expression:'Concerned',placement:'Center foreground',action:'Looks toward the entrance'}]),
    seq('shige-shot-3',[longShot('Grandmother Shige','reaches for a cup')],[{identityId:shige,pose:'Reaching forward',action:'Picks up a cup'}]),
  ];
  const arrival='A young adult in the early 30s, black hair, youthful face';
  const transformed='A person in their late 70s, white hair, deep wrinkles';
  const satoShots=[
    seq('sato-arrival',[longShot('Sato Ren','arrives at the guest house')],[{identityId:sato,appearance:arrival}]),
    seq('sato-transformed',[longShot('Sato Ren','undergoes the approved transformation')],[{identityId:sato,appearance:transformed}]),
    seq('sato-transformed-repeat',[longShot('Sato Ren','walks across the courtyard')],[{identityId:sato,appearance:'A person in their late 70s, white hair, deep wrinkles'}]),
  ];
  return {
    draft:{scenes:[...shigeShots,...satoShots].map(sequence=>({production:{shots:[{sequences:[sequence]}]}}))},
    shigeId:shige,satoId:sato,shigeShots,satoShots,
    shigeIdentity:{Age:'Elderly woman',Hair:'Gray hair',Clothing:'Approved blue cardigan'},
    satoIdentity:{Age:'Early 30s',Hair:'Black hair','Facial characteristics':'Youthful face'},
  };
}
