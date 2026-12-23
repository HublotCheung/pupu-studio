/* Hublot_Cheung */
import {useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {usePeer,hostPeer,joinPeer,answerPeer,leavePeer,acceptPeerHead} from '../core/peerSession';
export function PeerPanel(){
  const {t}=useI18n(),s=usePeer(),[input,I]=useState(''),[copied,C]=useState(false);
  return <section className="desk-card peer-card"><h2>{t('desk.peer')}</h2><p>{t('desk.peerHint')}</p>
    {s.phase==='idle'||s.phase==='failed'||s.phase==='closed'?<>
      <button className="desk-btn" onClick={()=>{I('');C(false);void hostPeer();}}>{t('desk.host')}</button>
      <label>{t('desk.offer')}<textarea value={input} onChange={e=>I(e.target.value)} spellCheck={false}/></label>
      <button className="desk-btn" disabled={!input.trim()} onClick={()=>{C(false);void joinPeer(input);I('');}}>{t('desk.join')}</button></>:<>
      <span role="status">{t('desk.peer_'+s.phase)} · r{s.rev}</span>
      {s.code&&<><label>{t(s.role==='host'?'desk.offer':'desk.answer')}<textarea readOnly value={s.code} onFocus={e=>e.currentTarget.select()}/></label><button className="desk-btn" onClick={()=>void navigator.clipboard.writeText(s.code).then(()=>C(true)).catch(()=>C(false))}>{copied?'✓ ':''}{t('chat.copy')}</button></>}
      {s.phase==='waiting'&&s.role==='host'&&<><label>{t('desk.answer')}<textarea value={input} onChange={e=>I(e.target.value)}/></label><button className="desk-cta" disabled={!input.trim()} onClick={()=>void answerPeer(input)}>{t('desk.connect')}</button></>}
      {s.phase==='conflict'&&<button className="desk-btn" onClick={()=>void acceptPeerHead()}>{t('desk.resolve')}</button>}
      <button className="desk-btn" onClick={()=>{leavePeer();I('');C(false);}}>{t('desk.leave')}</button>
    </>}{s.error&&<p role="alert">{t(s.error)}</p>}</section>;
}
