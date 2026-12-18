/* Hublot_Cheung */
import { describe, expect, it } from 'vitest';
import { addTrack } from '../core/project';
import { useProjectStore } from './useProjectStore';

describe('project store undo/redo', () => {
  it('pushes snapshots on mutate and restores them with undo/redo', () => {
    const store = useProjectStore.getState();
    const initialTracks = store.project.tracks.length;
    store.mutate((p) =>
      addTrack(p, {
        name: 'Test Synth',
        kind: 'instrument',
        device: 'synth.subtractive',
        preset: 'builtin:warm-keys',
      }),
    );
    expect(useProjectStore.getState().project.tracks.length).toBe(initialTracks + 1);
    expect(useProjectStore.getState().past.length).toBeGreaterThan(0);

    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project.tracks.length).toBe(initialTracks);

    useProjectStore.getState().redo();
    expect(useProjectStore.getState().project.tracks.length).toBe(initialTracks + 1);
    expect(useProjectStore.getState().project.tracks.at(-1)?.name).toBe('Test Synth');
  });

  it('applyDraft commits an agent draft and can be undone', () => {
    const before = useProjectStore.getState().project;
    const draft = {
      ...before,
      name: 'Agent Draft',
      bpm: 77,
    };
    useProjectStore.getState().applyDraft(draft);
    expect(useProjectStore.getState().project.name).toBe('Agent Draft');
    expect(useProjectStore.getState().project.bpm).toBe(77);
    useProjectStore.getState().undo();
    expect(useProjectStore.getState().project.name).toBe(before.name);
  });
});
