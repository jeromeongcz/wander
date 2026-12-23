const videoTypes:Record<string,string>={mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',webm:'video/webm'};
/** What a chosen file is sent as; null when it is neither an MP3 nor a video the sound can be taken from. */
export function mixMime(file:{name:string;type:string}){
  const end=file.name.split('.').pop()?.toLowerCase()??'';
  return end==='mp3'||file.type==='audio/mpeg'?'audio/mpeg':videoTypes[end]??(Object.values(videoTypes).includes(file.type)?file.type:null);
}
