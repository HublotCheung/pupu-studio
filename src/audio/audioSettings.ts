/* Hublot_Cheung */
import * as Tone from 'tone';
import type { AudioPrefs } from '../core/preferences';

let appliedLatencyHint: string | null = null;

export async function listAudioOutputs(): Promise<{ deviceId: string; label: string }[]> {
  try {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((device) => device.kind === 'audiooutput')
      .map((device, index) => ({
        deviceId: device.deviceId,
        label: device.label || `Output ${index + 1}`,
      }));
  } catch {
    return [];
  }
}

export function isOutputSelectionSupported(): boolean {
  try {
    const raw = Tone.getContext().rawContext as AudioContext & { setSinkId?: unknown };
    return typeof raw.setSinkId === 'function';
  } catch {
    return false;
  }
}

/** Apply latency hint (recreates the Tone context if needed), look-ahead and output device. */
export function applyAudioSettings(prefs: AudioPrefs, options: { allowContextRecreate?: boolean } = {}): void {
  try {
    if (options.allowContextRecreate !== false && appliedLatencyHint !== prefs.latencyHint) {
      try {
        const nextContext = new Tone.Context({ latencyHint: prefs.latencyHint });
        Tone.setContext(nextContext);
        appliedLatencyHint = prefs.latencyHint;
      } catch (err) {
        console.warn('Unable to apply latency hint', err);
      }
    }
    const context = Tone.getContext();
    const sampleRate = context.sampleRate || 44100;
    const seconds = prefs.bufferSize / sampleRate;
    context.lookAhead = Math.max(0.01, Math.min(0.2, seconds * 3));
    const raw = context.rawContext as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    if (typeof raw.setSinkId === 'function') {
      const target = prefs.outputDeviceId || '';
      void raw.setSinkId(target).catch(() => {
        // browser may require permission or reject non-default devices
      });
    }
  } catch (err) {
    console.warn('Unable to apply audio settings', err);
  }
}
