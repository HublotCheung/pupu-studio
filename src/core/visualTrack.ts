/* Hublot_Cheung */
import {readItem,writeItem} from './workspaceDb';
import {makeId} from './id';
import type {Project} from './schema';
export type VisualClip=NonNullable<Project['visuals']>[number];
export const getVisual=(id:string)=>readItem<Blob>(id);
export async function saveVisual(blob:Blob){const id='visual:'+makeId('asset');await writeItem(id,blob);return id;}
export function inPicture(p:Project,beat:number){return (p.visuals??[]).filter(v=>beat>=v.startBeat&&beat<v.startBeat+v.lengthBeats).at(-1);}
export async function makeVisual(file:File,p:Project){
  if(file.size>160*1024**2||!file.size)throw Error('space.bundleSize');const video=file.type.startsWith('video/');
  if(!video&&!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('desk.fail');
  let length=p.lengthBeats;const url=URL.createObjectURL(file);
  try{if(video){
    const el=document.createElement('video');el.preload='metadata';try{await new Promise<void>((ok,no)=>{const timer=setTimeout(()=>no(Error('desk.fail')),10000);el.onloadedmetadata=()=>{clearTimeout(timer);ok();};el.onerror=()=>{clearTimeout(timer);no(Error('desk.fail'));};el.src=url;});
      if(!Number.isFinite(el.duration)||el.duration<=0)throw Error('desk.fail');length=Math.max(.25,el.duration*p.bpm/60);
    }finally{el.removeAttribute('src');el.load();}
  }else{const img=new Image();img.src=url;await img.decode();}}finally{URL.revokeObjectURL(url);}
  const assetId=await saveVisual(file);
  return {id:makeId('vis'),assetId,name:file.name,kind:video?'video':'image',startBeat:0,lengthBeats:length,offsetSec:0} satisfies VisualClip;
}
export function pictureWindow(p:Project,from:number,to:number):VisualClip[]{
  return (p.visuals??[]).flatMap(v=>{const a=Math.max(from,v.startBeat),b=Math.min(to,v.startBeat+v.lengthBeats);return b>a?[{...v,startBeat:a-from,lengthBeats:b-a,offsetSec:v.offsetSec+(a-v.startBeat)*60/p.bpm}]:[];});
}
