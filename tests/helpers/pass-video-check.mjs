import assert from 'node:assert/strict';
import {findingKey,shotSigns,videoFindings} from '../../app/shared/video-check.ts';

/** Check video as a person who wants everything as it is: a whole video is not exported without it. `call` answers {status,body}. */
export async function passVideoCheck(call,id){
  const {body:sheet}=await call(`/projects/${id}/sequences`),path=`/projects/${id}/video-check`;
  for(const body of [{kept:videoFindings(sheet,{}).map(findingKey)},{passed:[...shotSigns(sheet).values()].join()}]){const r=await call(path,body);assert.equal(r.status,200,JSON.stringify(r.body));}
}
