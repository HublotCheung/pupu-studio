/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {useProjectStore} from '../store/useProjectStore';
import {releaseRange,releaseWav,exportLyricVideo} from '../audio/release';
import {downloadMidi,downloadMp3,downloadStemsZip} from '../audio/export';
import {exportBundle} from '../core/projectBundle';
export function ReleasePanel(){
  const {t}=useI18n(),p=useProjectStore(s=>s.project),max=Math.ceil(p.lengthBeats/(p.timeSignature[0]*4/p.timeSignature[1]));
  const [from,A]=useState(1),[end,E]=useState<number|null>(null),[fmt,F]=useState('wav'),[rate,R]=useState<44100|48000>(44100),[bits,B]=useState<16|24>(24),[norm,N]=useState(true),[job,J]=useState(false),[msg,M]=useState('');
  const ctl=useRef<AbortController|null>(null);useEffect(()=>()=>ctl.current?.abort(),[]);
  const [artist,Artist]=useState('');
  const go=async()=>{if(job)return;const c=ctl.current=new AbortController();J(true);M(t('desk.busy'));
    try{if(fmt==='bundle'){await exportBundle(p);}else{
      const r=releaseRange(p,from,end??max);
      if(fmt==='wav'){const s=await releaseWav(r,rate,bits,norm,c.signal);M(`Peak ${s.peakDb.toFixed(1)} dBFS · RMS ${s.rmsDb.toFixed(1)} dBFS`);}
      if(fmt==='mp3')await downloadMp3(r);if(fmt==='midi')downloadMidi(r);if(fmt==='stems')await downloadStemsZip(r);if(fmt==='video')await exportLyricVideo(r,c.signal,n=>M(n+'%'));
      if(fmt==='page'){const {releaseKit}=await import('../audio/releaseKit');await releaseKit(r,artist,c.signal);}
    }if(fmt!=='wav')M(t('toast.exported'));}catch(e){M(c.signal.aborted?t('ai.cancelled'):t(e instanceof Error&&e.message.startsWith('desk.')?e.message:'desk.fail'));}finally{ctl.current=null;J(false);}};
  return <section className="desk-card"><h2>{t('desk.release')}</h2><p>{p.name} · {p.bpm} BPM</p><fieldset disabled={job} className="desk-inputs knobs">
    <label>{t('desk.format')}<select aria-label={t('desk.format')} value={fmt} onChange={e=>F(e.target.value)}>{[['wav','WAV'],['mp3','MP3'],['midi','MIDI'],['stems','Stems ZIP'],['video',t('desk.video')],['page',t('music.releasePage')],['bundle',t('space.bundle')]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    {fmt!=='bundle'&&<><label>{t('desk.startBar')}<input type="number" min={1} max={max} value={from} onChange={e=>A(+e.target.value)}/></label><label>{t('desk.endBar')}<input type="number" min={from} max={max} value={end??max} onChange={e=>E(+e.target.value)}/></label></>}
    </fieldset>{fmt==='wav'&&<div className="desk-inputs"><label>Hz<select value={rate} onChange={e=>R(+e.target.value as typeof rate)}><option>44100</option><option>48000</option></select></label><label>PCM<select value={bits} onChange={e=>B(+e.target.value as typeof bits)}><option value="16">16 bit</option><option value="24">24 bit</option></select></label><label className="check-line"><input type="checkbox" checked={norm} onChange={e=>N(e.target.checked)}/>{t('desk.normalize')}</label></div>}
    {fmt==='page'&&<label>{t('music.artist')}<input value={artist} maxLength={120} onChange={e=>Artist(e.target.value)}/><small>{t('music.releaseHint')}</small></label>}
    {fmt==='video'&&<p>{t('desk.videoHint')}</p>}<div><button className="desk-cta" disabled={job} onClick={()=>void go()}>{t('header.exportProject')}</button>{job&&['video','wav','page'].includes(fmt)&&<button className="desk-btn" onClick={()=>ctl.current?.abort()}>{t('common.cancel')}</button>} <span role="status">{msg}</span></div></section>;
}
