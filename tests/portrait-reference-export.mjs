// Run explicitly with node tests/portrait-reference-export.mjs <output directory>.
import {mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {peopleOf} from '../app/shared/stick/hints.mjs';
import {renderNative} from '../app/server/export/native.mjs';

const dir=resolve(process.argv[2]??'portrait-reference-output');
await mkdir(join(dir,'media'),{recursive:true});
const cast=[{name:'Tatay Ruben',identity:{id:'r',fields:{Age:'55',Hair:'gray hair',Clothing:'blue shirt'}}},
  {name:'Lia',identity:{id:'l',fields:{Age:'20',Hair:'long black hair',Clothing:'yellow blouse'}}}];
const designs={characters:[],models:[{id:'family',name:'Family photo',shapes:[
  {type:'rect',color:'#735432',points:[-1,0,1,2],width:.02,glow:false}]}],movements:[],effects:[],
  cast:['r','l'],people:peopleOf('Cinematic Cartoon',cast),portraits:{family:['r','l']}};
const sequence={id:'shot',seconds:4,start:0,end:4,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:4},
  stick:{style:'Cinematic Cartoon',designs,speech:[],stage:{environment:'stage',camera:'static',effect:'none',actors:[],actions:[],props:[],
    objects:[{id:'p',model:'family',x:0,y:0,scale:1,face:1}]}}};
const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},
  scenes:[{sceneId:'scene',seconds:4,sequence}]},{dir:join(dir,'render'),media:join(dir,'media'),signal:new AbortController().signal,progress:()=>{}});
console.log(JSON.stringify({destination:result.destination,frames:result.frames}));
