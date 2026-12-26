/* Hublot_Cheung */
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/useI18n';
import { useAgentStore,threadTitle } from '../store/useAgentStore';
import { useAppStore } from '../store/useAppStore';
import { DiffList } from './DiffList';
import { PROVIDER_PRESETS,providerSetupIssue } from '../agent/providerPresets';
import { sessionProvider } from '../core/testRoom';
import { MODEL_CHOICES,capabilities,depthKey,depthVendor,loadRouterLevels,tokenBudget,type Depth } from '../agent/capabilities';
import {ACCEPT,MAX_FILES,attachment,supported,reuseSource,isMusicFile} from '../agent/attachments';
import {ReferenceReceipt} from './ReferenceReceipt';
import {referenceTurn} from '../agent/referenceProducer';
import {audioUrls,searchIntent} from '../agent/onlineAudio';
import {CreativeProcess} from './CreativeProcess';
import {SourceShelf} from './SourceShelf';
import {useProjectStore} from '../store/useProjectStore';
import {formatBytes} from '../i18n';
import {useClipScope} from '../store/useClipScope';
import {canUploadOriginal,uploadOriginal} from '../agent/geminiFiles';
import type {Attachment,ProviderConfig} from '../agent/types';
import {VoiceInput} from './VoiceInput';
import {relayEligible} from '../agent/webRelay';
import {appUrl} from '../core/paths';
import {TurnAudition} from './TurnAudition';
import {VocalPlayer} from './VocalPlayer';
import {sameScore} from '../core/sameScore';
import {guideRequest,isLyricFile,localPerformance,usePerformance} from '../agent/performance';

