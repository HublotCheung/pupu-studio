/* Hublot_Cheung */
import * as Tone from 'tone';
import { resolvePreset } from '../core/presets';
import type { Project, Track } from '../core/schema';
import { beatsToSeconds, midiToFreq, secondsToBeats } from '../core/theory';
import { getAssetById, getRegistry, loadRegistryFromNetwork } from '../packs/registry';
import {
  buildEffectChain,
  collectAssetIds,
  createDeviceContext,
  createInstrumentForTrack,
  type DeviceContext,
  type InstrumentNode,
} from './devices';
import { ensureProjectBuffers } from './loader';
import { stretchAudioBuffer } from './stretch';
import { renderWindow } from './renderWindow';

interface AudioClipPlayback {
  trackId: string;
  clipId: string;
  player: Tone.Player;
  startBeat: number;
  offsetBeat: number;
  lengthBeats: number;
  loop: boolean;
  timeScale: number;
}

interface TrackParamTargets {
  panVol: Tone.PanVol;
  filter: Tone.Filter;
  sendGains: Map<string, Tone.Gain>;
}

interface BuiltGraph {
  instruments: Map<string, InstrumentNode>;
  audioClips: AudioClipPlayback[];
  trackParams: Map<string, TrackParamTargets>;
  dispose: () => void;
}

let masterMeter: Tone.Meter | null = null;

function isTrackAudible(track: Track, anySolo: boolean): boolean {
  if (track.mute) return false;
  if (anySolo && !track.solo) return false;
  return true;
}

function buildGraph(
  project: Project,
  ctx: DeviceContext,
  options: { metering?: boolean } = {},
): BuiltGraph {
  const disposables: (() => void)[] = [];
  const instruments = new Map<string, InstrumentNode>();
  const audioClips: AudioClipPlayback[] = [];
  const trackParams = new Map<string, TrackParamTargets>();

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

  if (options.metering) {
    const meter = new Tone.Meter();
    limiter.connect(meter);
    masterMeter = meter;
    disposables.push(() => {
      try {
        meter.dispose();
      } catch {
        // ignore
      }
      if (masterMeter === meter) masterMeter = null;
    });
  }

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
  const rawContext = Tone.getContext().rawContext as BaseAudioContext;

  for (const track of project.tracks) {
    if (!isTrackAudible(track, anySolo)) continue;
    const trackInput = new Tone.Gain(1);
    const trackFilter = new Tone.Filter({ type: 'lowpass', frequency: 18000, Q: 0.5 });
    const insertChain = buildEffectChain(track.inserts, ctx);
    const panVol = new Tone.PanVol({
      pan: track.pan,
      volume: Tone.gainToDb(Math.max(0.0001, track.volume)),
    });
    trackInput.connect(trackFilter);
    trackFilter.connect(insertChain.input);
    insertChain.output.connect(panVol);
    panVol.connect(masterGain);
    disposables.push(
      () => panVol.dispose(),
      () => insertChain.dispose(),
      () => trackFilter.dispose(),
      () => trackInput.dispose(),
    );

    // sends
    const sendGains = new Map<string, Tone.Gain>();
    for (const send of track.sends) {
      const busInput = busInputs.get(send.busId);
      if (!busInput) continue;
      const sendGain = new Tone.Gain(send.level);
      panVol.connect(sendGain);
      sendGain.connect(busInput);
      sendGains.set(send.busId, sendGain);
      disposables.push(() => sendGain.dispose());
    }
    trackParams.set(track.id, { panVol, filter: trackFilter, sendGains });

    const instrument = createInstrumentForTrack(track, ctx);
    instrument.output.connect(trackInput);
    instruments.set(track.id, instrument);
    disposables.push(() => instrument.dispose());

    // audio clips
    for (const clip of track.clips) {
      if (clip.kind !== 'audio') continue;
      const buffer = ctx.buffers.get(clip.assetId);
      if (!buffer) continue;
      const meta = getAssetById(clip.assetId)?.item;
      const assetBpm = meta?.type === 'loop' ? meta.bpm : undefined;
      const pitchRate = Math.pow(2, clip.pitchSemitones / 12);
      const timelineDuration = assetBpm ? buffer.duration * (assetBpm / project.bpm) : buffer.duration;
      const targetBufferDuration = timelineDuration * pitchRate;
      let playBuffer = buffer;
      if (Math.abs(targetBufferDuration - buffer.duration) > 0.002) {
        playBuffer = stretchAudioBuffer(buffer, targetBufferDuration, rawContext);
      }
      const timeScale = playBuffer.duration / timelineDuration;

      const player = new Tone.Player(new Tone.ToneAudioBuffer(playBuffer));
      player.loop = clip.loop;
      player.fadeIn = beatsToSeconds(clip.fadeInBeats, project.bpm);
      player.fadeOut = beatsToSeconds(clip.fadeOutBeats, project.bpm);
      player.volume.value = Tone.gainToDb(Math.max(0.0001, clip.gain));
      player.playbackRate = pitchRate;
      if (clip.loop) {
        player.loopStart = 0;
        player.loopEnd = playBuffer.duration;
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
        timeScale,
      });
      disposables.push(() => player.dispose());
    }
  }

  return {
    instruments,
    audioClips,
    trackParams,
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

interface AutomationParamLike {
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, endTime: number): unknown;
}

