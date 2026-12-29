import {captionCues} from '../audio/engine.mjs';
import {retimeCues} from '../../shared/word-align.ts';
import {captionPresets,captionsOfStyle,resolveCaptionLook,cueProblems} from '../../shared/caption-look.ts';
import {captionModes,fitCues} from '../../shared/caption-words.ts';
import {captionSizes} from '../../shared/export-look.ts';
import {err} from './common.mjs';

/** How captions look and when each one shows. */
export function createCaptions({store,audioRows,cueMix,load,invalidate,publish,renderingStyleOf}){
  const {get,all,run,tx}=store;
  // Caption appearance is inherited project → scene → shot. Untouched shots compile exactly as before.
  const captionStyles=id=>all('SELECT scope,target_id,revision,style FROM caption_styles WHERE project_id=?',id)
    .map(row=>({scope:row.scope,targetId:row.target_id,revision:row.revision,style:JSON.parse(row.style)}));
  function captionLevels(styles,shot){
    return [['project',''],['scene',shot.sceneId],['shot',shot.id]].map(([scope,target])=>styles.find(x=>x.scope===scope&&x.targetId===target)?.style).filter(Boolean);
  }
  // Corrections belong to one exact recording, as the cue mix does. The approved script is never rewritten.
  function captionEdit(id,seq,key,saved){
    const row=saved?get('SELECT revision,cues FROM caption_edits WHERE project_id=? AND sequence_id=? AND key=? AND asset_id=?',id,seq.id,key,saved.asset_id):null;
    return row?{revision:row.revision,cues:JSON.parse(row.cues)}:null;
  }
  /** The captions of a recording where its words are really said. Recordings made before that was known keep a guess, which can be seconds off. */
  const spokenCaptions=saved=>{const {captions=[],words}=JSON.parse(saved.metadata),cues=retimeCues(captions,words??[]);return {captions,words,cues,late:cues.some((c,i)=>Math.abs(c.start-captions[i].start)>.3)};};
  function captionRows(id,loaded){
    return audioRows(id,loaded,{}).filter(({seq})=>seq.kind==='narration'||seq.kind==='dialogue').map(({seq,shot,key,saved})=>{
      const edit=captionEdit(id,seq,key,saved),mix=cueMix(id,seq,key,saved);
      const seconds=saved?(mix.trimEnd??saved.duration)-mix.trimStart:seq.end-seq.start;
      return {sequenceId:seq.id,shotId:shot.id,assetId:saved?.asset_id??null,revision:edit?.revision??0,edited:!!edit,estimated:!saved,...(saved&&!edit&&spokenCaptions(saved).late?{late:true}:{}),offset:seq.start,seconds,
        cues:edit?.cues??(saved?JSON.parse(saved.metadata).captions??[]:captionCues(seq.description||seq.name,seconds,[]))};
    });
  }
  const validCaptionStyle=style=>{
    const checks={enabled:v=>typeof v==='boolean',preset:v=>captionPresets.some(p=>p.id===v),size:v=>Object.hasOwn(captionSizes,v),mode:v=>captionModes.some(m=>m.id===v),highlight:v=>v===null||/^#[0-9a-f]{6}$/i.test(v),position:v=>v==='bottom'||v==='top'||(typeof v==='number'&&v>=0&&v<=1),
      color:v=>v===null||/^#[0-9a-f]{6}$/i.test(v),background:v=>v===null||(typeof v==='number'&&v>=0&&v<=1),outline:v=>v===null||typeof v==='boolean',shadow:v=>v===null||typeof v==='boolean'};
    return !!style&&typeof style==='object'&&!Array.isArray(style)&&Object.keys(style).length>0&&Object.entries(style).every(([k,v])=>Object.hasOwn(checks,k)&&checks[k](v));
  };
  function saveCaptionStyle(id,body){
    const {scope,targetId='',revision,style}=body??{};
    if(!['project','scene','shot'].includes(scope))throw err(400,'Apply captions to a shot, a scene or the project.');
    if(style!==null&&!validCaptionStyle(style))throw err(400,'Choose supported caption settings.');
    const {shots}=load(id);
    if(scope==='project'?targetId!=='':!shots.some(q=>(scope==='scene'?q.sceneId:q.id)===targetId))throw err(404,'That '+scope+' is not part of this project.');
    tx(()=>{
      const current=get('SELECT revision FROM caption_styles WHERE project_id=? AND scope=? AND target_id=?',id,scope,targetId)?.revision??0;
      if(revision!==current)throw err(409,'The caption style changed. Reload before saving.');
      if(style===null)run('DELETE FROM caption_styles WHERE project_id=? AND scope=? AND target_id=?',id,scope,targetId);
      else run('INSERT INTO caption_styles VALUES (?,?,?,?,?) ON CONFLICT(project_id,scope,target_id) DO UPDATE SET revision=excluded.revision,style=excluded.style',id,scope,targetId,current+1,JSON.stringify(style));
    });
    invalidate(id);publish();return {message:style===null?'Caption style reset to inherited.':'Caption style saved.'};
  }
  /** Puts captions where the voice says them, and gives every caption that flashes by enough time to be read. Saved as a correction, so each one can still be reset to its recording. */
  function fitCaptions(id){
    const loaded=load(id),styles=captionStyles(id),changed=[];let fixed=0,left=0,matched=0;
    if(loaded.config.captions!==false)for(const {seq,shot,key,saved} of audioRows(id,loaded,{})){
      if(!saved||!['narration','dialogue'].includes(seq.kind))continue;
      const look=resolveCaptionLook([...captionsOfStyle(renderingStyleOf(loaded)),...captionLevels(styles,shot)]);if(look.enabled===false)continue;
      const {cues,words,late}=spokenCaptions(saved),edit=captionEdit(id,seq,key,saved),mix=cueMix(id,seq,key,saved),seconds=(mix.trimEnd??saved.duration)-mix.trimStart;
      const fit=fitCues((edit?.cues??cues).filter(c=>c.start<seconds),seconds,look.mode??'sentence',words);left+=fit.left;
      const moved=late&&!edit;if(!fit.fixed&&!moved)continue;
      if(cueProblems(fit.cues,seconds).errors.length){left+=fit.fixed;continue;}
      fixed+=fit.fixed;if(moved)matched++;changed.push({seq,key,saved,revision:edit?.revision??0,cues:fit.cues});
    }
    if(!fixed&&!matched)throw err(409,left?'These captions have no time to spare around them. Open each one and shorten or join its text.':'No caption is too quick any more. Check again.');
    tx(()=>{for(const {seq,key,saved,revision,cues} of changed)storeCaptions(id,seq,key,saved,revision,cues);});
    invalidate(id);publish();return {fixed,left,matched,message:`${[matched&&`${matched} ${matched===1?'line’s captions follow':'lines’ captions follow'} the voice now.`,fixed&&`${fixed} ${fixed===1?'caption stays':'captions stay'} longer now.`].filter(Boolean).join(' ')}${left?` ${left} still ${left===1?'needs':'need'} a change by hand.`:''}`};
  }
  const storeCaptions=(id,seq,key,saved,revision,cues)=>run('INSERT INTO caption_edits VALUES (?,?,?,?,?,?) ON CONFLICT(project_id,sequence_id,key,asset_id) DO UPDATE SET revision=excluded.revision,cues=excluded.cues',
    id,seq.id,key,saved.asset_id,revision+1,JSON.stringify(cues.map(c=>({start:c.start,end:c.end,text:c.text.trim()}))));
  function saveCaptionCues(id,body){
    const {sequenceId,assetId,revision,cues}=body??{};
    if(typeof sequenceId!=='string'||!sequenceId||typeof assetId!=='string')throw err(400,'Choose the recording whose captions you are correcting.');
    const row=audioRows(id,load(id),{sequenceId})[0];
    if(!row||!['narration','dialogue'].includes(row.seq.kind)||row.saved?.asset_id!==assetId)throw err(409,'The recording changed. Reload before correcting its captions.');
    if(cues!==null){
      if(!Array.isArray(cues)||!cues.length||cues.length>40||!cues.every(c=>c&&typeof c.text==='string'&&!c.text.includes('\0')&&Number.isFinite(c.start)&&Number.isFinite(c.end)))throw err(400,'Supply 1 to 40 captions with a start, an end and text.');
      const mix=cueMix(id,row.seq,row.key,row.saved);
      const problem=cueProblems(cues,(mix.trimEnd??row.saved.duration)-mix.trimStart).errors[0];
      if(problem)throw err(400,problem);
    }
    tx(()=>{
      const current=captionEdit(id,row.seq,row.key,row.saved)?.revision??0;
      if(revision!==current)throw err(409,'These captions changed. Reload before saving.');
      if(cues===null)run('DELETE FROM caption_edits WHERE project_id=? AND sequence_id=? AND key=? AND asset_id=?',id,sequenceId,row.key,assetId);
      else storeCaptions(id,row.seq,row.key,row.saved,current,cues);
    });
    invalidate(id);publish();return {message:cues===null?'Captions reset to the recording.':'Captions saved.'};
  }
  return {captionStyles,captionLevels,captionEdit,captionRows,saveCaptionStyle,fitCaptions,saveCaptionCues};
}
