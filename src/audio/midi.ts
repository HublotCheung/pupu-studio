import type { Project } from '../core/schema';

const TICKS_PER_BEAT = 480;
const DRUM_MAP: Record<string, number> = {
  kick: 36,
  snare: 38,
  clap: 39,
  hat: 42,
  openhat: 46,
  perc: 45,
  tom: 41,
};

interface MidiEvent {
  tick: number;
  type: 'on' | 'off';
  pitch: number;
  velocity: number;
  channel: number;
}

function varInt(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes: number[] = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

/** Export a simplified Type-0 MIDI file (all tracks merged, channel per track). */
export function projectToMidi(project: Project): Uint8Array {
  const events: MidiEvent[] = [];
  let channel = 0;

  for (const track of project.tracks) {
    const ch = channel % 16;
    channel += 1;
    const isDrum = track.kind === 'drum';
    for (const clip of track.clips) {
      if (clip.kind !== 'midi') continue;
      for (const note of clip.notes) {
        let pitch: number;
        if (typeof note.pitch === 'number') {
          pitch = note.pitch;
        } else {
          pitch = DRUM_MAP[note.pitch] ?? 36;
        }
        const startTick = Math.round((clip.startBeat + note.startBeat) * TICKS_PER_BEAT);
        const endTick = Math.round(
          (clip.startBeat + note.startBeat + Math.max(0.05, note.durationBeats)) * TICKS_PER_BEAT,
        );
        const velocity = Math.max(1, Math.min(127, Math.round(note.velocity * 127)));
        events.push({
          tick: startTick,
          type: 'on',
          pitch,
          velocity,
          channel: isDrum ? 9 : ch,
        });
        events.push({
          tick: endTick,
          type: 'off',
          pitch,
          velocity: 0,
          channel: isDrum ? 9 : ch,
        });
      }
    }
  }

  events.sort((a, b) => {
    if (a.tick !== b.tick) return a.tick - b.tick;
    if (a.type === b.type) return 0;
    return a.type === 'off' ? -1 : 1;
  });

  const bytes: number[] = [];
  const pushString = (text: string) => {
    for (let i = 0; i < text.length; i += 1) bytes.push(text.charCodeAt(i));
  };
  const pushUint32 = (value: number) => {
    bytes.push((value >> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff);
  };

  // Header chunk
  pushString('MThd');
  pushUint32(6);
  bytes.push(0, 0, 0, 1, (TICKS_PER_BEAT >> 8) & 0xff, TICKS_PER_BEAT & 0xff);

  // Track chunk payload
  const trackData: number[] = [];
  const usPerBeat = Math.round(60000000 / project.bpm);
  trackData.push(0x00, 0xff, 0x51, 0x03, (usPerBeat >> 16) & 0xff, (usPerBeat >> 8) & 0xff, usPerBeat & 0xff);

  let lastTick = 0;
  for (const event of events) {
    const delta = event.tick - lastTick;
    lastTick = event.tick;
    trackData.push(...varInt(delta));
    if (event.type === 'on') {
      trackData.push(0x90 | (event.channel & 0x0f), event.pitch & 0x7f, event.velocity & 0x7f);
    } else {
      trackData.push(0x80 | (event.channel & 0x0f), event.pitch & 0x7f, 0x00);
    }
  }
  // End of track
  trackData.push(0x00, 0xff, 0x2f, 0x00);

  pushString('MTrk');
  pushUint32(trackData.length);
  bytes.push(...trackData);

  return new Uint8Array(bytes);
}
