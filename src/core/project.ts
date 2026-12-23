/* Hublot_Cheung */
import { makeId } from './id';
import { ProjectSchema, type AudioClip, type Bus, type Clip, type EffectSlot, type MidiClip, type Note, type Project, type Section, type Track } from './schema';
import { defaultParams } from './devices';
import type { ParamValue } from './schema';

export function cloneProject(project: Project): Project {
  return JSON.parse(JSON.stringify(project)) as Project;
}

function commit(project: Project, mutate: (draft: Project) => void): Project {
  const draft = cloneProject(project);
  mutate(draft);
  return ProjectSchema.parse(draft);
}

export function updateProjectMeta(
  project: Project,
  patch: Partial<Pick<Project, 'name' | 'bpm' | 'key' | 'scale' | 'lengthBeats' | 'timeSignature'>>,
): Project {
  return commit(project, (draft) => {
    Object.assign(draft, patch);
  });
}

export function createMidiClip(startBeat: number, lengthBeats: number, notes: Note[] = []): MidiClip {
  return { id: makeId('clip'), kind: 'midi', startBeat, lengthBeats, notes };
}

export function createAudioClip(
  assetId: string,
  startBeat: number,
  lengthBeats: number,
  partial: Partial<Omit<AudioClip, 'id' | 'kind' | 'assetId' | 'startBeat' | 'lengthBeats'>> = {},
): AudioClip {
  return {
    id: makeId('clip'),
    kind: 'audio',
    startBeat,
    lengthBeats,
    assetId,
    offsetBeat: 0,
    gain: 1,
    fadeInBeats: 0,
    fadeOutBeats: 0,
    pitchSemitones: 0,
    loop: false,
    ...partial,
  };
}

export function createEffectSlot(device: string, params?: Record<string, ParamValue>, preset?: string): EffectSlot {
  return {
    id: makeId('fx'),
    device,
    preset,
    params: { ...defaultParams(device), ...(params ?? {}) },
    bypass: false,
  };
}

export function createTrack(input: {
  name: string;
  kind: Track['kind'];
  device: string;
  preset: string;
  params?: Record<string, ParamValue>;
}): Track {
  return {
    id: makeId('trk'),
    name: input.name,
    kind: input.kind,
    instrument: { device: input.device, preset: input.preset, params: input.params },
    inserts: [],
    sends: [],
    volume: 0.8,
    pan: 0,
    mute: false,
    solo: false,
    clips: [],
  };
}

export function addTrack(
  project: Project,
  input: { name: string; kind: Track['kind']; device: string; preset: string; params?: Record<string, ParamValue> },
): Project {
  return commit(project, (draft) => {
    draft.tracks.push(createTrack(input));
  });
}

export function updateTrack(
  project: Project,
  trackId: string,
  patch: Partial<Pick<Track, 'name' | 'volume' | 'pan' | 'mute' | 'solo' | 'inserts' | 'sends' | 'instrument'>>,
): Project {
  return commit(project, (draft) => {
    const track = draft.tracks.find((t) => t.id === trackId);
    if (!track) return;
    Object.assign(track, patch);
  });
}

export function removeTrack(project: Project, trackId: string): Project {
  return commit(project, (draft) => {
    draft.tracks = draft.tracks.filter((t) => t.id !== trackId);
    draft.automation = draft.automation.filter((a) => a.target.trackId !== trackId);
  });
}

export function setTrackPreset(
  project: Project,
  trackId: string,
  device: string,
  preset: string,
  params?: Record<string, ParamValue>,
): Project {
  return commit(project, (draft) => {
    const track = draft.tracks.find((t) => t.id === trackId);
    if (!track) return;
    track.instrument = { device, preset, params };
  });
}

export function addClip(project: Project, trackId: string, clip: Clip): Project {
  return commit(project, (draft) => {
    const track = draft.tracks.find((t) => t.id === trackId);
    if (!track) return;
    track.clips.push(clip);
  });
}

export function removeClip(project: Project, trackId: string, clipId: string): Project {
  return commit(project, (draft) => {
    const track = draft.tracks.find((t) => t.id === trackId);
    if (!track) return;
    track.clips = track.clips.filter((c) => c.id !== clipId);
  });
}

