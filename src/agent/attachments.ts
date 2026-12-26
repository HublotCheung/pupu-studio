/* Hublot_Cheung */
import {parseMidiFile} from '../audio/midi';
import {decodeAudioArrayBuffer} from '../audio/loader';
import {encodeWav} from '../audio/wav';
import {checkSize,sourceBlob,storeSource,type SourceFile} from './fileVault';
import {packedSkill,pdfPage,wavInfo,audioExcerpt} from './fileExtract';
import type {Attachment,ToolSpec} from './types';
import type {Capabilities,MediaKind} from './capabilities';

export const ACCEPT='.txt,.md,.csv,.json,.yaml,.yml,.srt,.lrc,.mid,.midi,.skill,.zip,.pdf,.png,.jpg,.jpeg,.webp,.wav,.mp3,.ogg,.oga,.opus,.webm,.m4a,.mp4,.aac,.flac,audio/*';
export const isMusicFile=(a:Attachment)=>!!a.sourceId&&(a.kind==='audio'||a.kind==='midi'||/\.(wav|aac|mp4|mp3|ogg|oga|opus|m4a|webm|flac|mid|midi)$/i.test(a.name)||a.sourceMime?.startsWith('audio/'));
export const MAX_FILES=4;
const INLINE=4*1024**2,TEXT=24000;
const textExt=/\.(txt|md|csv|json|yaml|yml|srt|lrc)$/i;
const mimes:Record<string,string>={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',pdf:'application/pdf',wav:'audio/wav',mp3:'audio/mpeg',flac:'audio/flac',ogg:'audio/ogg',m4a:'audio/mp4',webm:'audio/webm'};
function base64(file:Blob){return new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('chat.fileError'));r.readAsDataURL(file);});}
export function supported(a:Attachment,c:Capabilities){return (!a.remote||['gemini-budget','level'].includes(c.mode))&&(!['audio','pdf','image'].includes(a.kind)||c.media.includes(a.kind as MediaKind));}

