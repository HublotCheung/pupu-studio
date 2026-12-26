/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {LOCALES} from '../i18n';
import {useI18n} from '../i18n/useI18n';
import {useAppStore} from '../store/useAppStore';
import {useProjectStore} from '../store/useProjectStore';
import {useAgentStore} from '../store/useAgentStore';
import {appUrl} from '../core/paths';
import {deleteTake,freshFromTake,getTake,putTake,starTake,takeList,type Brief,type TakeInfo} from '../core/takes';
import {listItems,writeItem,deleteItem} from '../core/workspaceDb';
import {makeId} from '../core/id';
import {createMidiClip} from '../core/project';
import type {MidiClip} from '../core/schema';
import {parseMidiFile} from '../audio/midi';
import {auditionProject,stopCue,useCue} from '../audio/cuePlayer';
import {composeTake} from '../agent/deskComposer';
import {sessionProvider} from '../core/testRoom';
import {providerSetupIssue} from '../agent/providerPresets';
import {DeskIcon} from './DeskIcon';
import {DeskTools} from './DeskTools';
import {detectBars,detectBpm,detectStyle} from '../agent/providers/mock';
import {parseSheet} from '../agent/productionSheet';
import {transcribeMelody} from '../audio/melodySketch';
import {decodeAudioArrayBuffer} from '../audio/loader';
import {usePeer} from '../core/peerSession';
import {captureSound,type SoundProfile} from '../core/soundProfile';
import {ReferenceLab} from './ReferenceLab';
import {PersonalStyle} from './PersonalStyle';
import {sampleGrammar,type StyleGrammar} from '../core/styleLearning';
import {PlaybackSeek} from './PlaybackSeek';
export type DeskPage='create'|'studio'|'takes'|'tools'|'reference';
const styles=['lofi','house','trap','synthwave','cinematic','world'] as const;
const named:Record<string,string>={lofi:'Lo-fi',house:'House',trap:'Trap',synthwave:'Synthwave',cinematic:'Cinematic',world:'World'};
const prompts=[{art:'lofi',style:'lofi',bpm:84,bars:16},{art:'night',style:'house',bpm:124,bars:16},{art:'score',style:'cinematic',bpm:76,bars:8}] as const;
const duration=(beats:number,bpm:number)=>{const sec=Math.round(beats*60/bpm);return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;};
const art=(name:string)=>appUrl('session-art/'+name+'.webp');
export function DeskRail({page,go}:{page:DeskPage;go:(p:DeskPage)=>void}){
  const {t}=useI18n(),setModal=useAppStore(s=>s.setModal);
  const connected=usePeer(s=>s.phase==='live'||s.phase==='conflict');
  return <aside className={'desk-rail '+(page==='studio'?'rail-mini':'')}>
    <button className="desk-brand" onClick={()=>go('create')} aria-label="Pupu Studio"><img src={appUrl('brand/pupu-pulse.svg')} width="42" height="42" alt=""/><strong>Pupu Studio</strong></button>
    <nav aria-label={t('desk.workspace')}>{(['create','reference','studio','takes','tools'] as const).map(n=><button key={n} className={page===n?'selected':''} aria-current={page===n?'page':undefined} onClick={()=>go(n)} title={t((n==='reference'?'music.':'desk.')+n)}><DeskIcon name={n==='reference'?'wave':n}/><span>{t((n==='reference'?'music.':'desk.')+n)}</span></button>)}</nav>
    <div className="rail-separator"/><nav aria-label={t('desk.collection')}>{(['projects','library','packs','settings'] as const).map((n,i)=><button key={n} onClick={()=>setModal(n)} title={t(['space.projects','header.library','header.packs','header.settings'][i])}><DeskIcon name={n}/><span>{t(['space.projects','header.library','header.packs','header.settings'][i])}</span></button>)}</nav>
    <div className="rail-credit"><span>{connected?'●':'HC'}</span><div><strong>Hublot_Cheung</strong><small>{connected?t('desk.peerIndicator'):'Pupu Studio'}</small></div></div>
  </aside>;
}
type StoredBrief={id:string;brief:Brief};
export function CreationDesk({page,go,play,stop,seek}:{page:Exclude<DeskPage,'studio'>;go:(p:DeskPage)=>void;play:()=>void;stop:()=>void;seek:(beat:number)=>void}){
  const {t,locale}=useI18n(),d=(k:string)=>t((k==='reference'?'music.':'desk.')+k),project=useProjectStore(s=>s.project),replace=useProjectStore(s=>s.replaceProject);
  const {setModal,setLocale,showToast}=useAppStore.getState(),playing=useAppStore(s=>s.isPlaying),personal=useAppStore(s=>s.providerConfig),cfg=sessionProvider(personal),agentBusy=useAgentStore(s=>s.busy);
  const [takes,U]=useState<TakeInfo[]>([]),[saved,Save]=useState<StoredBrief[]>([]),[fav,Fav]=useState(false),[search,Search]=useState('');
  const [profiles,Profiles]=useState<SoundProfile[]>([]),[profileId,Profile]=useState('');
  const [grammar,Grammar]=useState<StyleGrammar>();useEffect(()=>{try{const id=localStorage.getItem('pupu.selectedGrammar');if(id)void import('../core/workspaceDb').then(db=>db.readItem<StyleGrammar>('grammar:'+id)).then(Grammar).catch(()=>{});}catch{/* private browser */}},[]);
  const texture=useAppStore(s=>s.preferences.producerTexture),arc=useAppStore(s=>s.preferences.producerArc),setPrefs=useAppStore(s=>s.updatePreferences);
  const [brief,F]=useState<Brief>(()=>{try{const b=JSON.parse(localStorage.getItem('pupu.musicBrief.v1')??'null');if(b&&typeof b.text==='string'&&styles.includes(b.style)&&Number.isFinite(b.bpm)&&Number.isFinite(b.bars))return b;}catch{/* 首次使用 */}return {text:t('desk.idea1'),style:'lofi',bpm:84,bars:8};}),[count,C]=useState(2),[job,J]=useState(''),[status,Status]=useState(''),[ref,R]=useState<{clip:MidiClip;name:string}>();
  useEffect(()=>{try{localStorage.setItem('pupu.musicBrief.v1',JSON.stringify(brief));}catch{/* 仍可在本次页面内创作 */}},[brief]);
  const humInput=useRef<HTMLInputElement>(null);
  const [deskOverride,Override]=useState<'quick'|'browser'|null>(null);
  const active=useRef<AbortController|null>(null),input=useRef<HTMLTextAreaElement>(null),midiInput=useRef<HTMLInputElement>(null),cue=useCue(s=>s.id),cueLoading=useCue(s=>s.loading);
  const refresh=async()=>{U(await takeList());Save(await listItems<StoredBrief>('brief:'));Profiles(await listItems<SoundProfile>('sound:'));};
  useEffect(()=>{void refresh().catch(()=>Status(d('fail')));return()=>{active.current?.abort();stopCue();};},[]);
  const report=(e:unknown)=>{const m=e instanceof Error?e.message:'';Status(/^(desk|setup|orbit)\./.test(m)?t(m):m.length&&m.length<220?m:d('fail'));};
  const wrap=async(fn:()=>Promise<unknown>)=>{try{await fn();}catch(e){report(e);}};
  const fill=(b:Brief)=>{F({...b});go('create');setTimeout(()=>input.current?.focus(),0);};
  const changeText=(text:string)=>{const low=text.toLowerCase(),bars=parseSheet(text)?.reduce((n,s)=>n+s.bars,0)??detectBars(low),bpm=detectBpm(low),style=detectStyle(low);F(b=>({...b,text,...(bpm?{bpm}:{}),...(bars?{bars}:{}),...(style?{style}:{})}));};
  const stages=parseSheet(brief.text);
  const run=async()=>{
    if(active.current||!brief.text.trim()||!Number.isInteger(brief.bars)||brief.bars<1||brief.bars>64||!Number.isFinite(brief.bpm)||brief.bpm<40||brief.bpm>240)return;
    const using=deskOverride?{provider:deskOverride,model:deskOverride==='browser'?'Qwen2.5-0.5B':'Quick composer',baseUrl:'',apiKey:''}:cfg;
    if(using&&providerSetupIssue(using)){setModal('modelSettings');return;}
    const c=active.current=new AbortController(),g=makeId('group'),seed=crypto.getRandomValues(new Uint32Array(1))[0];let n=0;Status('');
    try{for(let i=0;i<count;i++){
      const letter=String.fromCharCode(65+i);J(`${d('generating')} ${letter} · ${i+1}/${count}`);
      await new Promise<void>(ok=>setTimeout(ok,0));const title=brief.text.trim().split(/[.!?。！？\n]/)[0].slice(0,42);
      let source=using?.provider==='quick'||!using?d('local'):using.model;
      const p=await composeTake(brief,i,(seed+i*7919)>>>0,title,locale,using,c.signal,ref?.clip,useAppStore.getState().preferences.modelDepths,profiles.find(x=>x.id===profileId),()=>{source=`${d('fallbackTake')} · ${using?.model}`;},{...(grammar?sampleGrammar(grammar,seed+i*7919):{}),...(texture!=='auto'?{texture}:{}),...(arc!=='auto'?{arc}:{})},(phase,n)=>{if(!c.signal.aborted)J(`${t('web.'+phase)}${n===undefined?'':' '+n+'%'} · ${letter}`);});
      c.signal.throwIfAborted();const row=await putTake(p,{...brief},g,letter,source);n++;U(prev=>[row,...prev]);
    }Status(t('desk.added',{n}));}catch(e){if(!c.signal.aborted)report(e);else Status(t('desk.added',{n}));}finally{J('');active.current=null;}
  };
  const saveSession=()=>wrap(async()=>{await putTake(project,{text:project.name,bpm:project.bpm,bars:Math.ceil(project.lengthBeats/4),style:'lofi'},makeId('snap'),'S',d('sessionCopy'));await refresh();Status(t('desk.added',{n:1}));});
  const open=async(row:TakeInfo)=>{if(agentBusy)return;const p=await getTake(row.id);stopCue();stop();replace(freshFromTake(p),{pushHistory:false});useAppStore.getState().setActiveTab('arrangement');go('studio');};
  const rowView=(row:TakeInfo,full=false)=><article key={row.id} className="take-row">
    <button className={'take-listen '+(cue===row.id?'on':'')} title={d('preview')} aria-label={`${d('preview')} ${row.letter} ${row.title}`} onClick={()=>void wrap(async()=>auditionProject(row.id,await getTake(row.id)))}>{cue===row.id&&cueLoading?'…':<DeskIcon name={cue===row.id?'stop':'play'} size={16}/>}</button>
    <div className="take-info"><span className="take-letter">TAKE {row.letter}</span><strong title={row.title}>{row.title}</strong><small>{row.bpm} BPM · {row.tracks} {d('tracks')} · {duration(row.beats,row.bpm)}</small></div>
    <button className={'icon-action '+(row.star?'star-on':'')} aria-label={d(row.star?'unstar':'star')} title={d(row.star?'unstar':'star')} onClick={()=>void wrap(async()=>{await starTake(row);await refresh();})}><DeskIcon name="star" size={16}/></button>
    <button className="icon-action" disabled={agentBusy} title={d('openTake')} aria-label={d('openTake')} onClick={()=>void wrap(()=>open(row))}><DeskIcon name="arrow"/></button>
    {full&&<div className="take-bottom"><small>{row.model}</small><button onClick={()=>fill(row.brief)}>{d('reuse')}</button><button onClick={()=>{if(confirm(t('space.confirmDelete')))void wrap(async()=>{if(cue===row.id)stopCue();await deleteTake(row.id);await refresh();});}}>{t('space.delete')}</button></div>}
  </article>;
  const visible=takes.filter(v=>(!fav||v.star)&&`${v.title} ${v.model} ${v.brief.style}`.toLowerCase().includes(search.toLowerCase()));
  return <main className="desk-page"><div className="desk-top"><span><img className="mobile-pulse" src={appUrl('brand/pupu-pulse.svg')} alt="Pupu Studio"/>{d('workspace')} <DeskIcon name="chevron" size={12}/> <b>{d(page)}</b></span><div><i className="local-dot"/>{d('private')}<select aria-label={t('settings.language')} value={locale} onChange={e=>setLocale(e.target.value as typeof locale)}>{LOCALES.map(l=><option key={l.id} value={l.id}>{l.label}</option>)}</select></div></div>
    <div className="desk-scroll"><div className={"desk-body orbit-page orbit-"+page}><header className="desk-heading"><h1>{page==='create'?t('orbit.question'):d(page)}</h1><p>{page==='create'?t('orbit.intro'):page==='reference'?t('music.intro'):d(page==='takes'?'librarySub':'toolsSub')}</p><details className="mobile-desk-menu"><summary>{d('more')}</summary><div>{(['projects','library','packs','settings'] as const).map((n,i)=><button key={n} onClick={e=>{const d=e.currentTarget.closest('details');if(d)d.open=false;setModal(n);}}>{t(['space.projects','header.library','header.packs','header.settings'][i])}</button>)}</div></details></header>
    {page==='create'&&<>
      <div className="desk-duo"><section className="desk-card brief-card"><div className="desk-section-head"><h2>{d('brief')}</h2><button className="example-brief" disabled={!!job} onClick={()=>fill({text:t('orbit.example'),bpm:96,bars:12,style:'lofi'})}>{t('orbit.exampleButton')} ↗</button></div>
        <div className="engine-strip"><label>{t('orbit.engine')}<select aria-label={t('orbit.engine')} disabled={!!job||cfg!==personal} value={deskOverride??cfg.provider} onChange={e=>{const v=e.target.value;if(v==='settings'){setModal('modelSettings');return;}if(!['quick','browser'].includes(cfg.provider)){Override(v===cfg.provider?null:v as 'quick'|'browser');}else{Override(null);useAppStore.getState().setProviderConfig({provider:v,model:v==='browser'?'Qwen2.5-0.5B':'Quick composer',baseUrl:'',apiKey:''});}}}>{!['quick','browser'].includes(cfg.provider)&&<option value={cfg.provider}>{cfg.model}</option>}<option value="browser">{t('orbit.webEngine')}</option><option value="quick">{t('orbit.quickEngine')}</option><option value="settings">{t('orbit.configure')}</option></select></label></div>
        <textarea ref={input} aria-label={d('prompt')} maxLength={1200} placeholder={d('hint')} value={brief.text} onChange={e=>changeText(e.target.value)}/>
        {stages&&<div className="orbit-form-strip" aria-label={t('orbit.form')}>{stages.map((s,i)=><span key={i} style={{flexGrow:s.bars}}>{t('section.'+s.name)} <b>{s.bars}</b></span>)}</div>}
        <fieldset disabled={!!job} className="desk-inputs knobs"><label>{d('style')}<select aria-label={d('style')} value={brief.style} onChange={e=>F({...brief,style:e.target.value as Brief['style']})}>{styles.map(s=><option value={s} key={s}>{named[s]}</option>)}</select></label>
        <label>BPM<input type="number" min={40} max={240} value={brief.bpm||''} onChange={e=>F({...brief,bpm:+e.target.value})}/></label><label>{d('bars')}<input type="number" min={1} max={64} value={brief.bars||''} onChange={e=>F({...brief,bars:+e.target.value})}/></label><label>{d('versions')}<select aria-label={d('versions')} value={count} onChange={e=>C(+e.target.value)}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label></fieldset>
        <details className="orbit-advanced"><summary>{t('orbit.options')}</summary>
        <div className="brief-options"><button onClick={()=>go('reference')}><DeskIcon name="wave" size={14}/>{t('music.listen')}</button><button onClick={()=>midiInput.current?.click()}><DeskIcon name="note" size={14}/>{ref?ref.name:d('midiRef')}</button>{ref&&<button aria-label={t('space.delete')} onClick={()=>R(undefined)}>×</button>}
          <input type="file" hidden ref={midiInput} accept=".midi,.mid" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void wrap(async()=>{if(f.size>16*1024**2)throw Error('desk.fail');const parsed=parseMidiFile(await f.arrayBuffer()),notes=parsed.notes.filter(n=>typeof n.pitch==='number');if(!notes.length)throw Error('desk.emptyRange');R({clip:createMidiClip(0,parsed.bars*4,notes),name:f.name});if(parsed.bpm)F(b=>({...b,bpm:Math.max(40,Math.min(240,Math.round(parsed.bpm!)))}));});}}/>
          <button disabled={!brief.text.trim()} onClick={()=>void wrap(async()=>{const id=makeId('brief');await writeItem('brief:'+id,{id,brief});await refresh();Status(d('savedBrief')+' ✓');})}><DeskIcon name="save" size={14}/>{d('saveBrief')}</button>
          <button title={d('humHint')} onClick={()=>humInput.current?.click()}><DeskIcon name="wave" size={14}/>{d('hum')}</button>
          <input ref={humInput} type="file" hidden accept="audio/*" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void wrap(async()=>{if(f.size>32*1024**2)throw Error('desk.fail');const audio=await decodeAudioArrayBuffer(await f.arrayBuffer());R({clip:transcribeMelody(audio.getChannelData(0),audio.sampleRate,brief.bpm),name:f.name});});}}/>
          <button title={t('setup.configure')} onClick={()=>setModal('modelSettings')}><DeskIcon name="settings" size={14}/>{cfg.provider==='quick'?t('web.quick'):t('chat.model')}</button></div>
        <details className="sound-library"><summary>{d('soundProfile')}{profileId?' · '+profiles.find(v=>v.id===profileId)?.name:''}</summary><p>{d('soundHint')}</p><select aria-label={d('soundProfile')} value={profileId} onChange={e=>{Profile(e.target.value);const v=profiles.find(p=>p.id===e.target.value);if(v)F(b=>({...b,bpm:v.bpm}));}}><option value="">{d('style')}</option>{profiles.map(v=><option key={v.id} value={v.id}>{v.name} · {v.bpm} BPM</option>)}</select><button className="desk-btn" onClick={()=>void wrap(async()=>{const sound=captureSound(project);await writeItem('sound:'+sound.id,sound);await refresh();Profile(sound.id);F(b=>({...b,bpm:sound.bpm}));})}>{d('captureSound')}</button>{profileId&&<button className="desk-btn" onClick={()=>void wrap(async()=>{await deleteItem('sound:'+profileId);Profile('');await refresh();})}>{t('space.delete')}</button>}</details>
        <details className="sound-library"><summary>{t('music.producer')}</summary><div className="reference-fields"><label>{t('music.texture')}<select value={texture} onChange={e=>setPrefs({producerTexture:e.target.value as typeof texture})}>{['auto','sparse','balanced','driving'].map(v=><option key={v} value={v}>{t('music.'+v)}</option>)}</select></label><label>{t('music.arc')}<select value={arc} onChange={e=>setPrefs({producerArc:e.target.value as typeof arc})}>{['auto','build','waves','release'].map(v=><option key={v} value={v}>{t('music.'+v)}</option>)}</select></label></div></details>
        <PersonalStyle selected={grammar?.id??''} onSelect={g=>{Grammar(g);try{localStorage.setItem('pupu.selectedGrammar',g?.id??'');}catch{}if(g)F(b=>({...b,bpm:g.bpm}));}}/>
        </details>
        {(deskOverride??cfg.provider)==='browser'&&<small className="model-download-note">{t('orbit.download')}</small>}
        <button className="desk-cta" disabled={!job&&(!brief.text.trim()||brief.bpm<40||brief.bpm>240||brief.bars<1||brief.bars>64)} onClick={()=>job?active.current?.abort():void run()}>{job?`${job} · ${t('common.cancel')}`:d('generate')} <DeskIcon name="arrow" size={16}/></button>
      </section>
      <section className="session-banner"><img className="session-artwork" src={art('hero')} alt=""/><div><span className="session-label"><i/>{d('current')}</span><h2>{project.name}</h2><p>{project.bpm} BPM <i/> {project.key} {project.scale} <i/> {project.tracks.length} {d('tracks')} <i/> {duration(project.lengthBeats,project.bpm)}</p>
        <div><button className="hero-play" onClick={()=>{stopCue();play();}}><DeskIcon name={playing?'pause':'play'} size={15}/>{playing?d('pause'):d('listen')}</button><button className="hero-edit" onClick={()=>go('studio')}>{d('edit')} <DeskIcon name="arrow" size={16}/></button></div><PlaybackSeek onSeek={seek}/></div></section>
      </div>
      <div className="desk-secondary"><section className="desk-card takes-peek"><div className="desk-section-head"><h2>{d('recent')}</h2><button onClick={()=>go('takes')}>{d('seeAll')} ↗</button></div>
      {takes.length?takes.slice(0,3).map(r=>rowView(r)):<div className="empty-takes"><DeskIcon name="takes" size={28}/><strong>{d('none')}</strong><p>{d('noneBody')}</p><button onClick={()=>void saveSession()}>{d('saveTake')} ↗</button></div>}</section>
      <section className="inspiration"><h2>{d('starts')}</h2><div className="inspo-grid">{prompts.map((a,i)=><button key={a.art} onClick={()=>fill({text:d('idea'+(i+1)),bpm:a.bpm,style:a.style,bars:a.bars})}>
        <img src={art(a.art)} alt="" loading="lazy"/><div><strong>{d('preset'+(i+1))}</strong><small>{named[a.style]} · {a.bpm} BPM</small></div><DeskIcon name="arrow" size={16}/></button>)}</div></section></div>
      {!!saved.length&&<section className="saved-briefs"><h2>{d('savedBrief')}</h2>{saved.map(s=><div key={s.id}><button onClick={()=>fill(s.brief)}>{s.brief.text}</button><button aria-label={t('space.delete')} onClick={()=>void wrap(async()=>{await deleteItem('brief:'+s.id);await refresh();})}>×</button></div>)}</section>}
    </>}
    {page==='takes'&&<section className="desk-card"><div className="desk-filters"><input aria-label={t('space.search')} placeholder={t('space.search')} value={search} onChange={e=>Search(e.target.value)}/><label className="check-line"><input type="checkbox" checked={fav} onChange={e=>Fav(e.target.checked)}/>{d('starred')}</label><button className="desk-btn" onClick={()=>void saveSession()}>{d('saveTake')}</button></div>
       {visible.length?visible.map(r=>rowView(r,true)):<p className="empty-takes">{d('none')}</p>}</section>}
    {page==='tools'&&<DeskTools refresh={refresh} goTakes={()=>go('takes')}/>}
    {page==='reference'&&<ReferenceLab key={project.id} refresh={refresh} goTakes={()=>go('takes')}/>}
    {status&&<p className="desk-status" role="status">{status}<button aria-label={t('common.close')} onClick={()=>Status('')}>×</button></p>}
    </div></div></main>;
}
