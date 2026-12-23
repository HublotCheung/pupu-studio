/* Hublot_Cheung */
import {ProjectSchema,type Project} from './schema';
import {readItem,writeItem,deleteItem,listItems} from './workspaceDb';
import {makeId} from './id';
import type {StyleId} from './generators';
export interface Brief {text:string;style:StyleId;bpm:number;bars:number}
export interface TakeInfo {id:string;title:string;group:string;letter:string;brief:Brief;created:number;star:boolean;tracks:number;beats:number;bpm:number;model:string}
export const takeList=async()=> (await listItems<TakeInfo>('take-meta:')).sort((a,b)=>b.created-a.created||a.letter.localeCompare(b.letter));
export const getTake=async(id:string)=>ProjectSchema.parse(await readItem('take:'+id));
export async function putTake(p:Project,brief:Brief,group:string,letter:string,model:string){
  const id=makeId('take'),info:TakeInfo={id,title:p.name,group,letter,brief,created:Date.now(),star:false,tracks:p.tracks.length,beats:p.lengthBeats,bpm:p.bpm,model};
  await writeItem('take:'+id,ProjectSchema.parse(p));try{await writeItem('take-meta:'+id,info);}catch(e){await deleteItem('take:'+id);throw e;}return info;
}
export const starTake=(t:TakeInfo)=>writeItem('take-meta:'+t.id,{...t,star:!t.star});
export const deleteTake=async(id:string)=>{await deleteItem('take-meta:'+id);await deleteItem('take:'+id);};
export const freshFromTake=(p:Project):Project=>({...p,id:makeId('proj')});
