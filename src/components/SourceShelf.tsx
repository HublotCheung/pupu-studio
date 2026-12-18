/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {sources,sourceBlob,removeSource,type SourceFile} from '../agent/fileVault';
import {useI18n} from '../i18n/useI18n';
import {formatBytes} from '../i18n';
export function SourceShelf({close,add}:{close:()=>void;add:(f:SourceFile)=>Promise<void>}){
  const {locale,t}=useI18n(),dialog=useRef<HTMLDialogElement>(null);
  const [rows,setRows]=useState<SourceFile[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const refresh=()=>sources().then(r=>setRows(r.sort((a,b)=>b.created-a.created)));
  useEffect(()=>{dialog.current?.showModal();void refresh().catch(()=>setError(t('chat.sourceFailed')));},[]);
  const act=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn();}catch{setError(t('chat.sourceFailed'));}finally{setBusy(false);}};
  return <dialog ref={dialog} className="modal-card source-shelf" onCancel={close} aria-label={t('chat.shelf')}>
    <div className="modal-header"><h2>{t('chat.shelf')}</h2><button className="btn" onClick={close}>{t('common.close')}</button></div>
    <div className="shelf-body"><p>{t('chat.sourceHint')}</p>{!rows.length&&<p>{t('chat.noSources')}</p>}
    {rows.map(s=><article key={s.id}><strong>{s.name}</strong> · {formatBytes(locale,s.size)}<div className="message-tools">
      <button disabled={busy} onClick={()=>void act(async()=>{await add(s);close();})}>{t('chat.files')}</button>
      <button disabled={busy} onClick={()=>void act(async()=>{const u=URL.createObjectURL(await sourceBlob(s.id)),a=document.createElement('a');a.href=u;a.download=s.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);})}>{t('chat.downloadSource')}</button>
      <button disabled={busy} onClick={()=>{if(window.confirm(t('chat.deleteSource')))void act(async()=>{await removeSource(s.id);await refresh();});}}>{t('chat.delete')}</button>
    </div></article>)}{error&&<p role="alert">{error}</p>}</div></dialog>;
}
