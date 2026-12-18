/* Hublot_Cheung · 大附件独立于聊天记录，不随每次会话持久化复制。 */
import {deleteItem,listItems,readItem,writeItem} from '../core/workspaceDb';
export const MAX_FILE_BYTES=4*1024**3, BLOCK=8*1024**2;
export interface SourceFile {id:string;name:string;type:string;size:number;store:'opfs'|'idb';created:number}
const meta=(id:string)=>`ref-meta:${id}`,chunk=(id:string,n:number)=>`ref-block:${id}:${n}`;
const directory=async()=> (await navigator.storage.getDirectory()).getDirectoryHandle('pupu-references',{create:true});
export function checkSize(size:number){if(!Number.isSafeInteger(size)||size<=0||size>MAX_FILE_BYTES)throw Error('chat.size');}
export const sources=()=>listItems<SourceFile>('ref-meta:');
export async function storeSource(file:File,signal?:AbortSignal,progress?:(p:number)=>void){
  checkSize(file.size);signal?.throwIfAborted();
  const estimate=await navigator.storage?.estimate?.().catch(()=>undefined);
  if(estimate?.quota!==undefined&&estimate.usage!==undefined&&estimate.quota-estimate.usage<file.size)throw Error('chat.noSpace');
  const id=crypto.randomUUID();let dir:FileSystemDirectoryHandle|undefined;
  try{dir=await directory();}catch{/* 不支持 OPFS 的浏览器用独立 IndexedDB 分块。 */}
  const record:SourceFile={id,name:file.name,size:file.size,type:file.type,created:Date.now(),store:dir?'opfs':'idb'};
  let writer:FileSystemWritableFileStream|undefined,n=0;
  try{
    if(dir)writer=await (await dir.getFileHandle(id,{create:true})).createWritable();
    for(let at=0;at<file.size;at+=BLOCK){
      signal?.throwIfAborted();const part=file.slice(at,at+BLOCK);
      if(writer)await writer.write(part);else await writeItem(chunk(id,n++),part);
      progress?.(Math.floor(Math.min(file.size,at+BLOCK)*100/file.size));
    }
    signal?.throwIfAborted();await writer?.close();writer=undefined;await writeItem(meta(id),record);return record;
  }catch(err){
    await writer?.abort().catch(()=>{});if(dir)await dir.removeEntry(id).catch(()=>{});else for(let i=0;i<n;i++)await deleteItem(chunk(id,i));
    if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    throw Error(err instanceof DOMException&&err.name==='QuotaExceededError'?'chat.noSpace':'chat.sourceFailed');
  }
}
export async function sourceBlob(id:string,start=0,end?:number):Promise<Blob>{
  const s=await readItem<SourceFile>(meta(id));if(!s)throw Error('chat.sourceMissing');
  const a=Math.min(s.size,Math.max(0,start)),b=Math.max(a,Math.min(s.size,end??s.size));
  if(s.store==='opfs'){const f=await (await (await directory()).getFileHandle(id)).getFile();return f.slice(a,b,s.type);}
  const parts:Blob[]=[];for(let n=Math.floor(a/BLOCK);n*BLOCK<b;n++){
    const f=await readItem<Blob>(chunk(id,n));if(!f)throw Error('chat.sourceMissing');parts.push(f.slice(Math.max(0,a-n*BLOCK),Math.min(f.size,b-n*BLOCK)));
  }return new Blob(parts,{type:s.type});
}
export async function removeSource(id:string){
  const s=await readItem<SourceFile>(meta(id));if(!s)return;
  if(s.store==='opfs')await (await directory()).removeEntry(id);
  else for(let n=0;n*BLOCK<s.size;n++)await deleteItem(chunk(id,n));
  await deleteItem(meta(id));
}