export function AIPanel(){const active=useAgentStore(s=>s.activeThread);return <Conversation key={active}/>;}
function Conversation() {
  const { t,locale } = useI18n();
  const direct=useAppStore(s=>s.preferences.directCreate),updatePreferences=useAppStore(s=>s.updatePreferences);
  const project=useProjectStore(s=>s.project);
  const range=useClipScope(s=>s.range),scopeTrack=useProjectStore(s=>s.selectedTrackId),scopeClip=useProjectStore(s=>s.selectedClipId);
  const messages = useAgentStore((s) => s.messages);
  const busy = useAgentStore((s) => s.busy);
  const send = useAgentStore((s) => s.send);
  const apply = useAgentStore((s) => s.apply);
  const discard = useAgentStore((s) => s.discard);
  const clear = useAgentStore((s) => s.clear);
  const cancel = useAgentStore((s) => s.cancel);
  const personal=useAppStore(s=>s.providerConfig),providerConfig = sessionProvider(personal);
  const setConfig=useAppStore(s=>s.setProviderConfig),remove=useAgentStore(s=>s.remove);
  const profiles=useRef(new Map<string,ProviderConfig>());
  const vendor=depthVendor(providerConfig),key=depthKey(providerConfig);
  const [,refreshCatalog]=useState(0);
  useEffect(()=>{let active=true;if(vendor==='openrouter')void loadRouterLevels().then(()=>{if(active)refreshCatalog(n=>n+1);}).catch(()=>{});
    return ()=>{active=false;};},[vendor]);
  const caps=capabilities(providerConfig);
  const {threads,activeThread,loadingHistory,newThread,selectThread,renameThread,deleteThread,phase,percent,toolsDone,currentTool,liveSteps}=useAgentStore();
  const web=providerConfig.provider==='quick'||providerConfig.provider==='browser';
  const webName=(id:string,label:string)=>id==='quick'||id==='browser'?t('web.'+id):label;
  const saved=useAppStore(s=>s.preferences.modelDepths[key])??'auto';
  const depth=caps.depths.includes(saved)?saved:'auto';
  const setDepth=(choice:Depth)=>{
    const app=useAppStore.getState();app.updatePreferences({modelDepths:{...app.preferences.modelDepths,[key]:choice}});
  };
  const budgetMode=['gemini-budget','qwen-budget','budget'].includes(caps.mode);
  const [files,setFiles]=useState<Attachment[]>([]),[edit,setEdit]=useState('');
  const [reading,setReading]=useState(false),[query,Q]=useState('');
  const [shelf,setShelf]=useState(false),[fileProgress,setFileProgress]=useState('');
  const readingTask=useRef<AbortController|null>(null);
  useEffect(()=>()=>{readingTask.current?.abort();},[]);
  const fileRef=useRef<HTMLInputElement>(null),skillRef=useRef<HTMLInputElement>(null),textRef=useRef<HTMLTextAreaElement>(null);
  const setModal = useAppStore((s) => s.setModal);
  const showToast = useAppStore((s) => s.showToast);
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy,toolsDone]);

  const issue = providerSetupIssue(providerConfig);
  const submit = (text = input.trim()) => {
    if ((!text && !files.length) || busy||reading||loadingHistory) return;
    const prompt=text||(files.some(isMusicFile)?t('music.pitchPrompt'):t('chat.attachPrompt'));
    const action=referenceTurn(prompt,files.some(isMusicFile)||!!audioUrls(prompt).length);
    const local=action&&action!=='inspire'||searchIntent(prompt)!==undefined||!action&&!files.length&&localPerformance(prompt)||guideRequest(prompt).active&&files.some(a=>isMusicFile(a)||isLyricFile(a));
    if(!local&&files.some(a=>!supported(a,caps))){showToast(t('chat.unsupported'),'error');return;}
    void send({ prompt,attachments:files,depth:caps.depths.includes(depth)?depth:'auto',editId:edit });
    if(!issue||local){setInput('');setFiles(files.filter(a=>a.kind==='skill'));setEdit('');}
  };
  async function addFiles(items:File[],skill=false){
    if(!items.length||reading)return;
    if(items.length+files.length>MAX_FILES){showToast(t('chat.size'),'error');return;}
    const c=new AbortController();readingTask.current=c;setReading(true);try{
      const added:Attachment[]=[];for(const item of items){setFileProgress(item.name);added.push(await attachment(item,skill,{caps,signal:c.signal,progress:n=>setFileProgress(`${item.name} · ${n}%`)}));}
      c.signal.throwIfAborted();
      if(added.some(a=>!supported(a,caps)))throw Error('chat.unsupported');
      setFiles(old=>[...old,...added].slice(0,MAX_FILES));
    }catch(e){if(!c.signal.aborted){const key=e instanceof Error&&e.message.startsWith('chat.')?e.message:'chat.fileError';showToast(t(key),'error');}}
    finally{readingTask.current=null;setReading(false);setFileProgress('');}
  }
  async function upload(a:Attachment){
    if(reading||!window.confirm(t('chat.uploadConfirm',{name:a.name})))return;
    const c=new AbortController();readingTask.current=c;setReading(true);setFileProgress(a.name);
    try{const uploaded=await uploadOriginal(a,providerConfig,c.signal,p=>setFileProgress(`${a.name} → Gemini · ${p}%`));setFiles(items=>items.map(item=>item===a?uploaded:item));}
    catch{if(!c.signal.aborted)showToast(t('chat.uploadFailed'),'error');}
    finally{readingTask.current=null;setReading(false);setFileProgress('');}
  }

  const quickPrompts = [t('ai.quick1'), t('ai.quick2'), t('ai.quick3'), t('ai.quick4')];

  return (
    <aside className="ai-panel">
      <div className="ai-header">
        <div>
          <div className="ai-title-row">
            <h2>{t('ai.title')}</h2>
            <span className={`badge ${issue ? '' : 'success'}`}>
              {issue ? t('setup.unconfigured') : webName(providerConfig.provider,providerConfig.model)}
            </span>
          </div>
          <p className="muted small">{t('ai.subtitle')}</p>
        </div>
        <div className="ai-header-actions">
          <button className="btn btn-ghost btn-xs" aria-label={t('setup.configure')} onClick={() => setModal('modelSettings')}>
            ⚙
          </button>
          <button className="btn btn-ghost btn-xs" onClick={clear} disabled={busy || messages.length === 0}>
            {t('ai.clear')}
          </button>
        </div>
      </div>

      <details className="orbit-thread-menu"><summary>{t('space.threads')} · {threads.length}</summary><div className="thread-strip">
        <label>{t('space.threads')}<select aria-label={t('space.threads')} value={activeThread} disabled={busy||loadingHistory} onChange={e=>selectThread(e.target.value)}>
          {threads.map(row=><option key={row.id} value={row.id}>{threadTitle(row.id===activeThread?{...row,messages}:row,t('space.untitledChat'))}</option>)}
        </select></label>
        <button className="chat-chip" disabled={busy||loadingHistory} onClick={newThread} aria-label={t('space.newChat')} title={t('space.newChat')}>＋</button>
        <button className="chat-chip" disabled={busy||loadingHistory} aria-label={t('space.renameChat')} title={t('space.renameChat')} onClick={()=>{const n=window.prompt(t('space.renameChat'));if(n)renameThread(activeThread,n);}}>✎</button>
        <button className="chat-chip" disabled={busy||loadingHistory} aria-label={t('space.deleteChat')} title={t('space.deleteChat')} onClick={()=>{if(window.confirm(t('space.deleteChat')+'?'))deleteThread(activeThread);}}>×</button>
      </div>
      </details><div className="ai-messages" ref={scrollRef}>
        {issue && (
          <div className="model-setup-card">
            <span className="setup-symbol" aria-hidden="true">✦</span>
            <h3>{t('setup.title')}</h3>
            <p>{t('music.localAvailable')} {t(`setup.${issue}`)}</p>
            <div className="settings-actions-row">
              <button className="btn btn-primary btn-sm" onClick={() => setModal('modelSettings')}>{t('setup.configure')}</button>
              {providerConfig.provider === 'mock' && (
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void send({ offlineExample: true })}>
                  {t('setup.example')}
                </button>
              )}
            </div>
          </div>
        )}
        {messages.length === 0 && (
          <div className="ai-welcome">
            <img src={appUrl('brand/pupu-pulse.svg')} width="36" height="36" alt=""/>
            <p>{t(web?'web.'+providerConfig.provider+'Hint':'ai.welcome')}</p>
            <div className="ai-quick-prompts">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  className="quick-prompt"
                  disabled={busy}
                  onClick={() => submit(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => (
          <div key={message.id} className={`ai-msg ${message.role} ${message.isError ? 'error' : ''}`}>
            <div className="ai-bubble">
              <div className="ai-msg-content">{message.content}</div>
              {message.performance?.guide?.take&&<VocalPlayer take={message.performance.guide.take}/>}
              {message.performance&&<button className="desk-btn" disabled={busy} onClick={()=>{usePerformance.setState({item:message.performance});location.hash=message.performance?.guide?'sing':'tools';}}>{t(message.performance.guide?'sing.open':'orbit.toPerformance')} ↗</button>}
              {message.hits?.map(hit=><div className="online-hit" key={hit.url}><a href={hit.page} rel="noreferrer" target="_blank">{hit.name} ↗</a><small>{hit.credit} · {hit.license}</small><button className="chat-chip" disabled={busy} onClick={()=>void send({prompt:t('music.pitchPrompt')+' · '+hit.name,online:hit})}>{t('music.useResult')}</button></div>)}
              {message.referenceId&&message.referenceMode!=='inspire'&&<ReferenceReceipt id={message.referenceId} melody={message.referenceMode==='melody'||message.referenceMode==='accompany'}/>}
              {message.draft&&message.base&&(!message.referenceId||message.referenceMode==='inspire'||message.referenceMode==='accompany')&&<TurnAudition m={message}/>}
              {message.isError&&!message.referenceError&&<div className="message-tools">
                {providerConfig===personal&&relayEligible(personal)&&!personal.hostedRelay&&<button disabled={busy} onClick={()=>{
                  const user=messages.find(m=>m.id===message.turn&&m.role==='user');if(!user||!window.confirm(t('web.relayConfirm')))return;
                  setConfig({...personal,localBridge:false,hostedRelay:true,routingVersion:2});
                  void send({prompt:user.content,attachments:user.attachments,depth});
                }}>{t('web.retryRelay')}</button>}
                {providerConfig===personal&&(['quick','browser'] as const).filter(mode=>!(mode==='browser'&&message.model==='Qwen2.5-0.5B')).map(mode=><button key={mode} disabled={busy} onClick={()=>{
                  const user=messages.find(m=>m.id===message.turn&&m.role==='user');if(!user)return;
                  if(mode==='browser'&&!window.confirm(t('web.browserHint')))return;
                  void send({prompt:user.content,attachments:user.attachments,webMode:mode});
                }}>{t(mode==='quick'?'web.retryQuick':'web.retryBrowser')}</button>)}
                <button onClick={()=>setModal('modelSettings')}>{t('space.fixLink')}</button></div>}
              {message.role==='assistant'&&message.model&&!message.isError&&<small className="muted">{message.model==='Quick composer'?t('web.quick'):message.model}{message.depth&&message.depth!=='auto'?` · ${t('chat.depth')}: ${t('chat.'+message.depth)}`:''}</small>}
              {!!message.attachments?.length && <div className="message-files">{message.attachments.map((a,i)=><span key={i}>{a.name} · {message.localReference&&isMusicFile(a)?t('music.localOriginal'):a.delivery?t('chat.'+a.delivery):a.kind}{a.size?' · '+formatBytes(locale,a.size):''}</span>)}</div>}
              {!!message.steps?.length&&<CreativeProcess steps={message.steps}/>}
              {!!message.toolLog?.length && <details><summary>{t('chat.toolLog')} · {message.toolLog.length}</summary><ul>{message.toolLog.map((s,i)=><li key={i}>{s}</li>)}</ul></details>}
              {message.diff && message.status && (
                <div className={`ai-diff-card status-${message.status ?? 'pending'}`}>
                  <div className="ai-diff-head">
                    <span>{t(message.status==='applied'?'desk.appliedEdits':message.status==='discarded'?'ai.discarded':'ai.diffTitle')}</span>
                    <span className="badge">{message.diff.length}</span>
                  </div>
                  <DiffList diff={message.diff} t={t} />
                  {message.status === 'pending' && (
                    <div className="ai-diff-actions">
                      <button
                        className="btn btn-primary btn-xs"
                        onClick={() => {
                          apply(message.id);
                          if(useAgentStore.getState().messages.find(m=>m.id===message.id)?.status==='applied')showToast(t('ai.applied'), 'success');
                        }}
                      >
                        {t('ai.apply')}
                      </button>
                      <button
                        className="btn btn-ghost btn-xs"
                        onClick={() => {
                          discard(message.id);
                          showToast(t('ai.discarded'), 'info');
                        }}
                      >
                        {t('ai.discard')}
                      </button>
                    </div>
                  )}
                  {message.status === 'applied' && (
                    <div className="ai-diff-status success">✓ {t('ai.applied')}
                      {message.draft&&project.id===message.draft.id&&message===messages.filter(m=>m.status==='applied').at(-1)&&<button className="chat-chip" onClick={()=>{
                        const s=useProjectStore.getState();if(!sameScore(s.project,message.draft)||!sameScore(s.past.at(-1),message.base)){showToast(t('chat.undoLater'),'info');return;}
                        s.undo();useAgentStore.setState(s=>({messages:s.messages.map(m=>m.id===message.id?{...m,status:'pending'}:m)}));
                      }}>{t('chat.undoTurn')}</button>}</div>
                  )}
                  {message.status === 'discarded' && (
                    <div className="ai-diff-status muted">✕ {t('ai.discarded')}</div>
                  )}
                </div>
              )}
              <div className="message-tools">
                <button onClick={async()=>{try{await navigator.clipboard.writeText(message.content);showToast(t('chat.copied'),'success');}catch{showToast(t('chat.copyFail'),'error');}}}>{t('chat.copy')}</button>
                {message.role==='user'&&<><button disabled={busy} onClick={()=>{setEdit(message.id);setInput(message.content);setFiles(message.attachments??[]);textRef.current?.focus();}}>{t('chat.edit')}</button>
                  <button disabled={busy} onClick={()=>{if(window.confirm(t('chat.confirm'))){remove(message.id,true);setEdit('');setInput(message.content);setFiles(message.attachments??[]);}}}>{t('chat.withdraw')}</button></>}
                <button disabled={busy} onClick={()=>{remove(message.id);if(edit===message.id)setEdit('');}}>{t('chat.delete')}</button>
              </div>
            </div>
          </div>
        ))}

        {busy && (
          <div className="ai-msg assistant">
            <div className="ai-bubble ai-thinking">
              <span className="spinner" /> {phase?t('web.'+phase):t('ai.thinking')} {phase==='download'?`${percent??0}%`:''}
              {!!toolsDone&&<small role="status"> · {t('chat.working')}: {toolsDone} · {currentTool}</small>}
              <CreativeProcess live steps={liveSteps}/>
            </div>
          </div>
        )}
      </div>

      <div className="studio-composer">
        <details className="producer-moves"><summary>{t('music.moves')}</summary><div className="ref-actions">{['study','matchBass','studyRef','rebuildRef','inspireRef'].map(k=><button className="chat-chip" key={k} disabled={busy||reading||loadingHistory} onClick={()=>submit(t('music.'+k))}>{t('music.'+k)}</button>)}</div>
        {project.composition&&<p>{t('music.motif')} · {project.composition.motif.map(x=>x+1).join('–')}<br/>{t('music.degrees')} · {project.composition.degrees.map(x=>x+1).join('–')} · {t('music.'+project.composition.texture)}</p>}</details>
        {range?.projectId===project.id&&range.trackId===scopeTrack&&range.clipId===scopeClip&&<small className="scope-strip">{t('desk.scope')} · {project.tracks.find(t=>t.id===scopeTrack)?.name} · {range.from}–{range.to}</small>}
        <label className="creation-mode">{t('chat.mode')} <select value={direct?'direct':'preview'} disabled={busy} onChange={e=>updatePreferences({directCreate:e.target.value==='direct'})}><option value="direct">{t('chat.direct')}</option><option value="preview">{t('chat.review')}</option></select></label>
        {edit&&<div className="edit-banner">{t('chat.branch')} <button className="chat-chip" onClick={()=>{setEdit('');setInput('');setFiles([]);}}>{t('common.cancel')}</button></div>}
        {!!files.length&&<div className="message-files">{files.map((a,i)=><button className="chat-chip" key={i} onClick={()=>setFiles(files.filter((_,j)=>j!==i))}>{a.name} · {isMusicFile(a)&&!a.remote?t('music.localOriginal'):a.delivery?t('chat.'+a.delivery):a.kind}{a.size?' · '+formatBytes(locale,a.size):''} ×</button>)}</div>}
        {files.filter(a=>canUploadOriginal(a,providerConfig)).map(a=><button key={a.sourceId} className="chat-chip" disabled={busy||reading} onClick={()=>void upload(a)}>{t('chat.uploadOriginal',{name:a.name})}</button>)}
        {reading&&<div role="status">{fileProgress} <button className="chat-chip" onClick={()=>readingTask.current?.abort()}>{t('common.cancel')}</button></div>}
        <details className="audio-source-menu"><summary>{t('music.sourceMenu')}</summary><p>{t('music.sourceHelp')}</p><div className="ref-actions"><input aria-label={t('music.searchLabel')} placeholder={t('music.searchLabel')} value={query} onChange={e=>Q(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&query.trim()&&!busy){e.preventDefault();void send({prompt:t('music.searchLabel')+' · '+query,searchQuery:query});}}}/>
        <button className="chat-chip" disabled={busy||!query.trim()} onClick={()=>void send({prompt:t('music.searchLabel')+' · '+query,searchQuery:query})}>{t('music.searchRun')}</button>
        {!caps.media.includes('audio')&&typeof MediaRecorder!=='undefined'&&<VoiceInput canAudio disabled={busy||reading} onFile={f=>{setInput(t('music.pitchPrompt'));void addFiles([f]);}} onText={()=>{}} onError={()=>showToast(t('chat.voiceError'),'error')}/>}</div></details>
        {files.some(isMusicFile)&&<button className="chat-chip" disabled={busy||reading} onClick={()=>submit(t('music.pitchPrompt'))}>♫ {t('music.pitchPrompt')}</button>}
        <textarea
          ref={textRef}
          className="ai-input"
          rows={2}
          placeholder={t('chat.hint')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <details className="orbit-model-menu"><summary>{t('orbit.engine')} · {webName(providerConfig.provider,providerConfig.model)}{depth!=='auto'?' · '+t('chat.'+depth):''}</summary><div className="composer-models">
          <label>{t('chat.provider')}<select aria-label={t('chat.provider')} disabled={busy||providerConfig!==personal} value={providerConfig.provider} onChange={e=>{
            profiles.current.set(personal.provider,personal);const p=PROVIDER_PRESETS.find(p=>p.id===e.target.value)!;
            setConfig(profiles.current.get(p.id)??{provider:p.id,baseUrl:p.baseUrl,apiKey:'',model:p.model,proxyUrl:''});
          }}>{PROVIDER_PRESETS.map(p=><option key={p.id} value={p.id}>{webName(p.id,p.label)}</option>)}</select></label>
          <label>{t('chat.depth')}<select aria-label={t('chat.depth')} aria-describedby={caps.depths.length===1?'depth-note':undefined} value={depth} disabled={busy||caps.depths.length===1} onChange={e=>setDepth(e.target.value as Depth)}>{caps.depths.map(d=><option key={d} value={d}>{t('chat.'+d)}{budgetMode&&d!=='auto'&&d!=='none'?` · ${tokenBudget(d)} tokens`:''}</option>)}</select></label>
          {providerConfig.provider!=='mock'&&!web&&<label className="model-id">{t('chat.model')}<input list="studio-model-ids" aria-label={t('chat.model')} disabled={busy||providerConfig!==personal} value={providerConfig.model} onChange={e=>setConfig({...personal,model:e.target.value})}/><datalist id="studio-model-ids">{[...new Set([...(MODEL_CHOICES[personal.provider]??[]),PROVIDER_PRESETS.find(p=>p.id===personal.provider)?.model].filter(Boolean))].map(m=><option key={m} value={m}/>)}</datalist></label>}
        </div>
        {caps.depths.length===1&&<small id="depth-note" className="muted">{web?t(providerConfig.provider==='browser'?'chat.browserDepth':'web.instant'):t('chat.fixedDepth')}</small>}
        {providerConfig.provider==='browser'&&<small className="muted">{t('web.size')}</small>}
        </details><div className="composer-tools">
          <input ref={fileRef} hidden type="file" multiple accept={ACCEPT} onChange={e=>{void addFiles(Array.from(e.target.files??[]));e.target.value='';}}/>
          <input ref={skillRef} hidden type="file" accept=".md,.txt,.skill,.zip" onChange={e=>{void addFiles(Array.from(e.target.files??[]),true);e.target.value='';}}/>
          <button className="chat-chip" title={t('chat.size')} disabled={busy||reading} onClick={()=>fileRef.current?.click()}>＋ {t('chat.files')}</button>
          <button className="chat-chip" disabled={busy||reading} onClick={()=>setShelf(true)}>{t('chat.shelf')}</button>
          <button className="chat-chip" disabled={busy||reading} onClick={()=>skillRef.current?.click()}>◇ {t('chat.skills')}</button>
          <VoiceInput disabled={busy||reading} canAudio={caps.media.includes('audio')} onFile={f=>void addFiles([f])} onText={txt=>setInput(s=>[s,txt].filter(Boolean).join(' '))} onError={()=>showToast(t('chat.voiceError'),'error')}/>
          {busy ? (
            <button className="btn btn-ghost btn-sm" onClick={cancel}>
              {t('common.cancel')}
            </button>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={() => submit()} disabled={reading||(!input.trim()&&!files.length)}>
              {t('ai.send')}
            </button>
          )}
        </div>
      </div>
      {shelf&&<SourceShelf close={()=>setShelf(false)} add={async f=>{if(files.length>=MAX_FILES){showToast(t('chat.size'),'error');return;}const a=await reuseSource(f,caps);setFiles(v=>[...v,a]);}}/>}
    </aside>
  );
}