export function moveClip(project: Project, trackId: string, clipId: string, startBeat: number): Project {
  return commit(project, (draft) => {
    const clip = draft.tracks.find((t) => t.id === trackId)?.clips.find((c) => c.id === clipId);
    if (!clip) return;
    clip.startBeat = Math.max(0, startBeat);
  });
}

export function trimClip(project: Project, trackId: string, clipId: string, lengthBeats: number): Project {
  return commit(project, (draft) => {
    const clip = draft.tracks.find((t) => t.id === trackId)?.clips.find((c) => c.id === clipId);
    if (!clip) return;
    clip.lengthBeats = Math.max(0.25, lengthBeats);
  });
}

export function updateAudioClip(
  project: Project,
  trackId: string,
  clipId: string,
  patch: Partial<Omit<AudioClip, 'id' | 'kind'>>,
): Project {
  return commit(project, (draft) => {
    const clip = draft.tracks.find((t) => t.id === trackId)?.clips.find((c) => c.id === clipId);
    if (!clip || clip.kind !== 'audio') return;
    Object.assign(clip, patch);
  });
}

export function splitClip(project: Project, trackId: string, clipId: string, atBeat: number): Project {
  return commit(project, (draft) => {
    const track = draft.tracks.find((t) => t.id === trackId);
    const clip = track?.clips.find((c) => c.id === clipId);
    if (!track || !clip) return;
    const offset = atBeat - clip.startBeat;
    if (offset <= 0.05 || offset >= clip.lengthBeats - 0.05) return;
    const leftLength = offset;
    const rightLength = clip.lengthBeats - offset;
    if (clip.kind === 'midi') {
      const leftNotes = clip.notes
        .filter((n) => n.startBeat < leftLength)
        .map((n) => ({ ...n, id: makeId('n'), durationBeats: Math.min(n.durationBeats, leftLength - n.startBeat) }))
        .filter((n) => n.durationBeats > 0.01);
      const rightNotes = clip.notes
        .filter((n) => n.startBeat + n.durationBeats > leftLength)
        .map((n) => ({
          ...n,
          id: makeId('n'),
          startBeat: Math.max(0, n.startBeat - leftLength),
          durationBeats: Math.max(0.05, Math.min(n.durationBeats, n.startBeat + n.durationBeats - leftLength)),
        }));
      clip.lengthBeats = leftLength;
      clip.notes = leftNotes;
      track.clips.push({
        id: makeId('clip'),
        kind: 'midi',
        startBeat: clip.startBeat + leftLength,
        lengthBeats: rightLength,
        notes: rightNotes,
      });
    } else {
      const rightClip: AudioClip = {
        ...clip,
        id: makeId('clip'),
        startBeat: clip.startBeat + leftLength,
        lengthBeats: rightLength,
        offsetBeat: clip.offsetBeat + leftLength,
      };
      clip.lengthBeats = leftLength;
      track.clips.push(rightClip);
    }
  });
}

export function duplicateClip(
  project: Project,
  trackId: string,
  clipId: string,
  offsetBeats: number,
): Project {
  return commit(project, (draft) => {
    const track = draft.tracks.find((t) => t.id === trackId);
    const clip = track?.clips.find((c) => c.id === clipId);
    if (!track || !clip) return;
    const copy = JSON.parse(JSON.stringify(clip)) as Clip;
    copy.id = makeId('clip');
    copy.startBeat = Math.max(0, clip.startBeat + offsetBeats);
    if (copy.kind === 'midi') {
      copy.notes = copy.notes.map((n) => ({ ...n, id: makeId('n') }));
    }
    track.clips.push(copy);
  });
}

export function writeNotes(project: Project, trackId: string, clipId: string, notes: Note[]): Project {
  return commit(project, (draft) => {
    const clip = draft.tracks.find((t) => t.id === trackId)?.clips.find((c) => c.id === clipId);
    if (!clip || clip.kind !== 'midi') return;
    clip.notes = notes;
  });
}

export function addNote(project: Project, trackId: string, clipId: string, note: Note): Project {
  return commit(project, (draft) => {
    const clip = draft.tracks.find((t) => t.id === trackId)?.clips.find((c) => c.id === clipId);
    if (!clip || clip.kind !== 'midi') return;
    clip.notes.push(note);
  });
}

