// SUNSET COAST RUSH — synthesized sound, no audio files.
// A tiny WebAudio synth: engine hum follows speed, filtered noise is the
// wind, short beeps count the lights down, a whoosh marks boost and a little
// fanfare plays at the finish. Everything is guarded so a missing or blocked
// AudioContext can never break the game.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    }
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      ctx = new AudioContextClass();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        const s = Math.sin(i * 12.9898) * 43758.5453;
        data[i] = (s - Math.floor(s)) * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 900;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      noise.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function beep(freq, dur, delay, volume) {
    if (muted || !ensure()) return;
    try {
      const t = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume ?? 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Sound is cosmetic; ignore failures.
    }
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    /** Continuous engine + wind, called every frame while racing. */
    engine(speedRatio, boosting) {
      if (muted || !ctx || !engineOsc) return;
      try {
        const target = 0.05 + speedRatio * 0.09 + (boosting ? 0.03 : 0);
        engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
        engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165 + (boosting ? 40 : 0), ctx.currentTime, 0.08);
        windGain.gain.setTargetAtTime(speedRatio * speedRatio * 0.05, ctx.currentTime, 0.15);
      } catch {
        // Ignore.
      }
    },
    engineOff() {
      if (!ctx || !engineGain) return;
      try {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
        windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      } catch {
        // Ignore.
      }
    },
    countBeep(final) {
      beep(final ? 880 : 440, final ? 0.4 : 0.18, 0, 0.14);
    },
    whoosh() {
      beep(220, 0.35, 0, 0.1);
      beep(440, 0.3, 0.08, 0.08);
    },
    hit() {
      beep(140, 0.22, 0, 0.16);
    },
    fanfare(win) {
      const notes = win ? [523, 659, 784, 1046] : [392, 494, 587];
      notes.forEach((freq, i) => beep(freq, 0.28, i * 0.16, 0.13));
    },
  };
}
