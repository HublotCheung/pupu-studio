import * as Tone from 'tone';
import type { Project, Track } from '../core/schema';
import { beatsToSeconds, secondsToBeats } from '../core/theory';
import { getAssetById } from '../packs/registry';
import {
  buildEffectChain,
  collectAssetIds,
  createDeviceContext,
  createInstrumentForTrack,
  type DeviceContext,
  type InstrumentNode,
} from './devices';
import { ensureProjectBuffers } from './loader';

interface AudioClipPlayback {
  trackId: string;
  clipId: string;
  player: Tone.Player;
  startBeat: number;
  offsetBeat: number;
  lengthBeats: number;
  loop: boolean;
}

interface BuiltGraph {
  instruments: Map<string, InstrumentNode>;
  audioClips: AudioClipPlayback[];
  dispose: () => void;
}

interface BuildResult {
  graph: BuiltGraph;
}

function isTrackAudible(track: Track, anySolo: boolean): boolean {
  if (track.mute) return false;
  if (anySolo && !track.solo) return false;
  return true;
}

function buildGraph(project: Project, ctx: DeviceContext): BuiltGraph {
  const disposables: (() => void)[] = [];
  const instruments = new Map<string, InstrumentNode>();
  const audioClips: AudioClipPlayback[] = [];

  const masterGain = new Tone.Gain(project.master.volume);
  const masterChain = buildEffectChain(project.master.inserts, ctx);
  const limiter = new Tone.Limiter(-1);
  masterGain.connect(masterChain.input);
  masterChain.output.connect(limiter);
  limiter.toDestination();
  disposables.push(
    () => limiter.dispose(),
    () => masterChain.dispose(),
    () => masterGain.dispose(),
  );

  // Buses (send/return)
  const busInputs = new Map<string, Tone.Gain>();
  for (const bus of project.buses) {
    const input = new Tone.Gain(1);
    const chain = buildEffectChain(bus.inserts, ctx);
    const panVol = new Tone.PanVol({
      pan: bus.pan,
      volume: Tone.gainToDb(Math.max(0.0001, bus.volume)),
    });
    input.connect(chain.input);
    chain.output.connect(panVol);
    panVol.connect(masterGain);
    busInputs.set(bus.id, input);
    disposables.push(() => panVol.dispose(), () => chain.dispose(), () => input.dispose());
  }

  const anySolo = project.tracks.some((t) => t.solo);

  for (const track of project.tracks) {
    if (!isTrackAudible(track, anySolo)) continue;
    const trackInput = new Tone.Gain(1);
    const insertChain = buildEffectChain(track.inserts, ctx);
    const panVol = new Tone.PanVol({
      pan: track.pan,
      volume: Tone.gainToDb(Math.max(0.0001, track.volume)),
    });
    trackInput.connect(insertChain.input);
    insertChain.output.connect(panVol);
    panVol.connect(masterGain);
    disposables.push(() => panVol.dispose(), () => insertChain.dispose(), () => trackInput.dispose());

    // sends
    for (const send of track.sends) {
      const busInput = busInputs.get(send.busId);
      if (!busInput) continue;
      const sendGain = new Tone.Gain(send.level);
      panVol.connect(sendGain);
      sendGain.connect(busInput);
      disposables.push(() => sendGain.dispose());
    }

    const instrument = createInstrumentForTrack(track, ctx);
    instrument.output.connect(trackInput);
    instruments.set(track.id, instrument);
    disposables.push(() => instrument.dispose());

    // audio clips
    for (const clip of track.clips) {
      if (clip.kind !== 'audio') continue;
      const buffer = ctx.buffers.get(clip.assetId);
      if (!buffer) continue;
      const player = new Tone.Player(new Tone.ToneAudioBuffer(buffer));
      player.loop = clip.loop;
      player.fadeIn = beatsToSeconds(clip.fadeInBeats, project.bpm);
      player.fadeOut = beatsToSeconds(clip.fadeOutBeats, project.bpm);
      player.volume.value = Tone.gainToDb(Math.max(0.0001, clip.gain));
      const meta = getAssetById(clip.assetId)?.item;
      const bpmRatio = meta?.bpm && meta.type === 'loop' ? project.bpm / meta.bpm : 1;
      player.playbackRate = Math.pow(2, clip.pitchSemitones / 12) * bpmRatio;
      if (clip.loop) {
        player.loopStart = 0;
        player.loopEnd = buffer.duration;
      }
      player.connect(trackInput);
      audioClips.push({
        trackId: track.id,
        clipId: clip.id,
        player,
        startBeat: clip.startBeat,
        offsetBeat: clip.offsetBeat,
        lengthBeats: clip.lengthBeats,
        loop: clip.loop,
      });
      disposables.push(() => player.dispose());
    }
  }

  return {
    instruments,
    audioClips,
    dispose() {
      for (const dispose of disposables.reverse()) {
        try {
          dispose();
        } catch {
          // ignore disposal errors
        }
      }
    },
  };
}

interface ScheduleOptions {
  loop: boolean;
  metronome: boolean;
  metronomeTarget?: Tone.ToneAudioNode;
}

