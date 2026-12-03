// Ember Coast Grand Prix — synthesised sound.
// No audio files: every sound is a WebAudio oscillator or filtered noise built
// at run time. The engine hum follows the player's speed; the countdown beeps,
// the lap chime and the finish fanfare are short note sequences.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function beep(freq, when, dur, type, vol) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime + when);
    gain.gain.linearRampToValueAtTime(vol || 0.18, ctx.currentTime + when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    isMuted() { return muted; },
    // Call every frame while racing; the hum tracks speed and drift.
    engine(speed, drifting, racing) {
      if (!ctx || muted || !engineGain) return;
      const target = racing ? 0.03 + Math.min(0.09, Math.abs(speed) / 560 * 0.09) : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.28 + (drifting ? 22 : 0), ctx.currentTime, 0.05);
    },
    countdown(final) {
      ensure();
      beep(final ? 880 : 440, 0, final ? 0.5 : 0.16, 'square', 0.16);
    },
    lap() { beep(660, 0, 0.12, 'sine', 0.2); beep(990, 0.12, 0.22, 'sine', 0.2); },
    scrape() { beep(140, 0, 0.08, 'sawtooth', 0.08); },
    fanfare() {
      ensure();
      [523, 659, 784, 1047].forEach((f, i) => beep(f, i * 0.14, 0.3, 'triangle', 0.2));
    },
  };
}
