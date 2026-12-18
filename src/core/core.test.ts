/* Hublot_Cheung */
import { describe, expect, it } from 'vitest';
import {
  beatsToSeconds,
  buildChord,
  correctToScale,
  diatonicChord,
  isInScale,
  keyToPitchClass,
  midiToFreq,
  midiToName,
  noteNameToMidi,
  secondsToBeats,
} from './theory';
import {
  addAutomationLane,
  addAutomationPoint,
  addBus,
  addClip,
  addNote,
  addTrack,
  addUsedPacks,
  cloneProject,
  computeDiff,
  createAudioClip,
  createMidiClip,
  duplicateClip,
  moveClip,
  removeBus,
  removeClip,
  replaceArrangement,
  setTrackSend,
  splitClip,
  trimClip,
  updateAutomationPoint,
  updateBus,
  updateProjectMeta,
} from './project';
import { createDemoProject, createEmptyProject, createStyleTemplate } from './templates';
import { buildArrangement, generateDrumNotes, styleConfigFor } from './generators';
import { BUILTIN_PRESETS, resolvePreset } from './presets';
import { DEVICE_METAS, getDeviceMeta, mergeParams } from './devices';
import { ProjectSchema, safeParseProject } from './schema';

describe('theory', () => {
  it('converts midi notes and frequencies', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
    expect(midiToName(60)).toBe('C4');
    expect(noteNameToMidi('C4')).toBe(60);
    expect(noteNameToMidi('F#3')).toBe(54);
    expect(keyToPitchClass('C')).toBe(0);
    expect(keyToPitchClass('F#')).toBe(6);
  });

  it('builds diatonic chords and corrects notes to scale', () => {
    const chord = diatonicChord(60, 'minor', 0, true);
    expect(chord).toEqual([60, 63, 67, 70]);
    expect(buildChord(60, 'maj')).toEqual([60, 64, 67]);
    expect(isInScale(61, 0, 'minor')).toBe(false);
    expect(correctToScale(61, 0, 'minor')).toBe(60);
    expect(isInScale(correctToScale(66, 0, 'minor'), 0, 'minor')).toBe(true);
  });

  it('converts beats and seconds', () => {
    expect(beatsToSeconds(4, 120)).toBe(2);
    expect(secondsToBeats(2, 120)).toBe(4);
  });
});

