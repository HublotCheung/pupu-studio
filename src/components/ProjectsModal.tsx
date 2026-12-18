/* Hublot_Cheung */
import {useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/useI18n';
import {useAppStore} from '../store/useAppStore';
import {useProjectStore} from '../store/useProjectStore';
import {createEmptyProject} from '../core/templates';
import {archiveProject,emptyDirectory,folderPath,getDirectory,importCopy,listArchive,newFolder,removeArchive,saveDirectory,type ArchivedProject,type Directory} from '../core/projectLibrary';
import {deleteItem} from '../core/workspaceDb';
import {exportBundle,importProjectFile} from '../core/projectBundle';
import {downloadProjectJson} from '../audio/export';
import type {Project} from '../core/schema';

export function ProjectsModal(){
  const {t,locale}=useI18n(),project=useProjectStore(s=>s.project),replace=useProjectStore(s=>s.replaceProject);
  const close=useAppStore(s=>s.setModal),toast=useAppStore(s=>s.showToast);
  const [dir,setDir]=useState(emptyDirectory),[rows,setRows]=useState<ArchivedProject[]>([]),[folder,setFolder]=useState('*'),[query,setQuery]=useState(''),[busy,setBusy]=useState(true);
  const dialog=useRef<HTMLDialogElement>(null),file=useRef<HTMLInputElement>(null);
  const refresh=async()=>{const [d,r]=await Promise.all([getDirectory(),listArchive()]);setDir(d);setRows(r.sort((a,b)=>b.modified-a.modified));};
  const act=async(job:()=>Promise<void>)=>{setBusy(true);try{await job();await refresh();}catch(e){toast(t(e instanceof Error&&e.message.startsWith('space.')?e.message:'space.operationFailed'),'error');}finally{setBusy(false);}};
  useEffect(()=>{dialog.current?.showModal();void act(async()=>{await archiveProject(useProjectStore.getState().project);});},[]);
  const target=folder==='*'?'':folder;
  const storeWhere=async(p:Project,dest:string)=>{await archiveProject(p);await saveDirectory({...dir,locations:{...dir.locations,[p.id]:dest}});};
  async function renameFolder(){const n=window.prompt(t('space.rename'),dir.folders.find(f=>f.id===folder)?.name)?.trim();if(!n)return;
    const f=dir.folders.find(f=>f.id===folder)!;newFolder({...dir,folders:dir.folders.filter(x=>x.id!==f.id)},f.parent,n);
    await saveDirectory({...dir,folders:dir.folders.map(x=>x.id===f.id?{...x,name:n}:x)});}
  const filtered=rows.filter(r=>(folder==='*'||(dir.locations[r.project.id]??'')===folder)&&r.project.name.toLowerCase().includes(query.toLowerCase()));
  const dirs=[...dir.folders].sort((a,b)=>folderPath(dir,a.id).localeCompare(folderPath(dir,b.id),locale));
  const btn=(key:string,job:()=>Promise<void>,disabled=false)=><button type="button" className="btn btn-ghost btn-xs" disabled={busy||disabled} onClick={()=>void act(job)}>{t('space.'+key)}</button>;
  return <dialog className="project-library modal-card" ref={dialog} onCancel={()=>close(null)} aria-label={t('space.projects')}>
    <div className="modal-header"><div><h2>{t('space.projects')}</h2><p className="muted small">{t('space.libraryHint')}</p></div><button className="btn" onClick={()=>close(null)}>{t('common.close')}</button></div>
    <div className="library-tools">
      {btn('newProject',async()=>{const n=window.prompt(t('header.projectName'))?.trim();if(!n)return;
        const p=createEmptyProject(n,useAppStore.getState().preferences.defaultBpm);await storeWhere(p,target);replace(p,{pushHistory:false});close(null);})}
      <button className="btn btn-ghost btn-xs" disabled={busy} onClick={()=>file.current?.click()}>{t('header.import')}</button>
      <input hidden type="file" ref={file} accept=".json,.zip" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void act(async()=>{const p=await importProjectFile(f);await storeWhere(p,target);});}}/>
      <input className="input" aria-label={t('space.search')} placeholder={t('space.search')} value={query} onChange={e=>setQuery(e.target.value)}/>
    </div>
    <div className="library-split"><nav>
      {[{id:'*',name:t('space.all')},{id:'',name:t('space.root')},...dirs.map(d=>({id:d.id,name:folderPath(dir,d.id)}))].map(f=><button className={'settings-nav-item '+(folder===f.id?'active':'')} key={f.id} onClick={()=>setFolder(f.id)}>{f.name}</button>)}
      {btn('newFolder',async()=>{const n=window.prompt(t('space.folder'))?.trim();if(!n)return;const d=newFolder(dir,target,n);await saveDirectory(d);setFolder(d.folders.at(-1)!.id);})}
      {target&&<>{btn('rename',renameFolder)}{btn('delete',async()=>{if(dir.folders.some(d=>d.parent===folder)||rows.some(r=>dir.locations[r.project.id]===folder))throw Error('space.folderNotEmpty');
        if(!window.confirm(t('space.confirmDelete')))return;await saveDirectory({...dir,folders:dir.folders.filter(f=>f.id!==folder)});setFolder('*');})}</>}
    </nav><div className="library-rows" aria-busy={busy}>
      {!filtered.length&&!busy&&<p>{t('space.noProjects')}</p>}
      {filtered.map(({project:p,modified})=><article key={p.id}>
        <strong>{p.name||t('space.untitled')}</strong> {p.id===project.id&&<span className="badge">{t('space.current')}</span>}
        <p className="muted small">{folderPath(dir,dir.locations[p.id]??'')} · {p.bpm} BPM · {new Date(modified).toLocaleString(locale)}</p>
        <div className="library-tools">
          {btn('open',async()=>{replace(p,{pushHistory:false});close(null);},p.id===project.id)}
          {btn('rename',async()=>{const n=window.prompt(t('space.rename'),p.name)?.trim();if(!n)return;const changed={...p,name:n};if(p.id===project.id)useProjectStore.getState().mutate(v=>({...v,name:n}));await archiveProject(changed);})}
          {btn('duplicate',async()=>{const copy=importCopy({...p,name:`${p.name} (${t('space.copy')})`});await storeWhere(copy,dir.locations[p.id]??'');})}
          <select className="input input-sm" aria-label={t('space.move')} disabled={busy} value={dir.locations[p.id]??''} onChange={e=>{const to=e.target.value;void act(async()=>{await saveDirectory({...dir,locations:{...dir.locations,[p.id]:to}});});}}><option value="">{t('space.root')}</option>{dirs.map(f=><option key={f.id} value={f.id}>{folderPath(dir,f.id)}</option>)}</select>
          {btn('json',async()=>downloadProjectJson(p))}{btn('bundle',()=>exportBundle(p))}
          {btn('delete',async()=>{if(!window.confirm(t('space.confirmDelete')))return;await removeArchive(p.id);await deleteItem('threads:'+p.id);const locations={...dir.locations};delete locations[p.id];await saveDirectory({...dir,locations});},p.id===project.id)}
        </div></article>)}
    </div></div>
  </dialog>;
}
