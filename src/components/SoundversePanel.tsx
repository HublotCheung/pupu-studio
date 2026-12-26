/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {SoundverseClient,fieldsFor,publicOutput,type Connection,type Tool} from '../agent/soundverse';
import {workflowTools,needsFile} from '../agent/svWorkflows';
import {useI18n} from '../i18n/useI18n';
import {activeReference,sourceForReference} from '../audio/musicReferences';
import {useProjectStore} from '../store/useProjectStore';
import {createEmptyProject} from '../core/templates';
import {addAudioBufferToProject} from '../audio/audioImport';
import {midiMap,reconstruct} from '../audio/referenceScore';
import {putTake} from '../core/takes';
import {makeId} from '../core/id';
import {appUrl} from '../core/paths';
import {usePerformance} from '../agent/performance';
const persisted='pupu.soundverse.job.v1';
export function SoundversePanel({refresh,goTakes}:{refresh:()=>Promise<void>;goTakes:()=>void}){
  const {t}=useI18n(),d=(k:string)=>t('music.'+k);
  const currentId=useProjectStore(s=>s.project.id),handoff=usePerformance(s=>s.item?.owner===currentId?s.item:undefined);
  const [key,K]=useState(''),[via,V]=useState<Connection>('local'),[catalog,C]=useState<Tool[]>([]),[tid,T]=useState(''),[query,Q]=useState(''),[values,F]=useState<Record<string,string>>({}),[files,Files]=useState<Record<string,File>>({}),[license,L]=useState('royalty_free'),[consent,Allow]=useState(false),[busy,B]=useState(false),[msg,M]=useState(''),[task,Task]=useState(()=>{try{return localStorage.getItem(persisted)??'';}catch{return '';}}),[out,O]=useState<ReturnType<typeof publicOutput>>(),[links,Links]=useState<Record<string,string>>({}),[advanced,Advanced]=useState('');
  const ctl=useRef<AbortController|null>(null);useEffect(()=>()=>ctl.current?.abort(),[]);
  const [consentId,ConsentId]=useState(()=>{try{return localStorage.getItem('pupu.sv.voiceConsent')??'';}catch{return '';}});
  const retry=useRef<{sig:string;nonce:string;uploads:Map<File,string>}>();
  const tools=[...catalog,...workflowTools],tool=tools.find(x=>x.id===tid),matches=tools.filter(x=>(x.operation+' '+x.model).toLowerCase().includes(query.toLowerCase()));
  const act=async(fn:(client:SoundverseClient,s:AbortSignal)=>Promise<void>)=>{if(ctl.current||!key.trim())return;const c=ctl.current=new AbortController();B(true);M('');
    try{await fn(new SoundverseClient(key,via),c.signal);}catch(e){if(!c.signal.aborted)M(e instanceof TypeError?d('svNetwork'):e instanceof Error&&e.message.startsWith('music.')?t(e.message):String(e instanceof Error?e.message:e).slice(0,280));}
    finally{B(false);ctl.current=null;}};
  const pick=(v:string,source=tools)=>{T(v);F(Object.fromEntries(fieldsFor(source.find(x=>x.id===v)??{id:'',model:'',operation:''}).filter(f=>f.field.default!=null).map(f=>[f.key,typeof f.field.default==='object'?JSON.stringify(f.field.default):String(f.field.default)])));Files({});Advanced('');Allow(false);};
  const finish=async(c:SoundverseClient,id:string,s:AbortSignal)=>{const data=await c.wait(id,s,M);O(publicOutput(data));M(d('svDone'));};
  const load=()=>act(async(c,s)=>{const rows=await c.tools(s);C(rows);
    if(handoff){pick('route:midi-songs',[...rows,...workflowTools]);F({style:handoff.style,lyrics:handoff.lyrics});Files({midi_file_id:new File([new Uint8Array(handoff.midi).buffer],handoff.name+'.mid',{type:'audio/midi'})});}
    else pick((rows.find(x=>x.operation==='agent'&&x.model==='standard')??rows[0]??workflowTools[0]).id,[...rows,...workflowTools]);M(d('svCatalog')+' · '+rows.length);
  });
  const run=()=>act(async(c,s)=>{if(!tool||!consent)return;const payload:Record<string,unknown>=advanced.trim()?JSON.parse(advanced):{};
    if(!payload||typeof payload!=='object'||Array.isArray(payload))throw Error('music.svInvalid');
    for(const {key:k,field,required} of fieldsFor(tool)){
      if(files[k])continue;
      const v=values[k]?.trim();if(!v){if(required&&payload[k]===undefined)throw Error(`${d('required')}: ${k}`);continue;}
      const ty=Array.isArray(field.type)?field.type[0]:field.type;
      if(ty==='integer'||ty==='number'){const n=Number(v);if(!Number.isFinite(n)||ty==='integer'&&!Number.isInteger(n)||(field.minimum!=null&&n<field.minimum)||(field.maximum!=null&&n>field.maximum))throw Error(`${d('svInvalid')}: ${k}`);payload[k]=n;}
      else if(ty==='boolean')payload[k]=v==='true';else if(ty==='object'||ty==='array')payload[k]=needsFile(k)&&/^https:\/\//.test(v)?{url:v}:JSON.parse(v);else payload[k]=v;
    }
    if(tool.route==='/v1/voice-clones'&&(values.consent!=='true'||!values.rights_attestation?.trim()))throw Error('music.svConsent');
    if(tool.route==='/v1/audio-inpainting'&&(Boolean(payload.section)===(payload.start_seconds!=null&&payload.end_seconds!=null)))throw Error('music.svInvalid');
    const sig=JSON.stringify([tool.id,license,payload,Object.entries(files).map(([k,f])=>[k,f.name,f.size,f.lastModified])]);
    const prior=retry.current?.sig===sig?retry.current:{sig,nonce:crypto.randomUUID(),uploads:new Map<File,string>()};retry.current=prior;
    for(const [k,file] of Object.entries(files)){M(`${d('svUpload')} · ${file.name}`);let id=prior.uploads.get(file);if(!id){id=await c.upload(file,s);prior.uploads.set(file,id);}payload[k]=k.endsWith('_file_id')?id:{url:(await c.resolve(id,s)).url};}
    if(tool.route?.startsWith('/trace/')&&!(payload.search_type==='1:1'?payload.candidate_file_id:payload.candidate_dataset_name))throw Error('music.svInvalid');
    O(undefined);Links({});const r=await c.submit(tool,payload,license,prior.nonce,s);retry.current=undefined;Task(r.id);try{localStorage.setItem(persisted,r.id);if(r.consent){ConsentId(r.consent);localStorage.setItem('pupu.sv.voiceConsent',r.consent);}}catch{/* 本次仍可追踪 */}
    await finish(c,r.id,s);
  });
  return <section className="desk-card sv-workbench"><h2>Soundverse Enterprise · Agent One</h2><p>{d('svHint')}</p>
    {handoff&&<div className="performance-ready"><b>{t('orbit.scoreReady')} · {handoff.name}</b><small>MIDI · {handoff.notes} {t('desk.notes')}</small><button className="desk-btn" disabled={busy} onClick={()=>{usePerformance.setState({item:undefined});Files({});Allow(false);}}>{t('common.cancel')}</button></div>}
    <div className="reference-fields"><label>{d('svKey')}<input type="password" autoComplete="off" value={key} onChange={e=>{K(e.target.value);C([]);T('');O(undefined);Links({});}} disabled={busy}/></label><label>{d('svRoute')}<select value={via} disabled={busy} onChange={e=>V(e.target.value as Connection)}><option value="local">{d('svLocal')}</option><option value="direct">{d('svDirect')}</option></select></label>
    <button className="desk-btn" disabled={!key||busy} onClick={()=>void load()}>{d('svLoad')}</button></div>
    <small>{d('svConnect')} <a href={appUrl('connect/pupu-bridge.mjs')} download>pupu-bridge.mjs</a> · <a href="https://platform.soundverse.ai/docs/tool-catalog" target="_blank" rel="noreferrer">{d('svPricing')}</a></small>
    {!!catalog.length&&<fieldset className="sv-form" disabled={busy}><div className="reference-fields"><label>{d('svFilter')}<input value={query} onChange={e=>Q(e.target.value)}/></label><label>{d('svTool')}<select aria-label={d('svTool')} value={tid} onChange={e=>pick(e.target.value)}>{[...new Map([...(tool?[tool]:[]),...matches].map(x=>[x.id,x])).values()].map(x=><option key={x.id} value={x.id}>{x.operation} · {x.model}</option>)}</select></label><label>{d('svLicense')}<select value={license} onChange={e=>L(e.target.value)}>{['royalty_free','standard','distribution','sync','master'].map(x=><option key={x}>{x}</option>)}</select></label></div>
    {tool&&fieldsFor(tool).map(({key:k,field,required})=><div key={k}><label>{k}{required?' *':''}{field.enum?<select value={values[k]??''} onChange={e=>F({...values,[k]:e.target.value})}><option value="">—</option>{field.enum.map(v=><option key={String(v)}>{String(v)}</option>)}</select>:field.type==='boolean'?<select value={values[k]??''} onChange={e=>F({...values,[k]:e.target.value})}><option value="">—</option><option>true</option><option>false</option></select>:
      <input value={values[k]??''} type={field.type==='number'||field.type==='integer'?'number':'text'} placeholder={field.description?.slice(0,140)} onChange={e=>F({...values,[k]:e.target.value})}/>}</label>
      {needsFile(k)&&<div className="ref-actions"><input aria-label={k+' file'} type="file" onChange={e=>{const f=e.target.files?.[0];if(f)Files({...files,[k]:f});}}/><button className="desk-btn" onClick={()=>void act(async()=>{const ref=await activeReference(useProjectStore.getState().project);if(!ref)throw Error('music.needReference');const blob=await sourceForReference(ref);Files({...files,[k]:new File([blob],ref.name,{type:blob.type})});})}>{d('svUseRef')}</button>{files[k]?.name}</div>}</div>)}
    <details><summary>{d('svJson')}</summary><textarea aria-label={d('svJson')} value={advanced} onChange={e=>Advanced(e.target.value)} placeholder="{}"/></details>
    <label className="check-line"><input type="checkbox" checked={consent} onChange={e=>Allow(e.target.checked)}/>{d('svConsent')}</label><button className="desk-cta" disabled={!consent||!tool} onClick={()=>void run()}>{d('svRun')}</button></fieldset>}
    <div className="ref-actions">{busy?<button className="desk-btn" onClick={()=>ctl.current?.abort()}>{d('svStop')}</button>:task&&<button className="desk-btn" disabled={!key} onClick={()=>void act((c,s)=>finish(c,task,s))}>{d('svResume')}</button>}<span role="status">{msg}</span></div>
    {consentId&&<details><summary>{d('voiceConsent')}</summary><code>{consentId}</code><button className="desk-btn" disabled={!key||busy} onClick={()=>{if(confirm(d('revokeVoice')))void act(async(c,s)=>{await c.call('/v1/voice-clone-consents/'+encodeURIComponent(consentId)+'/revoke',s,{method:'POST'});ConsentId('');localStorage.removeItem('pupu.sv.voiceConsent');M(d('svDone'));});}}>{d('revokeVoice')}</button></details>}
    {out&&<div className="sv-results">{out.text&&<p>{out.text}</p>}{out.voiceId&&<code>{out.voiceId}</code>}{out.files.map(id=><div className="ref-actions" key={id}><code>{id.slice(0,16)}…</code>
      <button className="desk-btn" disabled={busy} onClick={()=>void act(async(c,s)=>{const r=await c.resolve(id,s);Links({...links,[id]:r.url});})}>{d('svResolve')}</button>
      {links[id]&&<a href={links[id]} target="_blank" rel="noreferrer">{d('svDownload')}</a>}
      <button className="desk-btn" disabled={busy} onClick={()=>void act(async(c,s)=>{const asset=await c.resolve(id,s);if(!/^(audio\/|application\/(?:x-midi|midi|octet-stream))/.test(asset.mime))throw Error('music.svNotAudio');const r=await fetch(asset.url,{credentials:'omit',referrerPolicy:'no-referrer',signal:s});if(!r.ok)throw Error('music.failed');
        const bytes=await r.arrayBuffer(),name='Soundverse · '+id.slice(0,8),isMidi=new TextDecoder().decode(bytes.slice(0,4))==='MThd';
        if(!isMidi&&!asset.mime.startsWith('audio/'))throw Error('music.svNotAudio');
        const song=isMidi?reconstruct(midiMap(bytes,name+'.mid')):(await addAudioBufferToProject({...createEmptyProject(name),tracks:[]},bytes,'Soundverse audio')).project;song.lengthBeats=Math.max(1,...song.tracks.flatMap(t=>t.clips.map(c=>c.startBeat+c.lengthBeats)));
        await putTake(song,{text:song.name,style:'cinematic',bars:Math.ceil(song.lengthBeats/4),bpm:song.bpm},makeId('cloud'),'A','Soundverse Enterprise');await refresh();goTakes();})}>{d('svImport')}</button></div>)}</div>}
  </section>;
}