describe('project operations', () => {
  it('creates valid projects and supports basic edits', () => {
    const empty = createEmptyProject();
    expect(ProjectSchema.safeParse(empty).success).toBe(true);
    expect(empty.tracks.length).toBe(2);

    let project = addTrack(empty, {
      name: 'Bass',
      kind: 'instrument',
      device: 'synth.subtractive',
      preset: 'builtin:lofi-bass',
    });
    expect(project.tracks.length).toBe(3);
    const bass = project.tracks[2];
    const clip = createMidiClip(0, 16, [
      { id: 'n1', pitch: 36, startBeat: 0, durationBeats: 1, velocity: 0.8 },
    ]);
    project = addClip(project, bass.id, clip);
    project = addNote(project, bass.id, clip.id, {
      id: 'n2',
      pitch: 39,
      startBeat: 2,
      durationBeats: 0.5,
      velocity: 0.7,
    });
    expect(project.tracks[2].clips[0].kind).toBe('midi');
    const edited = project.tracks[2].clips[0];
    if (edited.kind !== 'midi') throw new Error('expected midi');
    expect(edited.notes.length).toBe(2);

    project = moveClip(project, bass.id, clip.id, 4);
    expect(project.tracks[2].clips[0].startBeat).toBe(4);
    project = trimClip(project, bass.id, clip.id, 8);
    expect(project.tracks[2].clips[0].lengthBeats).toBe(8);

    const beforeSplit = project;
    project = splitClip(project, bass.id, clip.id, 8);
    const after = project.tracks[2].clips;
    expect(after.length).toBe(2);
    expect(after[0].lengthBeats).toBe(4);
    const diff = computeDiff(beforeSplit, project);
    expect(diff.some((d) => d.kind === 'clip' && d.key === 'added')).toBe(true);

    project = duplicateClip(project, bass.id, clip.id, 16);
    expect(project.tracks[2].clips.length).toBe(3);
    project = removeClip(project, bass.id, clip.id);
    expect(project.tracks[2].clips.length).toBe(2);
  });

  it('supports audio clips and used packs', () => {
    let project = createEmptyProject();
    const trackId = project.tracks[1].id;
    const audioClip = createAudioClip('starter-core:loop_lofi_drums_01', 0, 8);
    project = addClip(project, trackId, audioClip);
    project = addUsedPacks(project, ['starter-core']);
    expect(project.usedPacks).toContain('starter-core');
    expect(project.tracks[1].clips.some((c) => c.kind === 'audio')).toBe(true);
    expect(ProjectSchema.safeParse(project).success).toBe(true);
  });

  it('tracks meta diff and replacement arrangements', () => {
    const before = createEmptyProject();
    const after = updateProjectMeta(before, { bpm: 128, key: 'A' });
    const diff = computeDiff(before, after);
    expect(diff.map((d) => d.key)).toEqual(expect.arrayContaining(['bpm', 'key']));

    const arrangement = buildArrangement({ style: 'house', bars: 8, seed: 1 });
    const replaced = replaceArrangement(before, {
      tracks: arrangement.tracks,
      sections: arrangement.sections,
      bpm: arrangement.bpm,
      key: arrangement.key,
      scale: arrangement.scale,
      lengthBeats: arrangement.lengthBeats,
    });
    expect(replaced.tracks.length).toBe(4);
    expect(replaced.bpm).toBe(124);
    expect(replaced.sections.length).toBeGreaterThan(0);
  });

  it('validates a 16-track × 32-bar stress project', () => {
    let project = createEmptyProject('Stress Test');
    project = updateProjectMeta(project, { lengthBeats: 128, bpm: 120 });
    for (let i = 0; i < 14; i += 1) {
      project = addTrack(project, {
        name: `Stress ${i + 1}`,
        kind: 'instrument',
        device: i % 2 === 0 ? 'synth.subtractive' : 'synth.fm',
        preset: i % 2 === 0 ? 'builtin:warm-keys' : 'builtin:fm-keys',
      });
      const track = project.tracks[project.tracks.length - 1];
      const notes = Array.from({ length: 64 }, (_, n) => ({
        id: `sn_${i}_${n}`,
        pitch: 48 + (n % 24),
        startBeat: n * 2,
        durationBeats: 1,
        velocity: 0.7,
      }));
      project = addClip(project, track.id, createMidiClip(0, 128, notes));
    }
    expect(project.tracks.length).toBe(16);
    expect(ProjectSchema.safeParse(project).success).toBe(true);
  });

  it('clones projects deeply', () => {
    const demo = createDemoProject();
    const copy = cloneProject(demo);
    copy.name = 'Changed';
    expect(demo.name).not.toBe('Changed');
    expect(ProjectSchema.safeParse(demo).success).toBe(true);
  });

  it('round-trips exported project JSON for import restore', () => {
    const project = createDemoProject();
    const json = JSON.stringify(project, null, 2);
    const parsed = safeParseProject(JSON.parse(json));
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe(project.name);
      expect(parsed.data.bpm).toBe(project.bpm);
      expect(parsed.data.tracks.length).toBe(project.tracks.length);
      expect(parsed.data.sections.length).toBe(project.sections.length);
    }
    expect(safeParseProject({ invalid: true }).success).toBe(false);
  });

  it('supports buses, sends and automation lanes', () => {
    let project = createEmptyProject();
    project = addBus(project, 'Reverb Bus');
    const bus = project.buses[0];
    expect(bus.name).toBe('Reverb Bus');
    const trackId = project.tracks[1].id;
    project = setTrackSend(project, trackId, bus.id, 0.5);
    expect(project.tracks[1].sends[0].level).toBe(0.5);
    project = updateBus(project, bus.id, { volume: 0.6 });
    expect(project.buses[0].volume).toBe(0.6);

    project = addAutomationLane(project, trackId, 'volume');
    const lane = project.automation[0];
    expect(lane.target).toEqual({ trackId, param: 'volume' });
    project = addAutomationPoint(project, lane.id, 0, 0.2);
    project = addAutomationPoint(project, lane.id, 4, 0.9);
    expect(project.automation[0].points.length).toBe(2);
    project = updateAutomationPoint(project, lane.id, 0, 2, 0.5);
    expect(project.automation[0].points.map((p) => p.beat)).toEqual([2, 4]);
    expect(ProjectSchema.safeParse(project).success).toBe(true);

    project = addAutomationLane(project, trackId, `send:${bus.id}`);
    project = removeBus(project, bus.id);
    expect(project.tracks[1].sends.length).toBe(0);
    expect(project.automation.some((l) => l.target.param.startsWith('send:'))).toBe(false);
  });
});