function scheduleAutomation(
  project: Project,
  graph: BuiltGraph,
  transport: ReturnType<typeof Tone.getTransport>,
): void {
  for (const lane of project.automation) {
    const target = graph.trackParams.get(lane.target.trackId);
    if (!target || lane.points.length === 0) continue;
    let param: AutomationParamLike | undefined;
    let mapValue: (value: number) => number = (v) => v;
    if (lane.target.param === 'volume') {
      param = target.panVol.volume as unknown as AutomationParamLike;
      mapValue = (value) => Tone.gainToDb(Math.max(0.0001, value));
    } else if (lane.target.param === 'pan') {
      param = target.panVol.pan as unknown as AutomationParamLike;
      mapValue = (value) => value * 2 - 1;
    } else if (lane.target.param === 'filter') {
      param = target.filter.frequency as unknown as AutomationParamLike;
      mapValue = (value) => 120 * Math.pow(18000 / 120, value);
    } else if (lane.target.param.startsWith('send:')) {
      const busId = lane.target.param.slice('send:'.length);
      const sendGain = target.sendGains.get(busId);
      if (!sendGain) continue;
      param = sendGain.gain as unknown as AutomationParamLike;
      mapValue = (value) => value;
    }
    if (!param) continue;
    const activeParam = param;
    const points = [...lane.points].sort((a, b) => a.beat - b.beat);
    transport.schedule((scheduledTime) => {
      activeParam.setValueAtTime(mapValue(points[0].value), scheduledTime);
    }, 0);
    for (let i = 0; i < points.length; i += 1) {
      const point = points[i];
      const next = points[i + 1];
      const time = beatsToSeconds(point.beat, project.bpm);
      transport.schedule((scheduledTime) => {
        activeParam.setValueAtTime(mapValue(point.value), scheduledTime);
        if (next) {
          const nextTime = beatsToSeconds(next.beat, project.bpm);
          activeParam.linearRampToValueAtTime(
            mapValue(next.value),
            scheduledTime + Math.max(0.01, nextTime - time),
          );
        }
      }, time);
    }
  }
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
    const offset = beatsToSeconds(playback.offsetBeat, bpm) * playback.timeScale;
    const duration = beatsToSeconds(playback.lengthBeats, bpm) * playback.timeScale;
    transport.schedule((scheduledTime) => {
      try {
        if (playback.loop) {
          playback.player.start(scheduledTime, offset % playback.player.buffer.duration);
          playback.player.stop(scheduledTime + beatsToSeconds(playback.lengthBeats, bpm));
        } else {
          playback.player.start(scheduledTime, offset, duration);
        }
      } catch {
        // ignore scheduling conflicts
      }
    }, time);
  }

  scheduleAutomation(project, graph, transport);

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
let playRequest=0;
let renderQueue:Promise<void>=Promise.resolve();

