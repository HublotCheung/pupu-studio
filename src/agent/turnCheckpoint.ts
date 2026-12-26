/* Hublot_Cheung */
import {listItems,writeItem,deleteItem} from '../core/workspaceDb';
import {ProjectSchema,type Project} from '../core/schema';
import {computeDiff} from '../core/project';
import type {AgentChatMessage} from '../store/useAgentStore';
import type {RunStep} from './types';
import type {Focus} from './productionSheet';
import {sameScore} from '../core/sameScore';
export interface SavedTurn{turn:string;thread:string;model:string;base:Project;draft:Project;steps:RunStep[];toolLog:string[];focus?:Focus;}
const key=(id:string,thread:string)=>'producer-checkpoint:'+id+':'+thread+':';
export const writeTurn=(s:SavedTurn)=>writeItem(key(s.base.id,s.thread)+s.turn,s);
export const readTurns=(id:string,thread:string)=>listItems<SavedTurn>(key(id,thread));
export const clearTurn=(id:string,thread:string,turn:string)=>deleteItem(key(id,thread)+turn);
export function recoverTurn(saved:SavedTurn,thread:string,projectId:string,messages:AgentChatMessage[],description:string):AgentChatMessage|undefined{
  if(saved.thread!==thread||saved.base.id!==projectId||saved.draft.id!==projectId||!messages.some(m=>m.role==='user'&&m.id===saved.turn)||messages.some(m=>m.role==='assistant'&&m.turn===saved.turn))return;
  if(!ProjectSchema.safeParse(saved.base).success||!ProjectSchema.safeParse(saved.draft).success)return;
  return {id:'restored_'+saved.turn,turn:saved.turn,role:'assistant',content:description,model:saved.model,status:'pending',base:saved.base,draft:saved.draft,diff:computeDiff(saved.base,saved.draft),steps:saved.steps,toolLog:saved.toolLog,focus:saved.focus};
}
/** Look up the most recent committed focus, never an unrelated thread, abandoned draft or old track revision. */
export function lastFocus(messages:AgentChatMessage[],p:Project){
  const last=[...messages].reverse().find(m=>m.role==='assistant'&&m.status==='applied');
  const f=last?.focus;if(!f||f.projectId!==p.id||!last?.draft)return;
  const track=p.tracks.find(t=>t.id===f.trackId),before=last.draft.tracks.find(t=>t.id===f.trackId);
  if(track&&before&&sameScore(track,before)&&(f.sectionId==='@song'||p.sections.some(s=>s.id===f.sectionId)))return f;
}