describe('generators', () => {
  it('produces deterministic drum patterns', () => {
    const config = styleConfigFor('lofi');
    const a = generateDrumNotes(config, 4, 1, 42, 1);
    const b = generateDrumNotes(config, 4, 1, 42, 1);
    expect(a.length).toBeGreaterThan(10);
    expect(a.map((n) => [n.pitch, n.startBeat])).toEqual(b.map((n) => [n.pitch, n.startBeat]));
  });

  it('builds complete arrangements with in-scale melodies', () => {
    const result = buildArrangement({ style: 'lofi', bars: 16, seed: 42 });
    expect(result.bpm).toBe(90);
    expect(result.tracks.map((t) => t.name)).toEqual(['Drums', 'Keys', 'Bass', 'Lead']);
    expect(result.sections.map((s) => s.name)).toEqual(['intro', 'verse', 'chorus']);
    expect(result.lengthBeats).toBe(64);
    const keys = result.tracks.find((t) => t.name === 'Keys');
    const lead = result.tracks.find((t) => t.name === 'Lead');
    const keysClip = keys?.clips[0];
    const leadClip = lead?.clips[0];
    if (!keysClip || keysClip.kind !== 'midi' || !leadClip || leadClip.kind !== 'midi') {
      throw new Error('expected midi clips');
    }
    expect(keysClip.notes.length).toBeGreaterThan(0);
    expect(leadClip.notes.length).toBeGreaterThan(0);
    for (const note of [...keysClip.notes, ...leadClip.notes]) {
      expect(typeof note.pitch).toBe('number');
      if (typeof note.pitch === 'number') {
        expect(isInScale(note.pitch, 0, 'minor')).toBe(true);
      }
    }
    // Intro has no bass notes.
    const bass = result.tracks.find((t) => t.name === 'Bass');
    const bassClip = bass?.clips[0];
    if (bassClip && bassClip.kind === 'midi') {
      expect(bassClip.notes.every((n) => n.startBeat >= 16)).toBe(true);
    }
  });

  it('creates style templates and validates them', () => {
    const template = createStyleTemplate('trap', 16);
    expect(ProjectSchema.safeParse(template).success).toBe(true);
    expect(template.bpm).toBe(140);
    expect(template.tracks.length).toBe(4);
  });
});

describe('presets and devices', () => {
  it('provides at least 40 valid built-in presets', () => {
    expect(BUILTIN_PRESETS.length).toBeGreaterThanOrEqual(150);
    const ids = new Set(BUILTIN_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(BUILTIN_PRESETS.length);
    for (const preset of BUILTIN_PRESETS) {
      const meta = getDeviceMeta(preset.device);
      expect(meta, `device for ${preset.id}`).toBeTruthy();
      const allowed = new Set(meta!.params.map((p) => p.key));
      for (const key of Object.keys(preset.params)) {
        expect(allowed.has(key), `${preset.id}.${key}`).toBe(true);
      }
      expect(preset.id.startsWith('builtin:')).toBe(true);
    }
    expect(resolvePreset('builtin:warm-keys')?.name).toBe('Warm Keys');
    expect(resolvePreset('missing:preset')).toBeUndefined();
  });

  it('has metadata for every device with defaults', () => {
    expect(DEVICE_METAS.length).toBeGreaterThanOrEqual(15);
    for (const meta of DEVICE_METAS) {
      const defaults = mergeParams(meta.id);
      for (const spec of meta.params) {
        expect(defaults[spec.key]).toBeDefined();
      }
    }
  });
});