export function removeNote(project: Project, trackId: string, clipId: string, noteId: string): Project {
  return commit(project, (draft) => {
    const clip = draft.tracks.find((t) => t.id === trackId)?.clips.find((c) => c.id === clipId);
    if (!clip || clip.kind !== 'midi') return;
    clip.notes = clip.notes.filter((n) => n.id !== noteId);
  });
}

export function addSection(
  project: Project,
  name: Section['name'],
  startBeat: number,
  lengthBeats: number,
): Project {
  return commit(project, (draft) => {
    draft.sections.push({ id: makeId('sec'), name, startBeat, lengthBeats });
  });
}

export function removeSection(project: Project, sectionId: string): Project {
  return commit(project, (draft) => {
    draft.sections = draft.sections.filter((s) => s.id !== sectionId);
  });
}

export type EffectTarget = { trackId?: string; master?: boolean; busId?: string };

function resolveInserts(project: Project, target: EffectTarget): EffectSlot[] | undefined {
  if (target.master) return project.master.inserts;
  if (target.busId) return project.buses.find((b) => b.id === target.busId)?.inserts;
  if (!target.trackId) return undefined;
  return project.tracks.find((t) => t.id === target.trackId)?.inserts;
}

export function addEffect(
  project: Project,
  target: EffectTarget,
  device: string,
  params?: Record<string, ParamValue>,
  preset?: string,
): Project {
  return commit(project, (draft) => {
    const slot = createEffectSlot(device, params, preset);
    if (target.master) {
      draft.master.inserts.push(slot);
    } else if (target.busId) {
      draft.buses.find((b) => b.id === target.busId)?.inserts.push(slot);
    } else if (target.trackId) {
      const track = draft.tracks.find((t) => t.id === target.trackId);
      track?.inserts.push(slot);
    }
  });
}

export function updateEffect(
  project: Project,
  target: EffectTarget,
  slotId: string,
  patch: Partial<Pick<EffectSlot, 'params' | 'bypass' | 'preset'>>,
): Project {
  return commit(project, (draft) => {
    const inserts = resolveInserts(draft, target);
    const slot = inserts?.find((s) => s.id === slotId);
    if (!slot) return;
    Object.assign(slot, patch);
  });
}

export function removeEffect(project: Project, target: EffectTarget, slotId: string): Project {
  return commit(project, (draft) => {
    if (target.master) {
      draft.master.inserts = draft.master.inserts.filter((s) => s.id !== slotId);
    } else if (target.busId) {
      const bus = draft.buses.find((b) => b.id === target.busId);
      if (bus) bus.inserts = bus.inserts.filter((s) => s.id !== slotId);
    } else if (target.trackId) {
      const track = draft.tracks.find((t) => t.id === target.trackId);
      if (track) track.inserts = track.inserts.filter((s) => s.id !== slotId);
    }
  });
}

export function updateMaster(
  project: Project,
  patch: Partial<Pick<Project['master'], 'volume' | 'inserts'>>,
): Project {
  return commit(project, (draft) => {
    Object.assign(draft.master, patch);
  });
}

export function replaceArrangement(
  project: Project,
  patch: {
    tracks: Track[];
    sections: Section[];
    bpm: number;
    key: string;
    scale: Project['scale'];
    lengthBeats: number;
  },
): Project {
  return commit(project, (draft) => {
    draft.tracks = patch.tracks;
    draft.sections = patch.sections;
    draft.bpm = patch.bpm;
    draft.key = patch.key;
    draft.scale = patch.scale;
    draft.lengthBeats = patch.lengthBeats;
    draft.automation = [];
  });
}

export function addBus(project: Project, name?: string): Project {
  return commit(project, (draft) => {
    const index = draft.buses.length + 1;
    draft.buses.push({
      id: makeId('bus'),
      name: name ?? `Bus ${index}`,
      volume: 0.8,
      pan: 0,
      inserts: [],
    });
  });
}

export function updateBus(
  project: Project,
  busId: string,
  patch: Partial<Pick<Bus, 'name' | 'volume' | 'pan' | 'inserts'>>,
): Project {
  return commit(project, (draft) => {
    const bus = draft.buses.find((b) => b.id === busId);
    if (!bus) return;
    Object.assign(bus, patch);
  });
}

export function removeBus(project: Project, busId: string): Project {
  return commit(project, (draft) => {
    draft.buses = draft.buses.filter((b) => b.id !== busId);
    for (const track of draft.tracks) {
      track.sends = track.sends.filter((s) => s.busId !== busId);
    }
    draft.automation = draft.automation.filter(
      (lane) => !(lane.target.param === `send:${busId}`),
    );
  });
}

