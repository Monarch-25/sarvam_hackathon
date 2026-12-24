/**
 * Pure Web Audio API 16kHz 16-bit mono PCM WAV recorder + base64 WAV player.
 * Zero ffmpeg dependency — works cleanly with Sarvam Saaras v4 & Bulbul TTS.
 */

window.AaharAudio = (() => {
  let audioCtx = null;
  let mediaStream = null;
  let sourceNode = null;
  let processorNode = null;
  let chunks = [];
  let isRecording = false;
  let currentAudio = null;

  function downsampleBuffer(buffer, inputSampleRate, targetSampleRate) {
    if (targetSampleRate === inputSampleRate) return buffer;
    const ratio = inputSampleRate / targetSampleRate;
    const newLength = Math.round(buffer.length / ratio);
    const result = new Float32Array(newLength);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < result.length) {
      const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
        accum += buffer[i];
        count++;
      }
      result[offsetResult] = count > 0 ? accum / count : 0;
      offsetResult++;
      offsetBuffer = nextOffsetBuffer;
    }
    return result;
  }

  function encodeWAV(samples, sampleRate) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    function writeString(offset, str) {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    }

    writeString(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true); // PCM chunk length
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, "data");
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return new Blob([view], { type: "audio/wav" });
  }

  async function startRecording() {
    if (isRecording) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Microphone access is not supported in this browser.");
    }
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
    sourceNode = audioCtx.createMediaStreamSource(mediaStream);
    processorNode = audioCtx.createScriptProcessor(4096, 1, 1);
    chunks = [];
    processorNode.onaudioprocess = (event) => {
      if (!isRecording) return;
      const inputData = event.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(inputData));
    };
    sourceNode.connect(processorNode);
    processorNode.connect(audioCtx.destination);
    isRecording = true;
  }

  async function stopRecording() {
    if (!isRecording) return null;
    isRecording = false;
    const inputRate = audioCtx ? audioCtx.sampleRate : 44100;

    if (processorNode) processorNode.disconnect();
    if (sourceNode) sourceNode.disconnect();
    if (mediaStream) mediaStream.getTracks().forEach((t) => t.stop());
    if (audioCtx) {
      await audioCtx.close().catch(() => {});
    }

    let totalLength = 0;
    for (const c of chunks) totalLength += c.length;
    const merged = new Float32Array(totalLength);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }

    const downsampled = downsampleBuffer(merged, inputRate, 16000);
    chunks = [];
    processorNode = null;
    sourceNode = null;
    mediaStream = null;
    audioCtx = null;

    if (downsampled.length < 1600) {
      throw new Error("Recording was too short. Please speak for at least 1 second.");
    }
    return encodeWAV(downsampled, 16000);
  }

  function playBase64Wav(b64, onEnd) {
    stopPlayback();
    if (!b64) return null;
    const clean = b64.startsWith("data:") ? b64 : `data:audio/wav;base64,${b64}`;
    currentAudio = new Audio(clean);
    currentAudio.onended = () => {
      currentAudio = null;
      if (onEnd) onEnd();
    };
    currentAudio.onerror = () => {
      currentAudio = null;
      if (onEnd) onEnd();
    };
    currentAudio.play().catch(() => {
      if (onEnd) onEnd();
    });
    return currentAudio;
  }

  function stopPlayback() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
  }

  return {
    startRecording,
    stopRecording,
    playBase64Wav,
    stopPlayback,
    get recording() {
      return isRecording;
    },
  };
})();