export async function startPlayback(
  project: Project,
  options: { loop: boolean; metronome: boolean;startBeat?:number },
): Promise<boolean> {
  stopPlayback();const id=playRequest;
  await renderQueue;if(id!==playRequest)return false;
  await Tone.start();
  if (project.usedPacks.length && !getRegistry()) await loadRegistryFromNetwork();
  if(id!==playRequest)return false;
  const offset=options.startBeat&&options.startBeat<project.lengthBeats?Math.max(0,options.startBeat):0;
  const assetIds = collectAssetIds(project);
  const buffers = await ensureProjectBuffers(assetIds);
  if(id!==playRequest)return false;
  const ctx = createDeviceContext(buffers, project.bpm);

  const transport = Tone.getTransport();
  transport.stop();
  transport.cancel(0);
  transport.seconds = 0;
  transport.bpm.value = project.bpm;

  const graph = buildGraph(project, ctx, { metering: true });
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
  // Schedule the whole song, so looping after a seek returns to the real beginning.
  const startTime=Tone.now()+.025;
  if(offset){
    // Events whose onset is before the cursor will not fire on Transport.start(offset).
    for(const t of project.tracks){const instrument=graph.instruments.get(t.id);if(!instrument||t.kind==='drum')continue;
      for(const c of t.clips)if(c.kind==='midi')for(const n of c.notes){const a=c.startBeat+n.startBeat,b=Math.min(a+n.durationBeats,c.startBeat+c.lengthBeats);if(a<offset&&offset<b)instrument.trigger(n.pitch,n.velocity,startTime,beatsToSeconds(b-offset,project.bpm));}}
    for(const c of graph.audioClips)if(c.startBeat<offset&&offset<c.startBeat+c.lengthBeats){
      const skip=beatsToSeconds(c.offsetBeat+offset-c.startBeat,project.bpm)*c.timeScale,left=beatsToSeconds(c.startBeat+c.lengthBeats-offset,project.bpm);
      if(c.loop){c.player.start(startTime,skip%c.player.buffer.duration);c.player.stop(startTime+left);}else if(skip<c.player.buffer.duration)c.player.start(startTime,skip,left*c.timeScale);
    }
    // Insert the interpolated automation value only on the first pass at the cursor.
    const window=renderWindow(project,offset,project.lengthBeats);
    for(const l of window.automation){const target=graph.trackParams.get(l.target.trackId),v=l.points[0]?.value;if(!target||v===undefined)continue;
      const kind=l.target.param,par=kind==='volume'?target.panVol.volume:kind==='pan'?target.panVol.pan:kind==='filter'?target.filter.frequency:target.sendGains.get(kind.slice(5))?.gain;
      const convert=(x:number)=>kind==='volume'?Tone.gainToDb(Math.max(.0001,x)):kind==='pan'?x*2-1:kind==='filter'?120*150**x:x;
      par?.setValueAtTime(convert(v),startTime);if(l.points[1]?.beat>0)par?.linearRampToValueAtTime(convert(l.points[1].value),startTime+beatsToSeconds(l.points[1].beat,project.bpm));}
  }
  transport.start(startTime,beatsToSeconds(offset,project.bpm));
  return true;
}

