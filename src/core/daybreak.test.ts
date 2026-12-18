/* Hublot_Cheung */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createDaybreak } from './daybreak';
import { type PackManifest } from '../packs/manifest';
import { renderWindow } from '../audio/renderWindow';

describe('Daybreak Arcade', () => {
  it('preserves sample offsets, overlapping notes and automation at offline window boundaries', () => {
    const project=createDaybreak();
    project.tracks=project.tracks.slice(0,1);
    project.tracks[0].clips=[
      {id:'a',kind:'audio',startBeat:4,lengthBeats:16,offsetBeat:2,assetId:'example',pitchSemitones:0,loop:true,gain:1,fadeInBeats:2,fadeOutBeats:3},
      {id:'b',kind:'midi',startBeat:0,lengthBeats:32,notes:[{id:'n',startBeat:7,durationBeats:5,pitch:64,velocity:.7}]},
    ];
    project.automation[0].points=[{beat:0,value:0},{beat:32,value:1}];
    const part=renderWindow(project,8,16);
    expect(part.tracks[0].clips[0]).toMatchObject({startBeat:0,lengthBeats:8,offsetBeat:6,fadeInBeats:0,fadeOutBeats:0});
    expect(part.tracks[0].clips[1]).toMatchObject({notes:[{startBeat:0,durationBeats:4}]});
    expect(part.automation[0].points).toEqual([{beat:0,value:.25},{beat:8,value:.5}]);
  });
  it('resolves every external clip, kit, preset and multisample in the published packs', () => {
    const song = createDaybreak();
    const available = new Set(song.usedPacks.flatMap(id => {
      const pack: PackManifest = JSON.parse(readFileSync(`packs-src/${id}/pack.json`, 'utf8'));
      return pack.items.map(item => `${id}:${item.id}`);
    }));
    for (const track of song.tracks) {
      const refs = [track.instrument.preset, track.instrument.params?.kit, track.instrument.params?.instrumentId,
        ...track.clips.flatMap(c => c.kind === 'audio' ? [c.assetId] : [])];
      for (const ref of refs) if (typeof ref==='string' && !ref.startsWith('builtin:')) expect(available.has(ref), ref).toBe(true);
    }
  });
  it('keeps the complete form, notes and audio edits inside the playable range', () => {
    const song = createDaybreak();
    expect(song.lengthBeats * 60 / song.bpm).toBeGreaterThan(210);
    let end = 0;
    for(const section of song.sections){expect(section.startBeat).toBe(end); end+=section.lengthBeats;}
    expect(end).toBe(song.lengthBeats);
    for(const track of song.tracks) {
      expect(track.clips.length).toBeGreaterThan(0);
      for(const clip of track.clips) {
        expect(clip.startBeat + clip.lengthBeats).toBeLessThanOrEqual(end);
        if(clip.kind==='midi') expect(clip.notes.every(note=>note.durationBeats>0 && note.startBeat+note.durationBeats<=clip.lengthBeats)).toBe(true);
      }
    }
  });
});
