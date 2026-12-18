/* Hublot_Cheung */
export interface WebMidiSession {
  inputCount: number;
  stop: () => void;
}

interface MidiInputLike {
  onmidimessage: ((event: { data?: Uint8Array | null }) => void) | null;
}

interface MidiAccessLike {
  inputs: Map<string, MidiInputLike>;
}

export async function startWebMidi(
  onNote: (midi: number, velocity: number, on: boolean) => void,
): Promise<WebMidiSession> {
  if (typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
    throw new Error('Web MIDI is not supported in this browser');
  }
  const request = (
    navigator as unknown as { requestMIDIAccess: () => Promise<MidiAccessLike> }
  ).requestMIDIAccess;
  const access = await request.call(navigator);
  const handler = (event: { data?: Uint8Array | null }) => {
    const data = event.data;
    if (!data || data.length < 2) return;
    const status = data[0] & 0xf0;
    const midi = data[1];
    const velocity = (data[2] ?? 0) / 127;
    if (status === 0x90 && velocity > 0) onNote(midi, velocity, true);
    else if (status === 0x80 || (status === 0x90 && velocity === 0)) onNote(midi, 0, false);
  };
  let inputCount = 0;
  access.inputs.forEach((input) => {
    input.onmidimessage = handler;
    inputCount += 1;
  });
  return {
    inputCount,
    stop() {
      access.inputs.forEach((input) => {
        input.onmidimessage = null;
      });
    },
  };
}
