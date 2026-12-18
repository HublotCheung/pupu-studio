/* Hublot_Cheung */
/**
 * WSOLA-style time stretching (waveform similarity overlap-add).
 * Stretches an AudioBuffer to a target duration while preserving pitch.
 */
export function stretchAudioBuffer(
  buffer: AudioBuffer,
  targetDurationSec: number,
  context: BaseAudioContext,
): AudioBuffer {
  const sampleRate = buffer.sampleRate;
  const origLen = buffer.length;
  const targetLen = Math.max(1, Math.round(targetDurationSec * sampleRate));
  if (Math.abs(targetLen - origLen) <= 2) return buffer;

  const channels = buffer.numberOfChannels;
  const grain = 2048;
  const hopOut = grain / 2;
  const ratio = origLen / targetLen;
  const searchRadius = 128;
  const templateLen = 256;
  const src0 = buffer.getChannelData(0);

  const positions: number[] = [];
  let prevPos = 0;
  const grainCount = Math.ceil(targetLen / hopOut) + 1;
  for (let i = 0; i < grainCount; i += 1) {
    if (i === 0) {
      positions.push(0);
      prevPos = 0;
      continue;
    }
    const expected = Math.round(prevPos + hopOut * ratio);
    let bestPos = expected;
    let bestScore = -Infinity;
    const templateStart = prevPos + hopOut;
    for (let delta = -searchRadius; delta <= searchRadius; delta += 2) {
      const candidate = expected + delta;
      if (candidate < 0 || candidate + templateLen >= origLen) continue;
      let score = 0;
      if (templateStart + templateLen < origLen) {
        for (let k = 0; k < templateLen; k += 2) {
          score += src0[templateStart + k] * src0[candidate + k];
        }
      } else {
        score = -Math.abs(delta);
      }
      if (score > bestScore) {
        bestScore = score;
        bestPos = candidate;
      }
    }
    if (bestPos < 0) bestPos = 0;
    positions.push(bestPos);
    prevPos = bestPos;
  }

  const window = new Float32Array(grain);
  for (let i = 0; i < grain; i += 1) {
    window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (grain - 1));
  }

  const output = context.createBuffer(channels, targetLen, sampleRate);
  for (let ch = 0; ch < channels; ch += 1) {
    const src = buffer.getChannelData(ch);
    const dst = output.getChannelData(ch);
    const weights = new Float32Array(targetLen);
    for (let g = 0; g < positions.length; g += 1) {
      const outPos = g * hopOut;
      const inPos = positions[g];
      for (let j = 0; j < grain; j += 1) {
        const o = outPos + j;
        const s = inPos + j;
        if (o >= targetLen) break;
        if (s >= origLen) break;
        dst[o] += src[s] * window[j];
        weights[o] += window[j];
      }
    }
    for (let i = 0; i < targetLen; i += 1) {
      if (weights[i] > 0.0001) dst[i] /= weights[i];
    }
  }
  return output;
}
