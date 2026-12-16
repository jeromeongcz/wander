import {randomUUID} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {publicConfig} from './intelligent.mjs';

export const messageLimit=4000;
export {firstLine,clientKey};
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class DiscoveryError extends Error{constructor(status,message){super(message);this.status=status;}}
const bad=message=>new DiscoveryError(400,message);

function messageText(value){
  if(typeof value!=='string'||!value.trim()||value.includes('\0'))throw bad('Write something first.');
  const text=value.replace(/\r\n?/g,'\n').trim();
  if(text.length>messageLimit)throw bad(`Keep one message under ${messageLimit.toLocaleString('en-US')} characters.`);
  return text;
}
function clientKey(value){
  if(typeof value!=='string'||!uuidPattern.test(value))throw bad('This message has no valid key. Reload and send it again.');
  return value;
}
function titleText(value){
  if(typeof value!=='string'||!value.trim()||value.length>100||/[\x00-\x1f]/.test(value))throw bad('Enter a title (1–100 characters).');
  return value.trim();
}
const firstLine=text=>text.split('\n')[0].trim().slice(0,80);

/**
 * Story Discovery conversations. They belong to no project: these tables hold no reference to projects, scenes or assets,
 * so deleting a project can never take a conversation with it. The tables are additive and the schema version is left alone.
 */
