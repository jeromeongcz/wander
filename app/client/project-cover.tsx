import {useDrawnCover} from './drawn-cover.tsx';

/** The picture behind a project's tile: the thumbnail chosen for the post, or else the drawn cover of the video. */
export default function ProjectCover({projectId,format,version,thumbnail}:{projectId:string;format:string;version:number|undefined;thumbnail:number|null}){
  const {canvas,drawn,w,h}=useDrawnCover(projectId,format,thumbnail===null&&version!==undefined?{first:true}:null,undefined,version);
  return thumbnail===null?<canvas ref={canvas} width={w} height={h} data-drawn={drawn||undefined} aria-hidden="true"/>
    :<img src={'/api/projects/'+projectId+'/publish/thumbnail?'+thumbnail} alt="" loading="lazy" data-drawn/>;
}
