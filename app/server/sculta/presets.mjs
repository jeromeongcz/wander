import {createHash,randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,linkSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const directory=fileURLToPath(new URL('./presets/',import.meta.url));
const manifest=JSON.parse(readFileSync(join(directory,'manifest.json'),'utf8'));
const hash=data=>createHash('sha256').update(data).digest('hex');
// Stable identifiers make installation safe to repeat across restarts and imports.
function id(key){
  const h=hash('wander-sculta-preset-1:'+key).slice(0,32).split('');
  h[12]='5';h[16]=((parseInt(h[16],16)&3)|8).toString(16);
  const s=h.join('');return [s.slice(0,8),s.slice(8,12),s.slice(12,16),s.slice(16,20),s.slice(20)].join('-');
}

/** Install the two bundled objects on first use of the Objects library. */
export function installScultaPresets({store,media}){
  const {get,run,tx}=store;
  let changed=false;
  for(const preset of manifest){
    const key=id(preset.key+':object');
    if(get('SELECT id FROM sculta_library WHERE id=?',key))continue;
    const image=get('SELECT id,approved FROM library_entries WHERE digest=? AND role=?',preset.files.iso.digest,'Object');
    if(image&&!image.approved)continue; // Preserve a user's unapproved matching entry.
    const libraryId=image?.id??id(preset.key+':library');
    if(get('SELECT id FROM sculta_library WHERE library_id=?',libraryId))continue;
    const files={},written=[];
    try{
      for(const [view,file] of Object.entries(preset.files)){
        const data=readFileSync(join(directory,file.filename));
        if(data.length!==file.bytes||hash(data)!==file.digest)throw new Error('Bundled Sculta file failed verification: '+file.filename);
        const assetId=id(preset.key+':'+view),dest=join(media,assetId),tmp=dest+'.'+randomUUID()+'.part';
        const prior=get('SELECT mime,bytes FROM assets WHERE id=?',assetId);
        if(prior&&(prior.mime!==file.mime||prior.bytes!==file.bytes))throw new Error('A bundled object asset ID is already in use.');
        writeFileSync(tmp,data,{flag:'wx',mode:0o600});
        try{
          try{linkSync(tmp,dest);written.push(dest);}
          catch(e){if(e.code!=='EEXIST'||hash(readFileSync(dest))!==file.digest)throw e;}
        }finally{unlinkSync(tmp);}
        files[view]={id:assetId,bytes:file.bytes,mime:file.mime,digest:file.digest};
      }
      tx(()=>{
        const now=Date.now();
        for(const [view,file] of Object.entries(files))run(
          "INSERT OR IGNORE INTO assets(id,scene_id,project_id,name,mime,bytes,created,owner) VALUES (?,NULL,NULL,?,?,?,?,'global')",
          file.id,preset.title+' · '+view,file.mime,file.bytes,now);
        if(!image)run('INSERT INTO library_entries VALUES (?,?,?,?,?,?,?,?,?,?)',
          libraryId,files.iso.id,files.iso.digest,'Object',preset.title+' · Sculta','Generated locally with Sculta',JSON.stringify(['sculta','built-in']),now,null,now);
        run('INSERT INTO sculta_library VALUES (?,?,?,?,?,?,?,?)',key,libraryId,files.glb.id,JSON.stringify(files),
          JSON.stringify({template:preset.template,scale:preset.scale,color:preset.color}),JSON.stringify(preset.checks),preset.engine,now);
      });
      changed=true;
    }catch(e){
      // Only remove files created by this installation attempt.
      for(const path of written)try{unlinkSync(path);}catch{}
      throw e;
    }
  }
  return changed;
}