export async function createDiscovery({store,dir}){
  const {get,all,run,tx}=store;
  const present=get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='discovery_conversations'");
  if(!present&&get('SELECT 1 FROM projects LIMIT 1')){
    const folder=join(dir,'db-backups');
    await mkdir(folder,{recursive:true,mode:0o700});
    await store.backup(join(folder,'before-story-discovery-'+randomUUID()+'.sqlite'));
  }
  store.exec(`
    CREATE TABLE IF NOT EXISTS discovery_conversations(
      id TEXT PRIMARY KEY, title TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS discovery_messages(
      id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES discovery_conversations(id),
      seq INTEGER NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL,
      client_key TEXT UNIQUE, created INTEGER NOT NULL, UNIQUE(conversation_id,seq)
    );
    CREATE TABLE IF NOT EXISTS discovery_revisions(
      id TEXT PRIMARY KEY, idea_id TEXT NOT NULL, parent_id TEXT, conversation_id TEXT NOT NULL REFERENCES discovery_conversations(id),
      message_id TEXT NOT NULL REFERENCES discovery_messages(id), number INTEGER NOT NULL, card TEXT NOT NULL, created INTEGER NOT NULL,
      UNIQUE(conversation_id,number)
    );
    CREATE TABLE IF NOT EXISTS discovery_jobs(
      id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES discovery_conversations(id), message_id TEXT NOT NULL,
      state TEXT NOT NULL, stage TEXT NOT NULL, route TEXT NOT NULL, mode TEXT NOT NULL, result TEXT, result_meta TEXT,
      detail TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_discovery_job ON discovery_jobs(state) WHERE state='running';
    CREATE TABLE IF NOT EXISTS discovery_saved(
      id TEXT PRIMARY KEY, idea_id TEXT NOT NULL, revision_id TEXT NOT NULL UNIQUE, conversation_id TEXT NOT NULL,
      card TEXT NOT NULL, edited INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS discovery_notices(
      id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES discovery_jobs(id),
      title TEXT NOT NULL, detail TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0
    );
  `);
  // Columns added after the first version of these tables.
  for(const [table,column,type] of [['discovery_conversations','confirmed_route',"TEXT NOT NULL DEFAULT ''"],
    ['discovery_conversations','intelligent','TEXT'],['discovery_messages','origin',"TEXT NOT NULL DEFAULT 'user'"],['discovery_messages','note',"TEXT NOT NULL DEFAULT ''"],
    ['discovery_messages','route','TEXT'],['discovery_messages','usage','TEXT'],['discovery_messages','refine','INTEGER'],['discovery_messages','research','TEXT']])
    if(!all(`PRAGMA table_info(${table})`).some(c=>c.name===column))store.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  const found=id=>{
    const row=get('SELECT * FROM discovery_conversations WHERE id=?',id);
    if(!row)throw new DiscoveryError(404,'Conversation not found.');
    return row;
  };
  const sent=key=>get('SELECT id,conversation_id FROM discovery_messages WHERE client_key=?',key);
  const append=(conversation,text,key,now,{role='user',origin='user',note='',route=null,usage=null,refine=null,research=null}={})=>{
    const id=randomUUID();
    run(`INSERT INTO discovery_messages(id,conversation_id,seq,role,content,client_key,created,origin,note,route,usage,refine,research)
      VALUES (?,?,(SELECT coalesce(max(seq),0)+1 FROM discovery_messages WHERE conversation_id=?),?,?,?,?,?,?,?,?,?,?)`,
      id,conversation,conversation,role,text,key,now,origin,note,route&&JSON.stringify(route),usage&&JSON.stringify(usage),refine,research&&JSON.stringify(research));
    run('UPDATE discovery_conversations SET updated=? WHERE id=?',now,conversation);
    return id;
  };
  const create=(title,now)=>{
    const id=randomUUID();
    run('INSERT INTO discovery_conversations(id,title,created,updated) VALUES (?,?,?,?)',id,title,now,now);
    return id;
  };
  const messages=id=>{
    const revisions=all('SELECT * FROM discovery_revisions WHERE conversation_id=? ORDER BY number',id);
    const numbers=new Map(revisions.map(r=>[r.id,r.number]));
    const saved=new Map(all('SELECT id,revision_id,edited FROM discovery_saved WHERE conversation_id=?',id).map(s=>[s.revision_id,s]));
    return all('SELECT id,role,content,created,origin,note,route,usage,refine,research FROM discovery_messages WHERE conversation_id=? ORDER BY seq',id).map(m=>({...m,
      route:m.route&&JSON.parse(m.route),usage:m.usage&&JSON.parse(m.usage),research:m.research&&JSON.parse(m.research),
      cards:revisions.filter(r=>r.message_id===m.id).map(r=>({sources:[],sourcesChecked:false,...JSON.parse(r.card),id:r.id,ideaId:r.idea_id,number:r.number,revisesNumber:numbers.get(r.parent_id)??null,
        savedId:saved.get(r.id)?.id??null,savedEdited:!!saved.get(r.id)?.edited}))}));
  };
  /** An answer and its cards. A card that revises an earlier one joins that idea as a new version; nothing is overwritten. */
  const settings=id=>{const value=get('SELECT intelligent FROM discovery_conversations WHERE id=?',id)?.intelligent;return value?JSON.parse(value):null;};
  /** A new version of a full story keeps whatever the answer left out: an omission is never a deletion. */
  const keep=(card,parent)=>{
    const before=JSON.parse(parent.card);
    if(!before.story)return card;
    const story=Object.fromEntries(Object.entries(before.story).map(([key,value])=>[key,card.story?.[key]||value]));
    return {...card,hook:card.hook||before.hook,details:card.details||before.details,genre:card.genre||before.genre,durationSeconds:card.durationSeconds||before.durationSeconds,story};
  };
  const addReply=(conversation,{reply,cards,note,research=null},{origin,route=null,usage=null,key=null,ideaId=null,now=Date.now()})=>{
    // An answer to "refine #n" with one card is a new version of #n, whether or not the answer says so.
    const asked=get('SELECT role,refine FROM discovery_messages WHERE conversation_id=? ORDER BY seq DESC LIMIT 1',conversation);
    if(origin!=='saved'&&asked?.role==='user'&&asked.refine&&cards.length===1&&!cards[0].revises)cards=[{...cards[0],revises:asked.refine}];
    const message=append(conversation,reply,key,now,{role:'assistant',origin,note,route,usage,research});
    let number=get('SELECT coalesce(max(number),0) AS n FROM discovery_revisions WHERE conversation_id=?',conversation).n;
    for(const {revises,...card} of cards){
      const parent=revises?get('SELECT id,idea_id,card FROM discovery_revisions WHERE conversation_id=? AND number=?',conversation,revises):null;
      run('INSERT INTO discovery_revisions VALUES (?,?,?,?,?,?,?,?)',randomUUID(),parent?.idea_id??ideaId??randomUUID(),parent?.id??null,conversation,message,++number,JSON.stringify(parent&&origin!=='restored'&&origin!=='saved'?keep(card,parent):card),now);
    }
    return message;
  };
  return {
    found,create,messages,addReply,sent,settings,
    /** Intelligent Discovery: a new conversation that remembers its settings and starts with them as the first message. */
    startIntelligent(config,text,title,body){
      const key=clientKey(body.clientKey),before=sent(key);
      if(before)return {id:before.conversation_id,created:false};
      const now=Date.now();
      const id=tx(()=>{const made=create(title,now);run('UPDATE discovery_conversations SET intelligent=? WHERE id=?',JSON.stringify(config),made);append(made,text,key,now);return made;});
      return {id,created:true};
    },
    /** An earlier version of a story, brought back as its newest version. The versions in between stay. */
    restore(id,revisionId){
      found(id);
      const row=get('SELECT * FROM discovery_revisions WHERE id=? AND conversation_id=?',String(revisionId??''),id);
      if(!row)throw new DiscoveryError(404,'That version is not in this conversation.');
      if(get("SELECT 1 FROM discovery_jobs WHERE conversation_id=? AND state='running'",id))throw new DiscoveryError(409,'A reply is being written. Wait for it or cancel it first.');
      const latest=get('SELECT number FROM discovery_revisions WHERE conversation_id=? AND idea_id=? ORDER BY number DESC LIMIT 1',id,row.idea_id).number;
      if(latest===row.number)throw new DiscoveryError(409,'That is already the newest version.');
      tx(()=>addReply(id,{reply:`Version #${row.number}, restored.`,cards:[{...JSON.parse(row.card),revises:latest}],note:''},{origin:'restored'}));
      return {id};
    },
    /** Newest first. A search matches the title, any message or any card, as plain text. */
    list(query=''){
      const words=String(query).trim().slice(0,200);
      return all(`SELECT c.id,c.title,c.created,c.updated FROM discovery_conversations c
        WHERE ?1='' OR instr(lower(c.title),lower(?1))>0
          OR EXISTS(SELECT 1 FROM discovery_messages m WHERE m.conversation_id=c.id AND instr(lower(m.content),lower(?1))>0)
          OR EXISTS(SELECT 1 FROM discovery_revisions r,json_each(r.card) f WHERE r.conversation_id=c.id AND instr(lower(f.value),lower(?1))>0)
        ORDER BY c.updated DESC,c.rowid DESC`,words);
    },
    read(id){
      const {confirmed_route:confirmedRoute,intelligent,...row}=found(id);
      const job=get('SELECT id,message_id AS messageId,state,stage,detail FROM discovery_jobs WHERE conversation_id=? ORDER BY created DESC,rowid DESC LIMIT 1',id)??null;
      return {...row,confirmedRoute,intelligent:intelligent?publicConfig(JSON.parse(intelligent)):null,messages:messages(id),job};
    },
    /** A conversation exists only once it has a first message. */
    start(body){
      const text=messageText(body.text),key=clientKey(body.clientKey),before=sent(key);
      if(before)return {id:before.conversation_id,created:false};
      const now=Date.now();
      const id=tx(()=>{const made=create(firstLine(text),now);append(made,text,key,now);return made;});
      return {id,created:true};
    },
    say(id,body){
      found(id);
      const text=messageText(body.text),key=clientKey(body.clientKey),before=sent(key);
      if(before)return {id:before.id,created:false};
      const refine=body.refine??null;
      if(refine!==null&&!(Number.isInteger(refine)&&get('SELECT 1 FROM discovery_revisions WHERE conversation_id=? AND number=?',id,refine)))
        throw bad('That story card is not in this conversation.');
      return {id:tx(()=>append(id,text,key,Date.now(),{refine})),created:true};
    },
    rename(id,body){
      found(id);
      run('UPDATE discovery_conversations SET title=? WHERE id=?',titleText(body.title),id);
      return {id};
    },
    remove(id){
      found(id);
      if(get("SELECT 1 FROM discovery_jobs WHERE conversation_id=? AND state='running'",id))throw new DiscoveryError(409,'A reply is being written. Cancel it before deleting this conversation.');
      tx(()=>{
        run('DELETE FROM discovery_notices WHERE job_id IN (SELECT id FROM discovery_jobs WHERE conversation_id=?)',id);
        run('DELETE FROM discovery_jobs WHERE conversation_id=?',id);
        run('DELETE FROM discovery_revisions WHERE conversation_id=?',id);
        run('DELETE FROM discovery_messages WHERE conversation_id=?',id);
        run('DELETE FROM discovery_conversations WHERE id=?',id);
      });
      return {id};
    },
  };
}
