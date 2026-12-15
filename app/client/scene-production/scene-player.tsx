import type {Preview,SceneShot} from './production-types.ts';
import {SequencePlayer} from './sequence-player.tsx';
import {StyleLine} from '../style-line.tsx';
import {scenePlayback} from '../../shared/scene-playback.ts';
import {Film,Image as ImageIcon} from 'lucide-react';
import {useEffect,useMemo,useRef,useState,useCallback} from 'react';
import {request} from '../api.ts';
import {Progress} from '../progress.tsx';

type ScenePreview={key:string;data:Preview;finished:number};
// Scenes already built since the page was loaded, so opening one again does not wait for them.
const scenePreviews=new Map<string,ScenePreview>();
const sceneStills=(shot:SceneShot)=>shot.states.map(state=>({at:state.seek,src:state.asset}));

// Every shot of a scene, or of all scenes when there is no sceneId, in order, with its keyframes beside the player. The pictures show at once; motion is added when it is built.
// The whole-scene preview carries the export's sound. Until every shot is ready for it, each ready shot plays its own motion.
export function ScenePlayer({base,sceneId,fps,format,style,shots,children}:{base:string;sceneId?:string;fps:24|30;format:string;style?:string|null;shots:SceneShot[];children:React.ReactNode}){
  const slot=JSON.stringify([base,sceneId??'',fps]);
  const key=JSON.stringify(shots.map(q=>[q.id,q.seconds,q.basis,q.states.map(s=>[s.key,s.seek,s.asset,s.status])]));
  const latest=useRef(shots);latest.current=shots;
  const [loaded,setLoaded]=useState(()=>scenePreviews.get(slot)),[done,setDone]=useState(0);
  const [seek,setSeek]=useState<{at:number;serial:number}>();
  const position=useRef(0),onPosition=useCallback((at:number)=>{position.current=at;},[]);
  const goTo=(at:number)=>setSeek(value=>({at,serial:(value?.serial??0)+1}));
  const current=loaded?.key===key?loaded:undefined;
  // All scenes can be many shots, and building them holds up the app, so it waits to be asked. A scene is built at once.
  const [asked,setAsked]=useState('');
  const build=!!sceneId||asked===key||!!current;
  useEffect(()=>{
    if(!build)return;
    let live=true;setDone(0);
    const show=(preview:ScenePreview)=>{scenePreviews.set(slot,preview);setLoaded(preview);goTo(position.current);};
    const cached=scenePreviews.get(slot);
    if(cached?.key===key){setLoaded(cached);return;}
    void (async()=>{
      const list=latest.current;
      const whole=()=>request<Preview>(base+'/preview',sceneId?{sceneId,fps}:{all:true,fps}).catch(()=>null);
      // Asking for the whole scene is pointless while a shot is known not to be ready.
      const all=list.every(item=>item.basis)?await whole():null;
      if(!live)return;
      if(all){show({key,data:all,finished:list.length});return;}
      const parts=[];
      let finished=0,complete=true,failed=false;
      for(const item of list){
        // A shot whose pictures are not approved cannot be built, so it is not asked for.
        const can=!!item.basis||item.states.every(state=>state.approved||state.status==='Covered by active video');
        const data=can?await request<Preview>(base+'/preview',{shotId:item.id,fps,visualOnly:true}).catch(()=>null):null;
        if(!live)return;
        if(data)finished++;
        if(!data&&item.basis)failed=true;
        if(!data||data.missingAudio?.length)complete=false;
        setDone(parts.push({id:item.id,title:item.title,seconds:item.seconds,shot:data?.shots[0],stills:sceneStills(item)}));
      }
      const upgraded=complete&&!list.every(item=>item.basis)?await whole():null;
      if(!live)return;
      const preview={key,data:upgraded??{...scenePlayback(parts),fps} as Preview,finished};
      // A ready shot that could not be read is tried again next time.
      if(failed){setLoaded(preview);goTo(position.current);}else show(preview);
    })();
    return()=>{live=false;};
  },[slot,key,build]);
  const pictures=useMemo(()=>({...scenePlayback(shots.map(item=>({id:item.id,title:item.title,seconds:item.seconds,stills:sceneStills(item)}))),fps} as Preview),[key]);
  const data=current?.data??pictures;
  const groups=shots.map((item,index)=>{
    const start=data.shots.find(q=>q.id===item.id)?.playStart??0;
    const number=item.number??index+1;
    return {id:item.id,scene:item.scene&&item.scene!==shots[index-1]?.scene?item.scene:'',name:`Shot ${number} · ${item.title}`,states:item.states.map(state=>({...state,key:item.id+':'+state.key,seek:start+state.seek,at:+(start+state.at).toFixed(2),name:state.title,title:`${item.scene?item.scene+' · ':''}Shot ${number} · ${state.title}`}))};
  });
  const states=groups.flatMap(group=>group.states);
  const waiting=current?shots.length-current.finished:0;
  return <div className={'shot-artwork-body scene-artwork-body'+(sceneId?'':' all-scenes-body')}>
    <div className="shot-preview-column">
      <SequencePlayer title={sceneId?'Scene Preview':'All Scenes Preview'} data={data} format={format} states={states} seek={seek} onPosition={onPosition}/>
      {!build?<button type="button" className="scene-add-motion" onClick={()=>setAsked(key)}><Film size={17} aria-hidden="true"/>Add motion and sound</button>
        :!current?<Progress label="Adding motion" done={done||null} total={shots.length}/>
        :<p className="muted" role="status">All {shots.length} {shots.length===1?'shot plays':'shots play'} in order.{!!waiting&&` ${waiting} ${waiting===1?'is':'are'} not ready yet and ${waiting===1?'shows its':'show their'} pictures without motion.`}</p>}
    </div>
    <div className="shot-keyframes">
      <h4>Keyframes</h4>
      <p>{states.filter(state=>state.approved).length} of {states.length} images approved</p>
      <ol aria-label={sceneId?'Scene keyframes':'All scenes keyframes'}>{groups.map(group=><li key={group.id}>
        {group.scene&&<strong className="scene-group-name">{group.scene}</strong>}
        <strong className="scene-shot-name">{group.name}</strong>
        <ol>{group.states.map(state=><li key={state.key}>
          <button type="button" className="shot-state-link" onClick={()=>goTo(state.seek)}>
            {state.src?<img src={state.src} alt="" loading="lazy"/>:<ImageIcon size={20} aria-hidden="true"/>}
            <span><span className="shot-state-name"><strong>{state.name}</strong><small>{state.at}s</small></span>{state.src&&<StyleLine compact meta={state.meta} selected={style}/>}</span>
            <span className={'vi-pill '+(state.approved||state.status==='Covered by active video'?'approved':'locked')}>{state.status}</span>
          </button>
        </li>)}</ol>
      </li>)}</ol>
      {children}
    </div>
  </div>;
}
