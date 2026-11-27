// Ring Runner: Coastal Flight — procedural sound.
//
// No audio files: the engine note, wind rush, ring chime and touchdown
// thump are synthesised with WebAudio oscillators and filtered noise, so
// the game stays a handful of text files that play offline. Sound starts
// on the first key press or click, as browsers require.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;

  function ensure() {
    if (ctx) return true;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.16, when = 0) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ctx.currentTime + when;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    engine(throttle, speed, engineOn) {
      if (!ctx) return;
      const target = engineOn ? 0.03 + throttle * 0.1 : 0.005;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(50 + throttle * 95 + speed * 0.25, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.12, speed * 0.0016), ctx.currentTime, 0.15);
    },
    ringChime() {
      tone(880, 0.18, 'sine', 0.18);
      tone(1318, 0.28, 'sine', 0.14, 0.08);
    },
    fanfare() {
      tone(659, 0.16, 'triangle', 0.18);
      tone(880, 0.16, 'triangle', 0.18, 0.14);
      tone(1175, 0.34, 'triangle', 0.2, 0.28);
    },
    thump(hard) {
      tone(hard ? 70 : 95, hard ? 0.4 : 0.22, 'sine', hard ? 0.3 : 0.18);
    },
    stallBuzz() {
      tone(196, 0.12, 'square', 0.06);
    },
  };
}
