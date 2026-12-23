/* Hublot_Cheung */
import { create } from 'zustand';
import { getAutosaveIntervalSec } from '../core/preferences';
import { ProjectSchema, safeParseProject, type Project } from '../core/schema';
import { createDemoProject } from '../core/templates';
import {archiveProject,getArchive} from '../core/projectLibrary';

const STORAGE_KEY = 'pupu.project.v1';
const MAX_HISTORY = 50;
let pendingProject: Project | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
const ACTIVE_KEY='pupu.workspace.activeProject';
function storageError(){if(typeof window!=='undefined')window.dispatchEvent(new Event('pupu-storage-error'));}
function archive(p:Project){if(typeof indexedDB!=='undefined')void archiveProject(p).catch(storageError);}

export function flushProjectPersistence(): void {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (!pendingProject) return;
  archive(pendingProject);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pendingProject));
    }
  } catch {
    // 独立的 IndexedDB 项目副本仍可用于恢复。
    try{localStorage.removeItem(STORAGE_KEY);}catch{/* 存储被禁用 */}
  }
  pendingProject = null;
}

function loadInitialProject(): Project {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = safeParseProject(JSON.parse(raw));
        if (parsed.success) return parsed.data;
      }
    }
  } catch {
    // fall through to demo project
  }
  return createDemoProject();
}

function persistProject(project: Project): void {
  pendingProject = project;
  const intervalSec = getAutosaveIntervalSec();
  if (intervalSec <= 0) {
    flushProjectPersistence();
    return;
  }
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(flushProjectPersistence, intervalSec * 1000);
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', flushProjectPersistence);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushProjectPersistence();
  });
}

export interface ProjectState {
  project: Project;
  past: Project[];
  future: Project[];
  selectedTrackId: string | null;
  selectedClipId: string | null;
  mutate: (updater: (project: Project) => Project) => void;
  applyDraft: (draft: Project) => void;
  replaceProject: (project: Project, options?: { pushHistory?: boolean }) => void;
  undo: () => void;
  redo: () => void;
  selectClip: (trackId: string | null, clipId: string | null) => void;
  selectTrack: (trackId: string | null) => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

const initial = loadInitialProject();
/** 首次打开先迁移旧工程；若上次卸载时 IndexedDB 尚在写，优先使用同步检查点。 */
export async function restoreWorkspace(){
  if(typeof indexedDB==='undefined')return;
  try{
    const active=localStorage.getItem(ACTIVE_KEY);
    const checkpoint=localStorage.getItem(STORAGE_KEY);
    if(active&&(!checkpoint||initial.id!==active)){
      const row=await getArchive(active);
      if(row){const p=ProjectSchema.parse(row.project);useProjectStore.setState({project:p,past:[],future:[],selectedTrackId:p.tracks[0]?.id??null,selectedClipId:p.tracks[0]?.clips[0]?.id??null});return;}
    }
    await archiveProject(initial);localStorage.setItem(ACTIVE_KEY,initial.id);
    if(!checkpoint)localStorage.setItem(STORAGE_KEY,JSON.stringify(initial));
  }catch{storageError();}
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  project: initial,
  past: [],
  future: [],
  selectedTrackId: initial.tracks[0]?.id ?? null,
  selectedClipId: initial.tracks[0]?.clips[0]?.id ?? null,

  mutate(updater) {
    const { project, past } = get();
    let next: Project;
    try {
      next = ProjectSchema.parse(updater(project));
    } catch (err) {
      console.error('Invalid project mutation rejected', err);
      return;
    }
    if (JSON.stringify(next) === JSON.stringify(project)) return;
    set({
      project: next,
      past: [...past.slice(-(MAX_HISTORY - 1)), project],
      future: [],
    });
    persistProject(next);
  },

  applyDraft(draft) {
    const { project, past } = get();
    let next: Project;
    try {
      next = ProjectSchema.parse(draft);
    } catch (err) {
      console.error('Invalid draft rejected', err);
      return;
    }
    set({
      project: next,
      past: [...past.slice(-(MAX_HISTORY - 1)), project],
      future: [],
    });
    persistProject(next);
    const selectedTrack = next.tracks.find((t) => t.id === get().selectedTrackId);
    if (!selectedTrack) {
      set({ selectedTrackId: next.tracks[0]?.id ?? null, selectedClipId: null });
    }
  },

  replaceProject(project, options) {
    const { project: current, past } = get();
    const validated = ProjectSchema.parse(project);
    const push = options?.pushHistory !== false;
    const switching=current.id!==validated.id;
    if(switching){archive(current);try{localStorage.setItem(ACTIVE_KEY,validated.id);}catch{/* 存储不可用 */}}
    set({
      project: validated,
      past: switching?[]:push ? [...past.slice(-(MAX_HISTORY - 1)), current] : past,
      future: [],
      selectedTrackId: validated.tracks[0]?.id ?? null,
      selectedClipId: validated.tracks[0]?.clips[0]?.id ?? null,
    });
    persistProject(validated);
    if(switching)flushProjectPersistence();
  },

  undo() {
    const { past, project, future } = get();
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    set({
      project: previous,
      past: past.slice(0, -1),
      future: [project, ...future],
    });
    persistProject(previous);
  },

  redo() {
    const { future, project, past } = get();
    if (future.length === 0) return;
    const next = future[0];
    set({
      project: next,
      past: [...past, project],
      future: future.slice(1),
    });
    persistProject(next);
  },

  selectClip(trackId, clipId) {
    set({ selectedTrackId: trackId, selectedClipId: clipId });
  },

  selectTrack(trackId) {
    const track=get().project.tracks.find(t=>t.id===trackId),current=get().selectedClipId;
    set({ selectedTrackId: trackId, selectedClipId:track?.clips.some(c=>c.id===current)?current:track?.clips[0]?.id??null });
  },

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,
}));
