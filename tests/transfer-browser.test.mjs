import test from 'node:test';import assert from 'node:assert/strict';
import {captureTransferBrowser,applyTransferBrowser} from '../app/shared/transfer-browser.ts';
function storage(initial){const values=new Map(Object.entries(initial));return {get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};}
test('browser capture excludes unrelated keys and matching preference import preserves other projects',()=>{
 const s=storage({'wanderer.appearance':'dark','wanderer.titles.a':'old-a','wanderer.titles.b':'keep-b',password:'secret'});assert.equal(captureTransferBrowser(s).password,undefined);
 applyTransferBrowser(s,{'wanderer.titles.a':'new-a'},true);assert.equal(s.getItem('wanderer.titles.a'),'new-a');assert.equal(s.getItem('wanderer.titles.b'),'keep-b');assert.equal(s.getItem('wanderer.appearance'),'dark');
 applyTransferBrowser(s,{'wanderer.titles.a':'not-overwrite'},false);assert.equal(s.getItem('wanderer.titles.a'),'new-a');
});
test('full browser restore retains a safety copy and rolls back writes after storage failure',()=>{
 const s=storage({'wanderer.appearance':'old'});applyTransferBrowser(s,{'wanderer.appearance':'new'},false,true);assert.equal(JSON.parse(s.getItem('wanderhub.restore.browserSafety'))['wanderer.appearance'],'old');
 const set=s.setItem;s.setItem=(k,v)=>{if(v==='fail')throw Error('quota');return set(k,v);};assert.throws(()=>applyTransferBrowser(s,{'wanderer.appearance':'fail'},true,true),/recovered/);assert.equal(s.getItem('wanderer.appearance'),'new');
});