export function setTrackSend(project: Project, trackId: string, busId: string, level: number): Project {
  return commit(project, (draft) => {
    const track = draft.tracks.find((t) => t.id === trackId);
    if (!track) return;
    const clamped = Math.max(0, Math.min(1, level));
    const existing = track.sends.find((s) => s.busId === busId);
    if (existing) existing.level = clamped;
    else track.sends.push({ busId, level: clamped });
  });
}

export function addAutomationLane(project: Project, trackId: string, param: string): Project {
  if (project.automation.some((l) => l.target.trackId === trackId && l.target.param === param)) {
    return project;
  }
  return commit(project, (draft) => {
    if (!draft.tracks.some((t) => t.id === trackId)) return;
    draft.automation.push({
      id: makeId('auto'),
      target: { trackId, param },
      points: [],
    });
  });
}

export function removeAutomationLane(project: Project, laneId: string): Project {
  return commit(project, (draft) => {
    draft.automation = draft.automation.filter((l) => l.id !== laneId);
  });
}

export function addAutomationPoint(
  project: Project,
  laneId: string,
  beat: number,
  value: number,
): Project {
  return commit(project, (draft) => {
    const lane = draft.automation.find((l) => l.id === laneId);
    if (!lane) return;
    lane.points.push({ beat: Math.max(0, beat), value: Math.max(0, Math.min(1, value)) });
    lane.points.sort((a, b) => a.beat - b.beat);
  });
}

export function updateAutomationPoint(
  project: Project,
  laneId: string,
  index: number,
  beat: number,
  value: number,
): Project {
  return commit(project, (draft) => {
    const lane = draft.automation.find((l) => l.id === laneId);
    const point = lane?.points[index];
    if (!lane || !point) return;
    point.beat = Math.max(0, beat);
    point.value = Math.max(0, Math.min(1, value));
    lane.points.sort((a, b) => a.beat - b.beat);
  });
}

export function removeAutomationPoint(project: Project, laneId: string, index: number): Project {
  return commit(project, (draft) => {
    const lane = draft.automation.find((l) => l.id === laneId);
    if (!lane) return;
    lane.points.splice(index, 1);
  });
}

export function addUsedPacks(project: Project, packIds: string[]): Project {
  const missing = packIds.filter((id) => id && !project.usedPacks.includes(id));
  if (missing.length === 0) return project;
  return commit(project, (draft) => {
    draft.usedPacks.push(...missing);
  });
}

export function packIdOfAsset(assetId: string | undefined): string | undefined {
  if (!assetId) return undefined;
  if (assetId.startsWith('builtin:') || assetId.startsWith('user:')) return undefined;
  const idx = assetId.indexOf(':');
  return idx > 0 ? assetId.slice(0, idx) : undefined;
}

// ---------------------------------------------------------------------------
// Diff summary
// ---------------------------------------------------------------------------

export interface DiffEntry {
  kind: 'project' | 'track' | 'clip' | 'notes' | 'effect' | 'section' | 'asset';
  key: string;
  params?: Record<string, string | number>;
}

