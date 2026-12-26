/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {useProjectStore} from '../store/useProjectStore';
import {placeGuide,takeWav,type VocalTake} from '../audio/vocalTakes';
import {downloadBlob} from '../audio/wav';
import {safeFileName} from '../audio/export';
import {noteLabel} from '../audio/pitchedLine';
import {stopCue} from '../audio/cuePlayer';
import {stopPlayback} from '../audio/engine';
import {useAppStore} from '../store/useAppStore';
let playing:HTMLAudioElement|null=null;
export function VocalPlayer({take}:{take:VocalTake}){
  const {t}=useI18n(),project=useProjectStore(s=>s.project),[url,U]=useState(''),[err,E]=useState(''),[time,T]=useState(-1);
  const audio=useRef<HTMLAudioElement>(null);
  useEffect(()=>{let live=true,href='';const a=audio.current;U('');T(-1);E('');
    void takeWav(take).then(b=>{if(live){href=URL.createObjectURL(b);U(href);}}).catch(()=>{if(live)E('sing.missing');});
    return()=>{live=false;a?.pause();if(playing===a)playing=null;if(href)URL.revokeObjectURL(href);};},[take.asset]);
  const exists=project.tracks.some(tr=>tr.clips.some(c=>c.kind==='audio'&&c.assetId===take.asset)),base=take.originBeat*60/take.bpm,stem=safeFileName(take.name);
  const row=take.rows.find(r=>time>=(r.at-take.originBeat)*60/take.bpm&&time<(r.at+r.len-take.originBeat)*60/take.bpm);
  const add=()=>{try{const state=useProjectStore.getState(),r=placeGuide(state.project,take);state.applyDraft(r.project);state.selectClip(r.track,r.clip);E('');}catch(e){E(e instanceof Error?e.message:'sing.failed');}};
  const sheet=()=>{const line=(a:(string|number)[])=>a.join('\t');const data=[line(['lyric','pronunciation','midi','project_start_s','wav_start_s','duration_s']),...take.rows.map(n=>line([n.lyric,n.phonetic,n.pitch,(n.at*60/take.bpm).toFixed(4),((n.at-take.originBeat)*60/take.bpm).toFixed(4),(n.len*60/take.bpm).toFixed(4)]))].join('\n');
    downloadBlob(new Blob([data],{type:'text/tab-separated-values;charset=utf-8'}),stem+'.tsv');};
  return <div className="guide-player"><strong>{take.name}</strong><small>{t('sing.takeInfo',{sec:take.duration.toFixed(2),at:base.toFixed(2),count:take.rows.length})}</small>
    <audio controls ref={audio} src={url||undefined} aria-label={t('sing.preview')} preload="metadata" onPlay={e=>{if(playing!==e.currentTarget)playing?.pause();playing=e.currentTarget;stopCue();if(useAppStore.getState().isPlaying){stopPlayback();useAppStore.getState().setPlaying(false);}}} onTimeUpdate={e=>T(e.currentTarget.currentTime)} onEnded={()=>T(-1)}/>
    <span className="guide-active" aria-hidden="true">{row?row.lyric+' · '+row.phonetic+' · '+noteLabel(row.pitch):'♪'}</span>
    <div className="ref-actions"><button className="desk-btn" disabled={!url||exists||project.id!==take.owner} onClick={add}>{t(exists?'sing.added':'sing.add')}</button>
    {url&&<a className="desk-btn" href={url} download={stem+'.wav'}>WAV ↓</a>}<button className="desk-btn" onClick={()=>void import('../audio/vocalMidi').then(({vocalMidi})=>downloadBlob(new Blob([vocalMidi(take).buffer],{type:'audio/midi'}),stem+'.mid')).catch(()=>E('sing.failed'))}>{t('sing.lyricMidi')} ↓</button><button className="desk-btn" onClick={sheet}>{t('sing.alignment')} ↓</button></div>{err&&<p role="alert">{t(err)}</p>}</div>;
}
