/** The teaser: one shot of the finished video that plays first, before the title. It is a copy, so nothing is drawn, recorded or approved again. */
const LAST=.75,longest=10;

/** Shots an AI may choose from: a moment of 2 to 8 seconds, not the opening itself and not from the part that gives the ending away. */
export function teaserChoices(shots){
  const total=shots.reduce((n,q)=>n+q.seconds,0);let at=0;
  return shots.filter((q,i)=>{at+=q.seconds;return i>0&&q.seconds>=2&&q.seconds<=8&&at<=total*LAST+1e-6;});
}
/** The shot as it plays at the start: under its own name, with no scene, and without a transition from a shot that is not there. */
export function teaserOf(shot){
  const {stick}=shot;
  return {...shot,id:'teaser',sceneId:null,teaser:true,...(stick?{stick:{...stick,previous:undefined,stage:{...stick.stage,transition:'Cut'}}}:{})};
}

export function createTeasers({store,err}){
  const {get,run}=store;
  // A row without a shot means a person turned the teaser off.
  store.exec(`CREATE TABLE IF NOT EXISTS project_teasers(project_id TEXT PRIMARY KEY REFERENCES projects(id), shot_id TEXT, reason TEXT NOT NULL, picked TEXT NOT NULL CHECK(picked IN ('ai','person')), updated INTEGER NOT NULL)`);
  const row=id=>get('SELECT * FROM project_teasers WHERE project_id=?',id);
  return {
    chosen:id=>row(id)?.shot_id??null,
    /** Null when there is none, or when its shot is no longer in the plan. */
    first(id,shots){const chosen=row(id)?.shot_id,shot=chosen&&shots.find(q=>q.id===chosen);return shot?teaserOf(shot):null;},
    view(id,shots){
      const r=row(id),shot=r?.shot_id?shots.find(q=>q.id===r.shot_id):null;
      return {shotId:shot?.id??null,reason:shot?r.reason:'',picked:shot?r.picked:null,off:!!r&&!r.shot_id,gone:!!r?.shot_id&&!shot,
        choices:shots.filter(q=>q.seconds<=longest).map(q=>q.id),offered:teaserChoices(shots).map(q=>q.id)};
    },
    save(id,shots,{shotId,reason='',picked}){
      if(shotId!==null&&!shots.some(q=>q.id===shotId&&q.seconds<=longest))throw err(400,`Choose a shot of up to ${longest} seconds.`);
      run('INSERT OR REPLACE INTO project_teasers VALUES (?,?,?,?,?)',id,shotId,reason,picked,Date.now());
    },
  };
}
