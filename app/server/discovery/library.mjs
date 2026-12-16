// Saved Stories. Each keeps its own copy of the card and no foreign key, so it outlives its conversation and any project.
import {randomUUID} from 'node:crypto';
import {storyTypes} from '../../shared/discovery.ts';
import {DiscoveryError,firstLine} from './conversations.mjs';
import {readCard} from './replies.mjs';

const missing=()=>new DiscoveryError(404,'Saved story not found.');
const cardOnly=card=>{const {revises,...kept}=card;return kept;};

export function createLibrary({store,conversations}){
  const {get,all,run,tx}=store;
  const found=id=>{const row=get('SELECT * FROM discovery_saved WHERE id=?',id);if(!row)throw missing();return row;};
  const exists=id=>!!get('SELECT 1 FROM discovery_conversations WHERE id=?',id);
  return {
    list({q='',genre='',type=''}={}){
      const words=q.trim().slice(0,200).toLowerCase();
      const saved=all('SELECT * FROM discovery_saved ORDER BY created DESC,rowid DESC').map(row=>({id:row.id,card:{sources:[],sourcesChecked:false,...JSON.parse(row.card)},edited:!!row.edited,created:row.created,
        conversationId:exists(row.conversation_id)?row.conversation_id:null}));
      return {
        genres:[...new Set(saved.map(s=>s.card.genre).filter(Boolean))].sort(),
        stories:saved.filter(({card})=>(!genre||card.genre===genre)&&(!type||card.type===type)
          &&(!words||Object.values(card).filter(v=>typeof v!=='object').some(v=>String(v).toLowerCase().includes(words)))),
      };
    },
    save(body){
      const row=get('SELECT * FROM discovery_revisions WHERE id=?',String(body.revisionId??''));
      if(!row)throw new DiscoveryError(404,'That story card no longer exists.');
      const before=get('SELECT id FROM discovery_saved WHERE revision_id=?',row.id);
      if(before)return {id:before.id,created:false};
      const id=randomUUID(),now=Date.now();
      run('INSERT INTO discovery_saved(id,idea_id,revision_id,conversation_id,card,edited,created,updated) VALUES (?,?,?,?,?,0,?,?)',
        id,row.idea_id,row.id,row.conversation_id,row.card,now,now);
      return {id,created:true};
    },
    /** Changes the saved copy only. The conversation it came from keeps what was written there. */
    edit(id,body){
      const {sources=[],sourcesChecked=false,story}=JSON.parse(found(id).card);
      // The form edits the main fields; the rest of a full story stays as it was.
      const card=readCard(story?{...body,story}:body);
      if(!card)throw new DiscoveryError(400,`A story needs a title, a premise and a type (${storyTypes.join(', ')}).`);
      run('UPDATE discovery_saved SET card=?,edited=1,updated=? WHERE id=?',JSON.stringify({...cardOnly(card),sources,sourcesChecked}),Date.now(),id);
      return {id};
    },
    remove(id){found(id);run('DELETE FROM discovery_saved WHERE id=?',id);return {id};},
    /**
     * Where to carry on with a saved story: its conversation if the card is still there unchanged, otherwise the saved copy
     * is added as a new version of the same idea, in the old conversation or a new one. No AI request.
     */
    refine(id){
      const row=found(id),open=exists(row.conversation_id);
      const source=open?get('SELECT number FROM discovery_revisions WHERE id=?',row.revision_id):null;
      if(source&&!row.edited)return {conversationId:row.conversation_id,number:source.number};
      if(open&&get("SELECT 1 FROM discovery_jobs WHERE conversation_id=? AND state='running'",row.conversation_id))
        throw new DiscoveryError(409,'A reply is being written there. Wait for it or cancel it first.');
      const card=JSON.parse(row.card),now=Date.now();
      return tx(()=>{
        const conversation=open?row.conversation_id:conversations.create(firstLine(card.title),now);
        const message=conversations.addReply(conversation,{reply:'Saved story, brought back to keep refining.',cards:[{...card,revises:source?.number??0}],note:''},
          {origin:'saved',ideaId:row.idea_id,now});
        const revision=get('SELECT id,number FROM discovery_revisions WHERE message_id=?',message);
        run('UPDATE discovery_saved SET conversation_id=?,revision_id=?,edited=0,updated=? WHERE id=?',conversation,revision.id,now,id);
        return {conversationId:conversation,number:revision.number};
      });
    },
  };
}
