/* Hublot_Cheung */
import {useEffect,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {listReferences,loadReference,type ReferenceMeta} from '../audio/musicReferences';
import {learnGrammar,StyleGrammarSchema,type StyleGrammar} from '../core/styleLearning';
import {listItems,writeItem,deleteItem} from '../core/workspaceDb';
import {downloadBlob} from '../audio/wav';
import {makeId} from '../core/id';
export function PersonalStyle({selected,onSelect}:{selected:string;onSelect:(g:StyleGrammar|undefined)=>void}){
  const {t}=useI18n(),d=(k:string)=>t('music.'+k),[refs,Refs]=useState<ReferenceMeta[]>([]),[all,All]=useState<StyleGrammar[]>([]),[ids,Ids]=useState<string[]>([]),[name,N]=useState(''),[msg,M]=useState(''),[busy,B]=useState(false);
  const refresh=async()=>{const [r,g]=await Promise.all([listReferences(),listItems<StyleGrammar>('grammar:')]);Refs(r);All(g);};
  useEffect(()=>{void refresh().catch(()=>M(d('failed')));},[]);
  const save=async(g:StyleGrammar)=>{await writeItem('grammar:'+g.id,g);await refresh();onSelect(g);M(`${g.name} · ${g.events} ${t('desk.notes')}`);};
  return <details className="sound-library grammar-panel" onToggle={e=>{if(e.currentTarget.open)void refresh().catch(()=>M(d('failed')));}}><summary>{d('grammar')}{selected?' · '+(all.find(g=>g.id===selected)?.name??''):''}</summary>
    <p>{d('grammarHint')}</p><label>{d('grammar')}<select aria-label={d('grammar')} value={selected} onChange={e=>onSelect(all.find(g=>g.id===e.target.value))}><option value="">—</option>{all.map(g=><option key={g.id} value={g.id}>{g.name} · {g.events} {t('desk.notes')}</option>)}</select></label>
    <div className="ref-actions">{refs.map(r=><label className="check-line" key={r.id}><input type="checkbox" checked={ids.includes(r.id)} onChange={e=>Ids(v=>e.target.checked?[...v,r.id]:v.filter(id=>id!==r.id))}/>{r.name}</label>)}</div>
    <label>{d('styleName')}<input value={name} maxLength={100} onChange={e=>N(e.target.value)}/></label><div className="ref-actions"><button className="desk-btn" disabled={!ids.length||!name.trim()||busy} onClick={async()=>{B(true);try{const maps=await Promise.all(ids.map(loadReference));await save(learnGrammar(name,maps.filter(x=>!!x)));}catch(e){M(t(e instanceof Error&&e.message.startsWith('music.')?e.message:'music.failed'));}finally{B(false);}}}>{d('train')}</button>
    {selected&&<><button className="desk-btn" onClick={()=>{const g=all.find(g=>g.id===selected);if(g)downloadBlob(new Blob([JSON.stringify({version:1,author:'Hublot_Cheung',style:g})],{type:'application/json'}),'pupu-style.json');}}>{d('exportStyle')}</button><button className="desk-btn" onClick={async()=>{await deleteItem('grammar:'+selected);onSelect(undefined);await refresh();}}>{t('space.delete')}</button></>}</div>
    <label>{d('importStyle')}<input type="file" accept=".json" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>1024**2)throw Error();const raw=JSON.parse(await f.text());if(raw.version!==1)throw Error();await save({...StyleGrammarSchema.parse(raw.style),id:makeId('grammar')});}catch{M(d('failed'));}}}/></label>{msg&&<p role="status">{msg}</p>}</details>;
}
