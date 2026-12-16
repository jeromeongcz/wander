// Copy Discovery Prompt and Import AI Response: the way to use an assistant outside this app. Nothing here calls a provider.
import {discoveryModes} from '../../shared/discovery.ts';
import {clientKey,DiscoveryError,firstLine} from './conversations.mjs';
import {externalPrompt,readReply} from './replies.mjs';

export const importLimit=60_000;

export function createOutside({store,conversations}){
  return {
    prompt(body){
      const mode=body.mode??'auto';
      if(!discoveryModes.includes(mode))throw new DiscoveryError(400,'Choose a supported mode.');
      if(body.conversationId)conversations.found(body.conversationId);
      return {prompt:externalPrompt(body.conversationId?conversations.messages(body.conversationId):[],mode,body.conversationId?conversations.settings(body.conversationId):null)};
    },
    /** Checks a pasted answer. It is saved only when `apply` is true, after the user has seen what will be kept. */
    bring(body){
      const {text}=body;
      if(typeof text!=='string'||!text.trim())throw new DiscoveryError(400,'Paste the answer first.');
      if(text.length>importLimit)throw new DiscoveryError(400,`Paste at most ${importLimit.toLocaleString('en-US')} characters.`);
      const reply=readReply(text,{outside:true});
      if(body.apply!==true)return {preview:reply};
      const key=clientKey(body.clientKey),before=conversations.sent(key);
      if(before)return {id:before.conversation_id,created:false};
      if(body.conversationId)conversations.found(body.conversationId);
      const now=Date.now();
      const id=store.tx(()=>{
        const made=body.conversationId??conversations.create(firstLine(reply.cards[0]?.title??reply.reply)||'Imported ideas',now);
        conversations.addReply(made,reply,{origin:'imported',key,now});
        return made;
      });
      return {id,created:true};
    },
  };
}
