// BolMechanic - Wispr Flow Client Utility
// Converts recorded browser audio to 16kHz mono 16-bit PCM WAV and calls /api/transcribe

import { automotiveDictionaryContext } from '../data/dtcDatabase';

/**
 * Resample an AudioBuffer to 16kHz mono and encode as Base64 WAV.
 * Matches Wispr Flow API specification (16kHz single-channel 16-bit PCM WAV).
 */
export async function blobTo16kWavBase64(audioBlob) {
  const arrayBuffer = await audioBlob.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);
    const targetSampleRate = 16000;
    const frameCount = Math.ceil(decoded.duration * targetSampleRate);
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetSampleRate);

    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);

    const resampled = await offlineCtx.startRendering();
    const samples = resampled.getChannelData(0);
    const wavBuffer = encodeWavPcm16(samples, targetSampleRate);
    return arrayBufferToBase64(wavBuffer);
  } finally {
    await audioCtx.close();
  }
}

function encodeWavPcm16(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Audio format: PCM
  view.setUint16(22, 1, true); // Channels: Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Transcribe audio blob via server proxy to Wispr Flow REST API.
 */
export async function transcribeWithWispr(audioBlob, customApiKey = '') {
  const base64Audio = await blobTo16kWavBase64(audioBlob);

  const res = await fetch('/api/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audio: base64Audio,
      apiKey: customApiKey || undefined,
      dictionaryContext: automotiveDictionaryContext,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.message || 'Wispr transcription failed');
    err.code = data.error || 'wispr_error';
    throw err;
  }

  return data.text || '';
}
