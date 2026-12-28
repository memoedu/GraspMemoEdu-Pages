// Decode the entire recording before exposing it to the native player. PCM WAV
// has a frame-count-based duration and does not depend on MP3 seek metadata.
export function encodePcmWave(channels, sampleRate) {
  const frames = channels[0].length;
  const frameBytes = 2 * channels.length;
  const buffer = new ArrayBuffer(44 + frames * frameBytes);
  const view = new DataView(buffer);
  const string = (offset, value) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  string(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true); string(8, 'WAVE');
  string(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * frameBytes, true); view.setUint16(32, frameBytes, true);
  view.setUint16(34, 16, true); string(36, 'data'); view.setUint32(40, frames * frameBytes, true);
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels.length; channel++) {
      const sample = Math.max(-1, Math.min(1, channels[channel][frame]));
      view.setInt16(44 + frame * frameBytes + channel * 2, sample * (sample < 0 ? 32768 : 32767), true);
    }
  }
  return buffer;
}

export async function prepareAudioPlayback(blob, sampleRate = 24000) {
  const Context = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (blob.type !== 'audio/mpeg' || !Context) return {blob};
  try {
    const context = new Context(1, 1, sampleRate);
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    if (!decoded.length || !Number.isFinite(decoded.duration) || decoded.duration <= 0) return {blob};
    const channels = Array.from({length: decoded.numberOfChannels}, (_, i) => decoded.getChannelData(i));
    return {blob: new Blob([encodePcmWave(channels, decoded.sampleRate)], {type: 'audio/wav'}),
      duration: decoded.length / decoded.sampleRate};
  } catch {
    // Some devices support native playback without Web Audio decoding.
    // Keep the original available to their media element.
    return {blob};
  }
}
