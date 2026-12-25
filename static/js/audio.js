/**
 * Pure Web Audio API 16kHz 16-bit mono PCM WAV recorder with live AnalyserNode
 * waveform feedback + base64 WAV playback + guaranteed cleanup on modal close.
 */

let audioCtx = null;
let mediaStream = null;
let sourceNode = null;
let analyserNode = null;
let processorNode = null;
let rafId = null;
let chunks = [];
let recording = false;
let activeAudio = null;
let activeOnEnd = null;

function downsampleBuffer(buffer, inputRate, targetRate) {
  if (targetRate === inputRate) return buffer;
  const ratio = inputRate / targetRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Float32Array(newLength);
  let outOffset = 0;
  let inOffset = 0;
  while (outOffset < result.length) {
    const nextInOffset = Math.round((outOffset + 1) * ratio);
    let sum = 0;
    let count = 0;
    for (let i = inOffset; i < nextInOffset && i < buffer.length; i++) {
      sum += buffer[i];
      count++;
    }
    result[outOffset] = count > 0 ? sum / count : 0;
    outOffset++;
    inOffset = nextInOffset;
  }
  return result;
}

function encodeWAV(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([view], { type: "audio/wav" });
}

export function isRecording() {
  return recording;
}

export async function startRecording({ onLevel } = {}) {
  if (recording) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    const err = new Error("Microphone recording is not available in this browser.");
    err.code = "mic_missing";
    throw err;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (domErr) {
    const name = domErr?.name || "";
    const err = new Error(
      name === "NotFoundError"
        ? "No microphone was found on this device. Tap a meal chip or snap a photo instead."
        : "Microphone permission was declined. You can tap a meal chip or snap a photo instead."
    );
    err.code = name === "NotFoundError" ? "mic_missing" : "mic_denied";
    throw err;
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume().catch(() => {});
  }
  sourceNode = audioCtx.createMediaStreamSource(mediaStream);
  analyserNode = audioCtx.createAnalyser();
  analyserNode.fftSize = 64;
  processorNode = audioCtx.createScriptProcessor(4096, 1, 1);
  chunks = [];

  processorNode.onaudioprocess = (event) => {
    if (!recording) return;
    chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)));
  };

  sourceNode.connect(analyserNode);
  analyserNode.connect(processorNode);
  processorNode.connect(audioCtx.destination);
  recording = true;

  if (typeof onLevel === "function") {
    const bins = new Uint8Array(analyserNode.frequencyBinCount);
    const tick = () => {
      if (!recording || !analyserNode) return;
      analyserNode.getByteFrequencyData(bins);
      let sum = 0;
      for (let i = 0; i < bins.length; i++) sum += bins[i];
      const level = Math.min(1, sum / (bins.length * 140));
      onLevel(level, bins);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }
}

function teardownRecorder() {
  recording = false;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  try { processorNode?.disconnect(); } catch {}
  try { analyserNode?.disconnect(); } catch {}
  try { sourceNode?.disconnect(); } catch {}
  try { mediaStream?.getTracks().forEach((t) => t.stop()); } catch {}
  const ctx = audioCtx;
  processorNode = null;
  analyserNode = null;
  sourceNode = null;
  mediaStream = null;
  audioCtx = null;
  if (ctx) {
    ctx.close().catch(() => {});
  }
}

export async function stopRecording() {
  if (!recording) return null;
  const inputRate = audioCtx ? audioCtx.sampleRate : 44100;
  const captured = chunks;
  chunks = [];
  teardownRecorder();

  let totalLen = 0;
  for (const c of captured) totalLen += c.length;
  const merged = new Float32Array(totalLen);
  let off = 0;
  for (const c of captured) {
    merged.set(c, off);
    off += c.length;
  }

  const downsampled = downsampleBuffer(merged, inputRate, 16000);
  if (downsampled.length < 3200) {
    const err = new Error("That clip was a bit short — try speaking for at least 1 second.");
    err.code = "too_short";
    throw err;
  }
  return encodeWAV(downsampled, 16000);
}

export function playBase64Wav(b64, { onEnd } = {}) {
  stopPlayback();
  if (!b64) {
    if (onEnd) onEnd();
    return null;
  }
  const src = b64.startsWith("data:") ? b64 : `data:audio/wav;base64,${b64}`;
  const audio = new Audio(src);
  activeAudio = audio;
  activeOnEnd = onEnd || null;

  const done = () => {
    if (activeAudio !== audio) return;
    activeAudio = null;
    const cb = activeOnEnd;
    activeOnEnd = null;
    if (cb) cb();
  };

  audio.onended = done;
  audio.onerror = done;
  audio.play().catch(done);
  return audio;
}

export function stopPlayback() {
  if (activeAudio) {
    try { activeAudio.pause(); activeAudio.src = ""; } catch {}
    activeAudio = null;
  }
  if (activeOnEnd) {
    const cb = activeOnEnd;
    activeOnEnd = null;
    cb();
  }
}

export function stopAllAudio() {
  stopPlayback();
  if (recording) {
    chunks = [];
    teardownRecorder();
  }
}
