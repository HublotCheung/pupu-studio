/* Hublot_Cheung */
import {ZipReader,BlobReader,BlobWriter} from '@zip.js/zip.js';
import {addAudioBufferToProject} from './audioImport';
import {createEmptyProject} from '../core/templates';
import type {Project} from '../core/schema';
const ROOT='https://api.elevenlabs.io/v1';
async function request(key:string,path:string,body:BodyInit,signal:AbortSignal,json=false){
  const res=await fetch(ROOT+path,{method:'POST',headers:{'xi-api-key':key.trim(),...(json?{'Content-Type':'application/json'}:{})},body,signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  if(!res.ok)throw Error(`ElevenLabs · HTTP ${res.status}`);return res;
}
export async function cloudSong(key:string,prompt:string,seconds:number,instrumental:boolean,signal:AbortSignal){
  const r=await request(key,'/music?output_format=mp3_44100_128',JSON.stringify({prompt,music_length_ms:Math.round(seconds*1000),force_instrumental:instrumental,model_id:'music_v1'}),signal,true);
  const data=await r.arrayBuffer();signal.throwIfAborted();return audioSession(prompt.slice(0,56),[{name:instrumental?'Instrumental':'Song',data}],signal);
}
export async function separateRecording(key:string,file:File,signal:AbortSignal){
  const form=new FormData();form.set('file',file);const r=await request(key,'/music/stem-separation?output_format=mp3_44100_128',form,signal);
  const zip=new ZipReader(new BlobReader(await r.blob()));try{
    const items:{name:string;data:ArrayBuffer}[]=[];let bytes=0;
    for await(const e of zip.getEntriesGenerator()){
      signal.throwIfAborted();if(e.directory||!/\.(wav|mp3|ogg|m4a|flac)$/i.test(e.filename)||e.filename.startsWith('__MACOSX/'))continue;
      bytes+=e.uncompressedSize;if(bytes>200*1024**2||items.length>=32)throw Error('space.bundleSize');
      const blob=await e.getData(new BlobWriter(),{signal});items.push({name:e.filename.split('/').at(-1)!,data:await blob.arrayBuffer()});
    }if(!items.length)throw Error('desk.noResult');return audioSession(file.name.replace(/\.[^.]+$/,''),items,signal);
  }finally{await zip.close();}
}
export async function soundEffect(key:string,prompt:string,seconds:number,signal:AbortSignal){
  const r=await request(key,'/sound-generation',JSON.stringify({text:prompt,duration_seconds:seconds}),signal,true);
  return audioSession(prompt.slice(0,56),[{name:'SFX',data:await r.arrayBuffer()}],signal);
}
async function audioSession(name:string,items:{name:string;data:ArrayBuffer}[],signal:AbortSignal){
  let p:Project={...createEmptyProject(name,120),tracks:[],lengthBeats:1,sections:[]};
  for(const s of items){signal.throwIfAborted();p=(await addAudioBufferToProject(p,s.data,s.name)).project;}
  signal.throwIfAborted();p.lengthBeats=Math.max(1,...p.tracks.flatMap(t=>t.clips.map(c=>c.startBeat+c.lengthBeats)));return p;
}
