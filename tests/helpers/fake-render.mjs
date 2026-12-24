/** Stands in for the native renderer: a short real MP4 at the asked size, made by FFmpeg in a moment. */
import {execFile} from 'node:child_process';
import {join} from 'node:path';
import {promisify} from 'node:util';
const exec=promisify(execFile);
const sizes={'16:9':[640,360],'9:16':[360,640],'1:1':[480,480]};

export function fakeRender({seconds=4,size,wait,seen=[]}={}){
  return async(manifest,{dir,progress})=>{
    seen.push(manifest);progress('Rendering frames',30,120);await wait?.();
    const [width,height]=size??sizes[manifest.format]??sizes['16:9'],destination=join(dir,'final.mp4'),fps=manifest.options.fps;
    await exec('ffmpeg',['-v','error','-f','lavfi','-i',`testsrc2=s=${width}x${height}:r=${fps}:d=${seconds}`,'-f','lavfi','-i',`sine=d=${seconds}`,'-pix_fmt','yuv420p','-c:v','libx264','-preset','ultrafast','-c:a','aac','-shortest',destination]);
    return {destination,srt:manifest.options.captions==='off'?null:'1\n00:00:00,000 --> 00:00:01,000\nHello\n',width,height,seconds,frames:seconds*fps,audio:true,quality:null};
  };
}
