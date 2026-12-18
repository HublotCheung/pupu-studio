/* Hublot_Cheung */
import { makeId } from '../core/id';
import type { Note, Project } from '../core/schema';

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

export interface ParsedMidi {
  notes: Note[];
  bars: number;
  bpm?: number;
}

/** Parse a Standard MIDI File (format 0 or 1) into project notes. */
export function parseMidiFile(data: ArrayBuffer): ParsedMidi {
  const bytes = new Uint8Array(data);
  let pos = 0;
  const readStr = (len: number): string => {
    let out = '';
    for (let i = 0; i < len; i += 1) out += String.fromCharCode(bytes[pos++] ?? 0);
    return out;
  };
  const readU32 = (): number => {
    const value =
      ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
    pos += 4;
    return value;
  };
  const readU16 = (): number => {
    const value = (bytes[pos] << 8) | bytes[pos + 1];
    pos += 2;
    return value;
  };
  const readVar = (): number => {
    let value = 0;
    let byte = 0;
    do {
      byte = bytes[pos++];
      value = (value << 7) | (byte & 0x7f);
    } while (byte & 0x80);
    return value;
  };
  const round4 = (v: number) => Math.round(v * 10000) / 10000;

  if (bytes.length < 14 || readStr(4) !== 'MThd') throw new Error('Invalid MIDI file');
  const headerLength = readU32();
  readU16(); // format
  const trackCount = readU16();
  const division = readU16();
  pos += Math.max(0, headerLength - 6);
  const ppq = division & 0x8000 ? 480 : division || 480;

  const notes: Note[] = [];
  let bpm: number | undefined;
  let parsedTracks = 0;

  while (pos + 8 <= bytes.length && parsedTracks < trackCount) {
    const id = readStr(4);
    const length = readU32();
    const end = Math.min(bytes.length, pos + length);
    if (id !== 'MTrk') {
      pos = end;
      parsedTracks += 1;
      continue;
    }
    let tick = 0;
    let runningStatus = 0;
    const active = new Map<string, { startTick: number; velocity: number }>();
    const closeNote = (key: string, pitch: number, endTick: number) => {
      const entry = active.get(key);
      if (!entry) return;
      active.delete(key);
      const startBeat = entry.startTick / ppq;
      const duration = Math.max(0.05, (endTick - entry.startTick) / ppq);
      notes.push({
        id: makeId('n'),
        pitch,
        startBeat: round4(startBeat),
        durationBeats: round4(duration),
        velocity: Math.round(Math.min(1, entry.velocity / 127) * 100) / 100,
      });
    };

    while (pos < end) {
      tick += readVar();
      if (pos >= end) break;
      let status = bytes[pos];
      if (status & 0x80) {
        pos += 1;
        if (status < 0xf0) runningStatus = status;
      } else {
        status = runningStatus;
      }
      if (status === 0xff) {
        const metaType = bytes[pos++];
        const metaLength = readVar();
        if (metaType === 0x51 && metaLength === 3) {
          const micros = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
          if (!bpm && micros > 0) bpm = Math.round(60000000 / micros);
        }
        pos += metaLength;
        continue;
      }
      if (status === 0xf0 || status === 0xf7) {
        const sysexLength = readVar();
        pos += sysexLength;
        continue;
      }
      const type = status & 0xf0;
      const channel = status & 0x0f;
      if (type === 0x90 || type === 0x80) {
        const pitch = bytes[pos++];
        const velocity = bytes[pos++];
        const key = `${channel}:${pitch}`;
        if (type === 0x90 && velocity > 0) {
          active.set(key, { startTick: tick, velocity });
        } else {
          closeNote(key, pitch, tick);
        }
      } else if (type === 0xc0 || type === 0xd0) {
        pos += 1;
      } else if (type === 0xa0 || type === 0xb0 || type === 0xe0) {
        pos += 2;
      } else {
        pos += 1;
      }
    }
    for (const [key, entry] of active) {
      const pitch = parseInt(key.split(':')[1], 10);
      const startBeat = entry.startTick / ppq;
      const duration = Math.max(0.05, (tick - entry.startTick) / ppq);
      notes.push({
        id: makeId('n'),
        pitch,
        startBeat: round4(startBeat),
        durationBeats: round4(duration),
        velocity: Math.round(Math.min(1, entry.velocity / 127) * 100) / 100,
      });
    }
    pos = end;
    parsedTracks += 1;
  }

  notes.sort((a, b) => a.startBeat - b.startBeat);
  const maxEnd = notes.reduce((max, note) => Math.max(max, note.startBeat + note.durationBeats), 0);
  const bars = Math.max(1, Math.ceil(maxEnd / 4));
  return { notes, bars, bpm };
}
