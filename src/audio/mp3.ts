/* Hublot_Cheung */
/** MP3 encoding via @breezystack/lamejs (LGPL-3.0 — see NOTICE). */
export async function encodeMp3Buffer(buffer: AudioBuffer, kbps = 192): Promise<Uint8Array> {
  const { Mp3Encoder } = await import('@breezystack/lamejs');
  const channels = Math.min(2, buffer.numberOfChannels);
  const encoder = new Mp3Encoder(channels, buffer.sampleRate, kbps);
  const left = buffer.getChannelData(0);
  const right = channels > 1 ? buffer.getChannelData(1) : left;
  const blockSize = 1152;
  const chunks: Uint8Array[] = [];

  const toInt16 = (input: Float32Array, start: number, len: number): Int16Array => {
    const out = new Int16Array(len);
    for (let i = 0; i < len; i += 1) {
      const sample = Math.max(-1, Math.min(1, input[start + i] ?? 0));
      out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
    return out;
  };

  for (let offset = 0; offset < buffer.length; offset += blockSize) {
    const len = Math.min(blockSize, buffer.length - offset);
    const leftChunk = toInt16(left, offset, len);
    const encoded =
      channels > 1
        ? encoder.encodeBuffer(leftChunk, toInt16(right, offset, len))
        : encoder.encodeBuffer(leftChunk);
    if (encoded.length > 0) chunks.push(encoded);
  }
  const tail = encoder.flush();
  if (tail.length > 0) chunks.push(tail);

  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const result = new Uint8Array(total);
  let cursor = 0;
  for (const chunk of chunks) {
    result.set(chunk, cursor);
    cursor += chunk.length;
  }
  return result;
}
