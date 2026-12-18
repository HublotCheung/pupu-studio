/* Hublot_Cheung */
import { unzipSync, strFromU8 } from 'fflate';
import {parseMidiFile} from '../audio/midi';
import {decodeAudioArrayBuffer} from '../audio/loader';
import {encodeWav} from '../audio/wav';
import type {Attachment} from './types';
import type {Capabilities,MediaKind} from './capabilities';

export const ACCEPT='.txt,.md,.csv,.json,.yaml,.yml,.srt,.lrc,.mid,.midi,.skill,.zip,.pdf,.png,.jpg,.jpeg,.webp,.wav,.mp3,.ogg,.webm,.m4a,.flac';
export const MAX_FILES=4;
const MAX=4*1024*1024, TEXT=24000;
function base64(file:Blob){return new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('chat.fileError'));r.readAsDataURL(file);});}
export function supported(a:Attachment,c:Capabilities){return !['audio','pdf','image'].includes(a.kind)||c.media.includes(a.kind as MediaKind);}
export async function attachment(file:File,skill=false):Promise<Attachment>{
  if(!file.size||file.size>MAX)throw Error('chat.size');
  const name=file.name,ext=name.toLowerCase().split('.').pop()??'';
  const result=(kind:Attachment['kind'],data:string,mime='text/plain')=>({name,kind,mime,data});
  if(['zip','skill'].includes(ext)){
    let size=0;
    const files=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>{
      if(!/(?:^|\/)SKILL\.md$/i.test(f.name)||f.name.split('/').includes('..'))return false;
      size+=f.originalSize;if(size>TEXT)throw Error('chat.size');return true;
    }});
    const items=Object.values(files);if(items.length!==1||!items[0].length)throw Error('chat.badSkill');
    return result('skill',strFromU8(items[0]));
  }
  if(['md','txt','csv','json','yaml','yml','srt','lrc'].includes(ext)){
    const data=await file.text();if(data.length>TEXT)throw Error('chat.size');
    return result(skill||/^skill\.md$/i.test(name)?'skill':'text',data);
  }
  if(skill)throw Error('chat.badSkill');
  if(ext==='mid'||ext==='midi'){
    const m=parseMidiFile(await file.arrayBuffer());
    return result('midi',JSON.stringify({bpm:m.bpm,bars:m.bars,noteCount:m.notes.length,firstNotes:m.notes.slice(0,96).map(({pitch,startBeat,durationBeats})=>[pitch,startBeat,durationBeats])}));
  }
  const mime=({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',pdf:'application/pdf',wav:'audio/wav',mp3:'audio/mpeg',flac:'audio/flac',ogg:'audio/ogg',m4a:'audio/mp4'} as Record<string,string>)[ext];
  if(ext==='webm'){
    const audio=await decodeAudioArrayBuffer(await file.arrayBuffer());const wav=encodeWav(audio,16);
    if(wav.size>MAX)throw Error('chat.size');return result('audio',await base64(wav),'audio/wav');
  }
  if(!mime)throw Error('chat.fileError');
  return result(mime.startsWith('audio')?'audio':ext==='pdf'?'pdf':'image',await base64(file),mime);
}
