import {randomUUID} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';

export const messageLimit=4000;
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
  `);
  const found=id=>{
    const row=get('SELECT * FROM discovery_conversations WHERE id=?',id);
    if(!row)throw new DiscoveryError(404,'Conversation not found.');
    return row;
  };
  const sent=key=>get('SELECT id,conversation_id FROM discovery_messages WHERE client_key=?',key);
  const append=(conversation,text,key,now)=>{
    const id=randomUUID();
    run(`INSERT INTO discovery_messages(id,conversation_id,seq,role,content,client_key,created)
      VALUES (?,?,(SELECT coalesce(max(seq),0)+1 FROM discovery_messages WHERE conversation_id=?),'user',?,?,?)`,
      id,conversation,conversation,text,key,now);
    run('UPDATE discovery_conversations SET updated=? WHERE id=?',now,conversation);
    return id;
  };
  return {
    /** Newest first. A search matches the title or any message, as plain text. */
    list(query=''){
      const words=String(query).trim().slice(0,200);
      return all(`SELECT c.id,c.title,c.created,c.updated FROM discovery_conversations c
        WHERE ?1='' OR instr(lower(c.title),lower(?1))>0
          OR EXISTS(SELECT 1 FROM discovery_messages m WHERE m.conversation_id=c.id AND instr(lower(m.content),lower(?1))>0)
        ORDER BY c.updated DESC,c.rowid DESC`,words);
    },
    read(id){
      return {...found(id),messages:all('SELECT id,role,content,created FROM discovery_messages WHERE conversation_id=? ORDER BY seq',id)};
    },
    /** A conversation exists only once it has a first message. */
    start(body){
      const text=messageText(body.text),key=clientKey(body.clientKey),before=sent(key);
      if(before)return {id:before.conversation_id,created:false};
      const id=randomUUID(),now=Date.now();
      tx(()=>{
        run('INSERT INTO discovery_conversations VALUES (?,?,?,?)',id,firstLine(text),now,now);
        append(id,text,key,now);
      });
      return {id,created:true};
    },
    say(id,body){
      found(id);
      const text=messageText(body.text),key=clientKey(body.clientKey),before=sent(key);
      if(before)return {id:before.id,created:false};
      return {id:tx(()=>append(id,text,key,Date.now())),created:true};
    },
    rename(id,body){
      found(id);
      run('UPDATE discovery_conversations SET title=? WHERE id=?',titleText(body.title),id);
      return {id};
    },
    remove(id){
      found(id);
      tx(()=>{
        run('DELETE FROM discovery_messages WHERE conversation_id=?',id);
        run('DELETE FROM discovery_conversations WHERE id=?',id);
      });
      return {id};
    },
  };
}