async function extract(file:File,skill:boolean,caps?:Capabilities):Promise<Attachment>{
  const name=file.name,ext=name.toLowerCase().split('.').pop()??'',mime=({aac:'audio/aac',mp4:'audio/mp4',oga:'audio/ogg',opus:'audio/ogg',...mimes} as Record<string,string>)[ext]??(file.type.startsWith('audio/')?file.type:undefined);
  const result=(kind:Attachment['kind'],data:string,type='text/plain',delivery?:Attachment['delivery']):Attachment=>({name,kind,mime:type,data,size:file.size,delivery});
  if(ext==='skill'||ext==='zip'){
    const text=await packedSkill(file);return result('skill',text.slice(0,TEXT),'text/plain',text.length>TEXT?'excerpt':undefined);
  }
  if(textExt.test(name)){
    const chunk=await file.slice(0,TEXT*4).text(),partial=chunk.length>TEXT||file.size>TEXT*4;
    return result(skill||/^skill\.md$/i.test(name)?'skill':'text',chunk.slice(0,TEXT),'text/plain',partial?'excerpt':undefined);
  }
  if(skill)throw Error('chat.badSkill');
  if(ext==='mid'||ext==='midi'){
    if(file.size<=INLINE){const m=parseMidiFile(await file.arrayBuffer());
      return result('midi',JSON.stringify({bpm:m.bpm,bars:m.bars,noteCount:m.notes.length,firstNotes:m.notes.slice(0,96).map(n=>[n.pitch,n.startBeat,n.durationBeats])}),'text/plain','excerpt');}
    const head=new DataView(await file.slice(0,14).arrayBuffer());const data=head.byteLength===14&&head.getUint32(0)===0x4d546864?`MIDI format ${head.getUint16(8)}, ${head.getUint16(10)} tracks, clock division ${head.getUint16(12)}.`:'MIDI header unavailable.';
    return result('reference',data,'text/plain','metadata');
  }
  if(!mime)throw Error('chat.fileError');
  const kind=mime.startsWith('audio')?'audio':ext==='pdf'?'pdf':'image';
  if(file.size<=INLINE&&(!caps||caps.media.includes(kind))){
    if(ext==='webm'){
      const audio=await decodeAudioArrayBuffer(await file.arrayBuffer()).catch(()=>undefined);
      if(audio){const wav=encodeWav(audio,16);if(wav.size<=INLINE)return result('audio',await base64(wav),'audio/wav');}
    }else return result(kind,await base64(file),mime);
  }
  if(ext==='pdf'){const text=await pdfPage(file).catch(()=>'');
    if(text.trim().split('\n').slice(1).join('').trim())return result('reference',text,'text/plain','excerpt');}
  if(kind==='audio'){
    if(ext==='wav'&&!caps?.media.includes('audio')){const info=await wavInfo(file);if(info)return result('reference',info,'text/plain','excerpt');}
    const part=await audioExcerpt(file).catch(()=>null);
    if(part)return caps?.media.includes('audio')?result('audio',await base64(encodeWav(part.audio)),'audio/wav','excerpt'):result('reference',part.info,'text/plain','excerpt');
  }
  if(kind==='image'&&file.size<=64*1024**2&&caps?.media.includes('image')&&typeof createImageBitmap==='function'){
    try{const img=await createImageBitmap(file,{resizeWidth:768,resizeQuality:'medium'});try{
      if(img.height<=4096){const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
        const ctx=canvas.getContext('2d');if(ctx){ctx.drawImage(img,0,0);return result('image',canvas.toDataURL('image/jpeg',.78).split(',')[1],'image/jpeg','excerpt');}}
    }finally{img.close();}}catch{/* 无法生成缩略图时仅提供文件信息。 */}
  }
  return result('reference',`File info only: ${name}, ${mime}, ${file.size} bytes. The media contents have not been sent; do not claim to have viewed or heard them.`,'text/plain','metadata');
}
export async function attachment(file:File,skill=false,options:{caps?:Capabilities;signal?:AbortSignal;progress?:(p:number)=>void}={}){
  checkSize(file.size);options.signal?.throwIfAborted();
  const out=await extract(file,skill,options.caps);
  if(file.size>INLINE||out.delivery||out.kind==='audio'){
    const source=await storeSource(file,options.signal,options.progress);out.sourceId=source.id;out.sourceMime=file.type;
  }return out;
}
export async function reuseSource(source:SourceFile,caps:Capabilities){
  const file=new File([await sourceBlob(source.id)],source.name,{type:source.type});
  return {...await extract(file,false,caps),sourceId:source.id,sourceMime:source.type};
}
export const READ_REFERENCE:ToolSpec={name:'read_reference',description:'Read a specific part of a local reference attached to this user request. Use byteOffset for UTF-8 text, page (1-based) for PDF, or seconds for PCM WAV measurements. Only attached sources are accessible.',
  parameters:{type:'object',properties:{sourceId:{type:'string'},byteOffset:{type:'integer',minimum:0},page:{type:'integer',minimum:1},seconds:{type:'number',minimum:0}},required:['sourceId']}};
export async function readReference(args:Record<string,unknown>,files:Attachment[]){
  const a=files.find(f=>f.sourceId&&f.sourceId===args.sourceId);if(!a?.sourceId)return {ok:false,summary:'Source not attached to this request.'};
  try{
    const offset=Number(args.byteOffset??0),page=Number(args.page??1),seconds=Number(args.seconds??0);
    if(!Number.isSafeInteger(offset)||offset<0||offset>=(a.size??0)||!Number.isSafeInteger(page)||page<1||!Number.isFinite(seconds)||seconds<0)throw Error();
    let excerpt=['image','audio','pdf'].includes(a.kind)?`Media preview supplied in the user message; original file is ${a.size} bytes.`:a.data;
    if(textExt.test(a.name))excerpt=await (await sourceBlob(a.sourceId,offset,offset+8192)).text();
    else if(/\.pdf$/i.test(a.name))excerpt=await pdfPage(await sourceBlob(a.sourceId),page);
    else if(/\.(?:wav|mp3|ogg|m4a|webm|flac)$/i.test(a.name)){
      const blob=await sourceBlob(a.sourceId);excerpt=(/\.wav$/i.test(a.name)?await wavInfo(blob,seconds):null)??(await audioExcerpt(blob,seconds)).info;
    }
    return {ok:true,summary:`Read reference: ${a.name}`,excerpt:excerpt.slice(0,TEXT)};
  }catch{return {ok:false,summary:`Reference unavailable or range invalid: ${a.name}`};}
}
