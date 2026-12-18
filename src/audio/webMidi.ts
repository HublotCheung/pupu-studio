/* Hublot_Cheung */
export interface WebMidiSession {
  inputCount: number;
  devices: { id: string; name: string }[];
  stop: () => void;
}

interface MidiInputLike {
  id?: string;
  name?: string;
  onmidimessage: ((event: { data?: Uint8Array | null }) => void) | null;
}

interface MidiAccessLike {
  inputs: Map<string, MidiInputLike>;
}

async function requestAccess(): Promise<MidiAccessLike> {
  if (typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
    throw new Error('Web MIDI is not supported in this browser');
  }
  const request = (
    navigator as unknown as { requestMIDIAccess: () => Promise<MidiAccessLike> }
  ).requestMIDIAccess;
  return request.call(navigator);
}

export async function listMidiInputs(): Promise<{ id: string; name: string }[]> {
  const access = await requestAccess();
  const devices: { id: string; name: string }[] = [];
  access.inputs.forEach((input, key) => {
    devices.push({ id: input.id ?? key, name: input.name || input.id || key });
  });
  return devices;
}

export async function startWebMidi(
  onNote: (midi: number, velocity: number, on: boolean) => void,
  options: { inputId?: string; channel?: 'all' | number } = {},
): Promise<WebMidiSession> {
  const access = await requestAccess();
  const handler = (event: { data?: Uint8Array | null }) => {
    const data = event.data;
    if (!data || data.length < 2) return;
    const status = data[0] & 0xf0;
    const channel = (data[0] & 0x0f) + 1;
    if (typeof options.channel === 'number' && channel !== options.channel) return;
    const midi = data[1];
    const velocity = (data[2] ?? 0) / 127;
    if (status === 0x90 && velocity > 0) onNote(midi, velocity, true);
    else if (status === 0x80 || (status === 0x90 && velocity === 0)) onNote(midi, 0, false);
  };
  const devices: { id: string; name: string }[] = [];
  let inputCount = 0;
  access.inputs.forEach((input, key) => {
    const id = input.id ?? key;
    devices.push({ id, name: input.name || id });
    if (options.inputId && options.inputId !== 'all' && id !== options.inputId) return;
    input.onmidimessage = handler;
    inputCount += 1;
  });
  return {
    inputCount,
    devices,
    stop() {
      access.inputs.forEach((input) => {
        input.onmidimessage = null;
      });
    },
  };
}
