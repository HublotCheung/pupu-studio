/* Hublot_Cheung */
import { liveNoteOff, liveNoteOn } from './engine';
import { listMidiInputs, startWebMidi, type WebMidiSession } from './webMidi';
import { useProjectStore } from '../store/useProjectStore';
import type { MidiPrefs } from '../core/preferences';

export interface MidiManagerState {
  active: boolean;
  devices: { id: string; name: string }[];
  inputCount: number;
}

let session: WebMidiSession | null = null;
let state: MidiManagerState = { active: false, devices: [], inputCount: 0 };
const listeners = new Set<(state: MidiManagerState) => void>();

function setState(next: MidiManagerState): void {
  state = next;
  listeners.forEach((listener) => listener(state));
}

export function getMidiManagerState(): MidiManagerState {
  return state;
}

export function subscribeMidiManager(listener: (state: MidiManagerState) => void): () => void {
  listeners.add(listener);
  listener(state);
  return () => {
    listeners.delete(listener);
  };
}

export async function refreshMidiDevices(): Promise<{ id: string; name: string }[]> {
  try {
    const devices = await listMidiInputs();
    setState({ ...state, devices });
    return devices;
  } catch {
    return state.devices;
  }
}

export async function enableMidiInput(prefs: MidiPrefs): Promise<MidiManagerState> {
  disableMidiInput();
  const onNote = (midi: number, velocity: number, on: boolean) => {
    const projectState = useProjectStore.getState();
    if (on) void liveNoteOn(projectState.project, projectState.selectedTrackId, midi, velocity);
    else liveNoteOff(midi);
  };
  const nextSession = await startWebMidi(onNote, {
    inputId: prefs.inputId === 'all' ? undefined : prefs.inputId,
    channel: prefs.channel,
  });
  session = nextSession;
  setState({
    active: true,
    devices: nextSession.devices,
    inputCount: nextSession.inputCount,
  });
  return state;
}

export function disableMidiInput(): void {
  session?.stop();
  session = null;
  setState({ ...state, active: false, inputCount: 0 });
}
