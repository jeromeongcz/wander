// The names Facebook uses for its numbers. Meta renames and removes them, so they are only here.
const first=(m,...names)=>{for(const n of names)if(m[n]!=null)return m[n];return null;};
const count=v=>typeof v==='number'&&Number.isFinite(v)?v:null,sum=v=>v&&typeof v==='object'?Object.values(v).reduce((n,x)=>n+(Number(x)||0),0):count(v);
const videoNames=['total_video_views','total_video_avg_time_watched','total_video_retention_graph','total_video_reactions_by_type_total','total_video_stories_by_action_type',
  'blue_reels_play_count','fb_reels_total_plays','post_video_avg_time_watched','post_video_retention_graph','post_video_likes_by_reaction_type','post_video_social_actions'];
const pageNames=['page_media_view','page_total_media_view_unique','page_post_engagements'];
const curve=raw=>{
  if(!raw||typeof raw!=='object')return null;
  const points=Object.entries(raw).map(([k,v])=>[Number(k),Number(v)]).filter(([k,v])=>Number.isFinite(k)&&Number.isFinite(v)).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  return points.length>1?points.map(v=>Math.max(0,Math.min(1,v>1.5?v/100:v))):null;
};
export function createMetrics(graph){
  // Which names a kind of video does not have is learned once per run, so one refused name does not cost a request each time.
  const refused=new Map();
  async function read(path,names,token,params={},group='page'){
    const out={},known=refused.get(group)??new Set();refused.set(group,known);
    const take=r=>{for(const d of r.data??[]){const v=d.values?.at(-1)?.value;if(v!==undefined)out[d.name]=v;}};
    const list=names.filter(n=>!known.has(n));if(!list.length)return out;
    try{take(await graph.call(path,{token,params:{...params,metric:list.join(',')}}));}
    catch(e){
      if(e.kind!=='rejected')throw e;
      for(const metric of list)try{take(await graph.call(path,{token,params:{...params,metric}}));}catch(e2){if(e2.kind!=='rejected')throw e2;if(e2.code===100)known.add(metric);}
    }
    return out;
  }
  return {
    /** Null means Facebook gave no number. It is never shown as zero. */
    async video(id,token,{comments=null,reactions=null,reel=false}={}){
      const views=m=>count(first(m,'total_video_views','fb_reels_total_plays','blue_reels_play_count'));let m=await read(id+'/video_insights',videoNames,token,{},reel?'reel':'video');
      // A Reel that was posted elsewhere looks like any video and may have taught the wrong names. A video without views is asked by itself.
      if(views(m)===null)m={...m,...await read(id+'/video_insights',videoNames,token,{},id)};
      const actions=first(m,'total_video_stories_by_action_type','post_video_social_actions'),ms=count(first(m,'total_video_avg_time_watched','post_video_avg_time_watched'));
      return {views:views(m),avgSeconds:ms===null?null:ms/1000,retention:curve(first(m,'total_video_retention_graph','post_video_retention_graph')),
        reactions:reactions??sum(first(m,'total_video_reactions_by_type_total','post_video_likes_by_reaction_type')),comments:comments??count(actions?.comment??actions?.COMMENT),shares:actions&&typeof actions==='object'?count(actions.share??actions.SHARE)??0:null};
    },
    async page(id,token){
      const m=await read(id+'/insights',pageNames,token,{period:'days_28'});
      return {views:count(m.page_media_view),reach:count(m.page_total_media_view_unique),engagements:count(m.page_post_engagements)};
    },
  };
}
