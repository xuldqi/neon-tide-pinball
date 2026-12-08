// Synthesised sound: every effect is an oscillator burst through the Web Audio
// API, and a quiet bass+pluck loop runs once the player first gestures. No
// audio files. Everything is a no-op until unlock() runs, so headless runs and
// the self-test stay silent and never throw.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  function noise(dur, vol, lowpass = 1200) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.value = vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch {
      // Audio is decoration.
    }
  }

  // A slow Am–F–C–G bass walk with a soft pluck on top, one bar per second.
  const BASS = [110, 87.31, 130.81, 98];
  const PLUCK = [440, 523.25, 659.25, 523.25, 440, 392, 523.25, 659.25];
  function startMusic() {
    if (!ctx || musicTimer !== null) return;
    musicTimer = setInterval(() => {
      if (!ctx || muted) return;
      const bar = Math.floor(musicStep / 8) % 4;
      if (musicStep % 8 === 0) tone(BASS[bar], 0.9, 'sine', 0.10);
      if (musicStep % 2 === 0) tone(PLUCK[musicStep % 8], 0.35, 'triangle', 0.045);
      musicStep += 1;
    }, 125);
  }

  return {
    unlock() {
      if (ensure()) {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        startMusic();
      }
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    flipper() { tone(180, 0.07, 'square', 0.10, 320); },
    bumper() { tone(520, 0.12, 'sine', 0.22, 180); noise(0.05, 0.08, 3000); },
    sling() { tone(300, 0.08, 'square', 0.14, 520); },
    rollover() { tone(880, 0.09, 'sine', 0.14, 1320); },
    dropTarget() { tone(240, 0.10, 'square', 0.16, 120); noise(0.06, 0.10, 1800); },
    ramp() { tone(392, 0.16, 'triangle', 0.16, 784); tone(784, 0.14, 'sine', 0.10, 1174, 0.08); },
    orbit() { tone(659, 0.14, 'triangle', 0.14, 988); },
    launch() { noise(0.25, 0.12, 900); tone(140, 0.25, 'sawtooth', 0.08, 420); },
    drain() { tone(330, 0.5, 'sine', 0.18, 82); },
    extraBall() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'triangle', 0.14, null, i * 0.09)); },
    gameOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.28, 'triangle', 0.14, null, i * 0.16)); },
    letter() { tone(1047, 0.10, 'sine', 0.14, 1568); },
  };
}