export function computeDiff(before: Project, after: Project): DiffEntry[] {
  const entries: DiffEntry[] = [];
  if(JSON.stringify(before.cues??[])!==JSON.stringify(after.cues??[]))entries.push({kind:'project',key:'cues',params:{count:after.cues?.length??0}});
  const metaKeys: { key: 'bpm' | 'key' | 'scale' | 'lengthBeats' | 'name'; label: string }[] = [
    { key: 'bpm', label: 'bpm' },
    { key: 'key', label: 'key' },
    { key: 'scale', label: 'scale' },
    { key: 'lengthBeats', label: 'length' },
    { key: 'name', label: 'name' },
  ];
  for (const m of metaKeys) {
    if (before[m.key] !== after[m.key]) {
      entries.push({
        kind: 'project',
        key: m.label,
        params: { from: String(before[m.key]), to: String(after[m.key]) },
      });
    }
  }

  const beforeTracks = new Map(before.tracks.map((t) => [t.id, t]));
  const afterTracks = new Map(after.tracks.map((t) => [t.id, t]));

  for (const [id, track] of afterTracks) {
    const prev = beforeTracks.get(id);
    if (!prev) {
      entries.push({ kind: 'track', key: 'added', params: { name: track.name } });
      for (const clip of track.clips) {
        if (clip.kind === 'audio') {
          entries.push({ kind: 'clip', key: 'added', params: { track: track.name, assetId: clip.assetId } });
        } else if (clip.notes.length > 0) {
          entries.push({ kind: 'notes', key: 'updated', params: { track: track.name, count: clip.notes.length } });
        }
      }
      if (track.inserts.length > 0) {
        for (const fx of track.inserts) {
          entries.push({ kind: 'effect', key: 'added', params: { device: fx.device, target: track.name } });
        }
      }
      continue;
    }
    if (JSON.stringify(prev.instrument) !== JSON.stringify(track.instrument)) {
      entries.push({
        kind: 'track',
        key: 'preset',
        params: { track: track.name, preset: track.instrument.preset },
      });
    }
    if (prev.volume !== track.volume) {
      entries.push({
        kind: 'track',
        key: 'volume',
        params: { track: track.name, from: prev.volume.toFixed(2), to: track.volume.toFixed(2) },
      });
    }
    if (prev.mute !== track.mute) {
      entries.push({ kind: 'track', key: track.mute ? 'muted' : 'unmuted', params: { track: track.name } });
    }
    if(prev.solo!==track.solo)entries.push({kind:'track',key:track.solo?'soloOn':'soloOff',params:{track:track.name}});
    if (prev.pan !== track.pan) {
      entries.push({
        kind: 'track',
        key: 'pan',
        params: { track: track.name, from: prev.pan.toFixed(2), to: track.pan.toFixed(2) },
      });
    }

    // effects
    const prevFx = new Map(prev.inserts.map((f) => [f.id, f]));
    for (const fx of track.inserts) {
      if (!prevFx.has(fx.id)) {
        entries.push({ kind: 'effect', key: 'added', params: { device: fx.device, target: track.name } });
      }
    }

    // clips
    const prevClips = new Map(prev.clips.map((c) => [c.id, c]));
    const afterClips = new Map(track.clips.map((c) => [c.id, c]));
    for (const [cid, clip] of afterClips) {
      const prevClip = prevClips.get(cid);
      if (!prevClip) {
        if (clip.kind === 'audio') {
          entries.push({ kind: 'clip', key: 'added', params: { track: track.name, assetId: clip.assetId } });
        } else {
          entries.push({ kind: 'clip', key: 'added', params: { track: track.name, notes: clip.notes.length } });
        }
        continue;
      }
      if (clip.kind === 'midi' && prevClip.kind === 'midi') {
        if (JSON.stringify(clip.notes) !== JSON.stringify(prevClip.notes)) {
          entries.push({
            kind: 'notes',
            key: 'updated',
            params: { track: track.name, count: clip.notes.length },
          });
        }
      }
      if (clip.kind === 'audio' && prevClip.kind === 'audio' && clip.assetId !== prevClip.assetId) {
        entries.push({ kind: 'clip', key: 'added', params: { track: track.name, assetId: clip.assetId } });
      }
    }
    for (const [cid] of prevClips) {
      if (!afterClips.has(cid)) {
        entries.push({ kind: 'clip', key: 'removed', params: { track: track.name } });
      }
    }
  }

  for (const [id, track] of beforeTracks) {
    if (!afterTracks.has(id)) {
      entries.push({ kind: 'track', key: 'removed', params: { name: track.name } });
    }
  }

  // master effects
  const beforeMasterFx = new Set(before.master.inserts.map((f) => f.id));
  for (const fx of after.master.inserts) {
    if (!beforeMasterFx.has(fx.id)) {
      entries.push({ kind: 'effect', key: 'added', params: { device: fx.device, target: 'Master' } });
    }
  }

  // sections
  const beforeSections = new Map(before.sections.map((s) => [s.id, s]));
  for (const section of after.sections) {
    if (!beforeSections.has(section.id)) {
      entries.push({ kind: 'section', key: 'added', params: { name: section.name } });
    }
  }

  // used packs
  for (const packId of after.usedPacks) {
    if (!before.usedPacks.includes(packId)) {
      entries.push({ kind: 'asset', key: 'pack', params: { packId } });
    }
  }

  return entries;
}