function scheduleProject(
  project: Project,
  graph: BuiltGraph,
  transport: ReturnType<typeof Tone.getTransport>,
  options: ScheduleOptions,
): void {
  const bpm = project.bpm;
  const totalSeconds = beatsToSeconds(project.lengthBeats, bpm);

  for (const track of project.tracks) {
    const instrument = graph.instruments.get(track.id);
    if (!instrument) continue;
    for (const clip of track.clips) {
      if (clip.kind !== 'midi') continue;
      for (const note of clip.notes) {
        const absBeat = clip.startBeat + note.startBeat;
        const time = beatsToSeconds(absBeat, bpm);
        if (time > totalSeconds + 0.001) continue;
        const duration = beatsToSeconds(note.durationBeats, bpm);
        transport.schedule((scheduledTime) => {
          instrument.trigger(note.pitch, note.velocity, scheduledTime, duration);
        }, time);
      }
    }
  }

  for (const playback of graph.audioClips) {
    const time = beatsToSeconds(playback.startBeat, bpm);
    const offset = beatsToSeconds(playback.offsetBeat, bpm);
    const duration = beatsToSeconds(playback.lengthBeats, bpm);
    transport.schedule((scheduledTime) => {
      try {
        if (playback.loop) {
          playback.player.start(scheduledTime, offset);
        } else {
          playback.player.start(scheduledTime, offset, duration);
        }
      } catch {
        // ignore scheduling conflicts
      }
    }, time);
  }

  if (options.metronome) {
    const click = new Tone.Synth({
      oscillator: { type: 'square' },
      envelope: { attack: 0.001, decay: 0.02, sustain: 0, release: 0.01 },
    });
    click.volume.value = -14;
    if (options.metronomeTarget) {
      click.connect(options.metronomeTarget);
    } else {
      click.toDestination();
    }
    graph.dispose = ((originalDispose) => () => {
      try {
        click.dispose();
      } catch {
        // ignore
      }
      originalDispose();
    })(graph.dispose);

    const beats = Math.ceil(project.lengthBeats);
    for (let beat = 0; beat < beats; beat += 1) {
      const time = beatsToSeconds(beat, bpm);
      transport.schedule((scheduledTime) => {
        try {
          click.triggerAttackRelease(beat % 4 === 0 ? 'C6' : 'G5', 0.02, scheduledTime, 0.35);
        } catch {
          // ignore
        }
      }, time);
    }
  }
}

// ---------------------------------------------------------------------------
// Real-time playback
// ---------------------------------------------------------------------------

let activeGraph: BuiltGraph | null = null;

export async function startPlayback(
  project: Project,
  options: { loop: boolean; metronome: boolean },
): Promise<void> {
  await Tone.start();
  stopPlayback();
  const assetIds = collectAssetIds(project);
  const buffers = await ensureProjectBuffers(assetIds);
  const ctx = createDeviceContext(buffers);

  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel(0);
  transport.seconds = 0;
  transport.bpm.value = project.bpm;

  const graph = buildGraph(project, ctx);
  scheduleProject(project, graph, transport, {
    loop: options.loop,
    metronome: options.metronome,
  });
  transport.loop = options.loop;
  if (options.loop) {
    transport.loopStart = 0;
    transport.loopEnd = beatsToSeconds(project.lengthBeats, project.bpm);
  }
  activeGraph = graph;
  transport.start();
}

export function stopPlayback(): void {
  try {
    const transport = Tone.getTransport();
    transport.stop();
    transport.cancel(0);
    transport.seconds = 0;
  } catch {
    // transport may not be initialized yet
  }
  if (activeGraph) {
    activeGraph.dispose();
    activeGraph = null;
  }
}

export function isPlaying(): boolean {
  try {
    return Tone.getTransport().state === 'started';
  } catch {
    return false;
  }
}

export function getPlaybackBeats(project: Project): number {
  try {
    const transport = Tone.getTransport();
    const beats = secondsToBeats(transport.seconds, project.bpm);
    if (project.lengthBeats <= 0) return 0;
    return Math.max(0, Math.min(project.lengthBeats, beats));
  } catch {
    return 0;
  }
}

// ---------------------------------------------------------------------------
// Offline rendering
// ---------------------------------------------------------------------------

export async function renderProject(
  project: Project,
  options: { sampleRate?: number } = {},
): Promise<AudioBuffer> {
  const assetIds = collectAssetIds(project);
  const buffers = await ensureProjectBuffers(assetIds);
  const ctx = createDeviceContext(buffers);
  const totalSeconds = beatsToSeconds(project.lengthBeats, project.bpm);
  const tailSeconds = 2;
  const duration = totalSeconds + tailSeconds;

  const toneBuffer = await Tone.Offline(
    ({ transport }) => {
      const graph = buildGraph(project, ctx);
      scheduleProject(project, graph, transport, { loop: false, metronome: false });
      transport.bpm.value = project.bpm;
      transport.loop = false;
      transport.start(0);
    },
    duration,
    2,
    options.sampleRate ?? 44100,
  );

  const audioBuffer = toneBuffer.get();
  if (!audioBuffer) throw new Error('Offline render produced no audio buffer');
  return audioBuffer;
}
