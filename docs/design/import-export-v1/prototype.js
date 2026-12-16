const icons={
film:'<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 3v18M16 3v18M4 8h4m8 0h4M4 16h4m8 0h4"/>',
book:'<path d="M12 5c-4-3-8-2-10-1v15c3-1 6-1 10 1 4-2 7-2 10-1V4c-2-1-6-2-10 1Z"/><path d="M12 5v15"/>',
database:'<ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v13c0 4 14 4 14 0V5M5 11c0 4 14 4 14 0"/>',
history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-5v6l3 2"/>',
check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const sample={
projects:[['p1','The Village Without Children','Video Project'],['p2','The Empty Bus','Video Project'],['p3','The Last Light','Video Project'],['p4','The Last Ember','Video Project']],
discovery:[['d1','The Empty Bus','Saved Story'],['d2','Village story research','Conversation and research'],['d3','Mountain folklore','Story DNA and reference media'],['d4','The Last Light','Saved Story']],
workspace:[['w1','Video Projects','Projects, scenes and production progress'],['w2','Story Discovery','Stories, conversations, research and Story DNA'],['w3','Audio Production','Voices, recordings, consent and narration history'],['w4','Asset Library','Shared and retained artwork, video and audio'],['w5','Series','Series Bibles, episodes and canon'],['w6','Settings and History','Preferences, drafts, jobs and version history']]
};
const names={projects:['Projects','projects','film'],discovery:['Stories','stories','book'],workspace:['Backup','workspace modules','database']};
const dialog=document.getElementById('scope-dialog'), search=document.getElementById('search'), all=document.getElementById('select-all'), list=document.getElementById('record-list'), confirm=document.querySelector('.confirm'), feedback=document.getElementById('feedback');
let context='projects',operation='export',selection=new Set(),scope='specific',opener=null;
function rows(){return sample[context].filter(row=>row[1].toLowerCase().includes(search.value.toLowerCase()));}
function render(){
 const noun=names[context][0],verb=operation==='export'?'Export':'Import';
 document.querySelector('.selection').hidden=scope==='all';
 document.getElementById('selected-count').textContent=selection.size+' of '+sample[context].length+' selected';
 list.replaceChildren();
 for(const [id,title,type] of rows()){
  const label=document.createElement('label');label.className='record';
  const check=document.createElement('input');check.type='checkbox';check.id='choice-'+id;check.checked=selection.has(id);check.setAttribute('aria-label',title);
  check.addEventListener('change',()=>{check.checked?selection.add(id):selection.delete(id);render();document.getElementById('choice-'+id)?.focus();});
  const thumb=document.createElement('span');thumb.className='thumb';thumb.innerHTML=icon(names[context][2]);thumb.setAttribute('aria-hidden','true');
  const text=document.createElement('span');text.className='record-text';const strong=document.createElement('strong');strong.textContent=title;const small=document.createElement('small');small.textContent=type;text.append(strong,small);label.append(check,thumb,text);list.append(label);
 }
 const filtered=rows();all.setAttribute('aria-label',search.value?'Select all matching search results':'Select All');all.checked=filtered.length>0&&filtered.every(row=>selection.has(row[0]));all.indeterminate=!all.checked&&filtered.some(row=>selection.has(row[0]));all.disabled=!filtered.length;
 document.getElementById('empty').hidden=filtered.length>0;
 const count=scope==='all'?sample[context].length:selection.size;
 confirm.disabled=count===0;
 confirm.textContent=context==='workspace'?verb+' '+(scope==='all'?'Complete Backup':count+' Modules'):verb+' '+(scope==='all'?'All':count)+' '+noun;
}
function open(value,trigger){
 [context,operation]=value.split(':');opener=trigger??null;scope='specific';selection=new Set(sample[context].slice(0,2).map(row=>row[0]));search.value='';
 const verb=operation==='export'?'Export':'Import',noun=names[context][0];
 document.getElementById('dialog-title').textContent=verb+' '+noun;
 document.getElementById('dialog-description').textContent=operation==='import'?'Choose the '+names[context][1]+' you want to import from the sample package.':'Choose the '+names[context][1]+' you want to export.';
 document.getElementById('all-label').textContent=verb+' All';
 document.getElementById('all-description').textContent=context==='workspace'?'Include your entire WanderHub workspace.':'Include all '+names[context][1]+' and associated assets.';
 document.getElementById('specific-description').textContent='Choose individual '+names[context][1]+' to '+operation+'.';
 search.placeholder='Search '+(context==='workspace'?'modules':names[context][1])+'…';
 document.querySelector('label[for=search]').textContent='Search '+names[context][1];
 document.querySelector('input[value=specific]').checked=true;
 feedback.textContent=operation==='import'?'Interactive design reference. Showing a sample package; no file is uploaded.':'Interactive design reference.';
 render();dialog.showModal();
}
document.querySelectorAll('[data-open]').forEach(button=>button.onclick=()=>open(button.dataset.open,button));
document.querySelector('.close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>opener?.focus());
search.addEventListener('input',()=>render());
document.querySelectorAll('input[name=scope]').forEach(radio=>radio.onchange=()=>{scope=radio.value;render();});
all.onchange=()=>{for(const row of rows())all.checked?selection.add(row[0]):selection.delete(row[0]);render();};
document.querySelector('.reset').onclick=()=>{selection.clear();search.value='';scope='specific';document.querySelector('input[value=specific]').checked=true;feedback.textContent='Interactive design reference.';render();};
confirm.onclick=()=>{feedback.textContent='Design preview: '+confirm.textContent+'. Required dependencies travel with this selection. No transfer was performed.';};
document.querySelector('form').addEventListener('submit',event=>event.preventDefault());
const params=new URLSearchParams(location.search);if(params.has('popup'))open(params.get('popup'));