export function stopPlayback(): void {
  playRequest++;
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

export function getMasterLevelDb(): number {
  if (!masterMeter) return -Infinity;
  try {
    const value = masterMeter.getValue();
    return typeof value === 'number' ? value : value[0] ?? -Infinity;
  } catch {
    return -Infinity;
  }
}

// ---------------------------------------------------------------------------
// Offline rendering
// ---------------------------------------------------------------------------

export function renderProject(project:Project,options:{sampleRate?:number}={}):Promise<AudioBuffer>{
  const task=renderQueue.then(()=>renderOffline(project,options));renderQueue=task.then(()=>{},()=>{});return task;
}
async function renderOffline(
  project: Project,
  options: { sampleRate?: number } = {},
): Promise<AudioBuffer> {
  if (project.usedPacks.length && !getRegistry()) await loadRegistryFromNetwork();
  const assetIds = collectAssetIds(project);
  const buffers = await ensureProjectBuffers(assetIds);
  const ctx = createDeviceContext(buffers, project.bpm);
  const totalSeconds = beatsToSeconds(project.lengthBeats, project.bpm);
  const tailSeconds = 2;
  const rate=options.sampleRate ?? 44100;
  const render=async(part:Project,tail:number)=>{
    let graph: BuiltGraph | undefined;
    try {
      const buffer=await Tone.Offline(({transport})=>{
        graph=buildGraph(part,ctx,{metering:false});
        transport.bpm.value=part.bpm;
        scheduleProject(part,graph,transport,{loop:false,metronome:false});
        transport.loop=false;transport.start(0);
      },beatsToSeconds(part.lengthBeats,part.bpm)+tail,2,rate);
      const audio=buffer.get();
      if(!audio)throw Error('Offline render produced no audio buffer');
      return audio;
    } finally { graph?.dispose(); }
  };
  if(totalSeconds<=35)return render(project,tailSeconds);

  // 长工程一次性排入数千个 Web Audio 节点会让 Chromium 的离线计算急剧变慢。
  // 每次渲染八小节；预滚恢复效果器状态，并在接缝用短交叉淡化消除跳变。
  const frame=(beat:number)=>Math.round(beatsToSeconds(beat,project.bpm)*rate);
  const result=new AudioBuffer({length:frame(project.lengthBeats)+tailSeconds*rate,numberOfChannels:2,sampleRate:rate});
  const crossBeats=secondsToBeats(.025,project.bpm);
  for(let start=0;start<project.lengthBeats;start+=32){
    const next=Math.min(project.lengthBeats,start+32), last=next===project.lengthBeats;
    const from=Math.max(0,start-8),to=Math.min(project.lengthBeats,next+(last?0:crossBeats));
    const audio=await render(renderWindow(project,from,to),last?tailSeconds:1/rate);
    const pos=frame(start), skip=pos-frame(from);
    const size=Math.min(audio.length-skip,result.length-pos,last?result.length-pos:frame(to)-pos);
    const overlap=start===0?0:Math.min(size,frame(start+crossBeats)-pos);
    for(let ch=0;ch<2;ch++){
      const src=audio.getChannelData(ch),dest=result.getChannelData(ch);
      for(let i=0;i<overlap;i++){const w=i/overlap;dest[pos+i]=dest[pos+i]*(1-w)+src[skip+i]*w;}
      dest.set(src.subarray(skip+overlap,skip+size),pos+overlap);
    }
  }
  return result;
}

export interface RenderedStem {
  trackId: string;
  name: string;
  buffer: AudioBuffer;
}

export async function renderTrackStems(project: Project): Promise<RenderedStem[]> {
  const stems: RenderedStem[] = [];
  for (const track of project.tracks) {
    const stemProject: Project = {
      ...project,
      tracks: [track],
      buses: [],
      automation: project.automation.filter((lane) => lane.target.trackId === track.id),
      master: { volume: project.master.volume, inserts: [] },
    };
    const buffer = await renderProject(stemProject);
    stems.push({ trackId: track.id, name: track.name, buffer });
  }
  return stems;
}

// ---------------------------------------------------------------------------
// Live MIDI keyboard input preview
// ---------------------------------------------------------------------------

let liveSynth: Tone.PolySynth | null = null;
let liveTrackId: string | null = null;

export async function liveNoteOn(
  project: Project,
  trackId: string | null,
  midi: number,
  velocity: number,
): Promise<void> {
  await Tone.start();
  const track = project.tracks.find((t) => t.id === trackId) ?? project.tracks[0];
  if (!liveSynth || liveTrackId !== track?.id) {
    liveSynth?.dispose();
    const preset = resolvePreset(track?.instrument.preset, getRegistry()?.presets ?? []);
    const params = preset?.params ?? {};
    const synth = new Tone.PolySynth(Tone.MonoSynth, {
      oscillator: { type: 'sawtooth' },
      filter: {
        type: 'lowpass',
        frequency: Number(params.cutoff ?? 2600),
        Q: Number(params.resonance ?? 1.2),
      },
      envelope: {
        attack: Number(params.attack ?? 0.01),
        decay: Number(params.decay ?? 0.25),
        sustain: Number(params.sustain ?? 0.55),
        release: Number(params.release ?? 0.4),
      },
    });
    synth.volume.value = -6;
    synth.toDestination();
    liveSynth = synth;
    liveTrackId = track?.id ?? null;
  }
  try {
    liveSynth.triggerAttack(midiToFreq(midi), Tone.now(), Math.max(0.05, Math.min(1, velocity)));
  } catch {
    // ignore duplicate attacks
  }
}

export function liveNoteOff(midi: number): void {
  if (!liveSynth) return;
  try {
    liveSynth.triggerRelease(midiToFreq(midi), Tone.now());
  } catch {
    // ignore
  }
}
