import {execFile,spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {promisify} from 'node:util';
import {CreativeError} from '../creative/providers.mjs';
import {cleanEnvironment} from '../platform.mjs';
import {defaultDelivery,parseWindowsVoices,parseWordProgress,windowsRate,windowsSsml} from './delivery.mjs';

// Windows' own speech (System.Speech), driven through PowerShell. Nothing is installed or downloaded: only voices already on the computer are used.
const exec=promisify(execFile),err=message=>new CreativeError(503,message);
const shell='powershell.exe';
const base=['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass'];

const listScript=`Add-Type -AssemblyName System.Speech
$s=New-Object System.Speech.Synthesis.SpeechSynthesizer
@($s.GetInstalledVoices()|Where-Object {$_.Enabled}|ForEach-Object {[pscustomobject]@{Name=$_.VoiceInfo.Name;Culture=$_.VoiceInfo.Culture.Name;Gender=[string]$_.VoiceInfo.Gender}})|ConvertTo-Json -Compress`;

// A small compiled helper: it speaks SSML to a WAV file and records where each word starts from the synthesizer's own progress events.
const speakScript=`param([string]$Ssml,[string]$Wav,[int]$Rate)
Add-Type -AssemblyName System.Speech
Add-Type -TypeDefinition @"
using System;using System.Collections.Generic;using System.Globalization;using System.IO;using System.Speech.Synthesis;using System.Text;
public static class WanderSpeak{
  public static string Run(string ssmlPath,string wavPath,int rate){
    var words=new List<string>();
    using(var s=new SpeechSynthesizer()){
      s.Rate=rate;
      s.SetOutputToWaveFile(wavPath);
      s.SpeakProgress+=(o,e)=>words.Add("{\\"w\\":"+Quote(e.Text)+",\\"t\\":"+e.AudioPosition.TotalSeconds.ToString("0.###",CultureInfo.InvariantCulture)+"}");
      s.SpeakSsml(File.ReadAllText(ssmlPath,Encoding.UTF8));
      s.SetOutputToNull();
    }
    return "["+string.Join(",",words)+"]";
  }
  static string Quote(string t){var b=new StringBuilder("\\"");foreach(var c in t){if(c=='"'||c=='\\\\')b.Append('\\\\').Append(c);else if(c<32)b.Append(' ');else b.Append(c);}return b.Append('"').ToString();}
}
"@ -ReferencedAssemblies System.Speech
[Console]::Out.Write([WanderSpeak]::Run($Ssml,$Wav,$Rate))`;

let refreshAt=0,cached=[];
export function installedWindowsVoices(){
  if(process.platform!=='win32')return [];
  if(Date.now()<refreshAt)return cached;
  const out=spawnSync(shell,[...base,'-Command',listScript],{encoding:'utf8',timeout:8000,maxBuffer:256_000,env:cleanEnvironment(),windowsHide:true});
  try{cached=out.status===0?parseWindowsVoices(out.stdout.trim()||'[]'):[];}catch{cached=[];}
  refreshAt=Date.now()+60_000;return cached;
}
export const windowsSpeechCommand=(script,ssml,wav,rate)=>[shell,[...base,'-File',script,'-Ssml',ssml,'-Wav',wav,'-Rate',String(rate)]];

/** Seconds of audio in a PCM WAV file, from its own byte rate. */
export function wavSeconds(bytes){
  if(bytes.length<44||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw err('The voice returned an invalid WAV file.');
  let byteRate=0;
  for(let offset=12;offset+8<=bytes.length;){
    const id=bytes.toString('ascii',offset,offset+4),length=bytes.readUInt32LE(offset+4);
    if(id==='fmt ')byteRate=bytes.readUInt32LE(offset+16);
    if(id==='data')return byteRate?Math.min(length,bytes.length-offset-8)/byteRate:0;
    offset+=8+length+(length%2);
  }
  throw err('The voice returned an invalid WAV file.');
}

export async function runWindowsSpeech(line,voice,signal,delivery=defaultDelivery){
  if(process.platform!=='win32')throw err('Windows system voices only run on Windows.');
  const chosen=installedWindowsVoices().find(x=>x.id===voice);
  if(!chosen)throw err('That Windows voice is not installed. Choose an available voice or import a recording.');
  if(typeof line!=='string'||!line.trim()||line.length>600)throw new CreativeError(400,'Enter a line from 1 to 600 characters.');
  const work=await mkdtemp(join(tmpdir(),'wanderer-win-voice-'));
  try{
    const script=join(work,'speak.ps1'),ssml=join(work,'line.ssml'),wav=join(work,'speech.wav');
    await writeFile(script,speakScript,{mode:0o600});
    await writeFile(ssml,windowsSsml(line,delivery,voice.slice(4)),{mode:0o600});
    const [bin,args]=windowsSpeechCommand(script,ssml,wav,windowsRate(delivery.pace));
    let words;
    try{words=(await exec(bin,args,{timeout:30_000,signal,maxBuffer:1_000_000,env:cleanEnvironment(),windowsHide:true})).stdout;}
    catch(e){if(signal?.aborted)throw e;throw err('The selected Windows voice did not synthesize audio. No different voice was used.');}
    const bytes=await readFile(wav),duration=wavSeconds(bytes);
    if(bytes.length>8_000_000||!duration||duration>60)throw err('The selected Windows voice returned no usable audio or exceeded one minute.');
    return {bytes,duration,phones:[],visemes:[],words:parseWordProgress(words.trim(),duration),engine:'Windows system voice'};
  }finally{await rm(work,{recursive:true,force:true});}
}
