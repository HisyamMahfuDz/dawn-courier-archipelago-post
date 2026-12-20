// Procedural WebAudio: engine hum, wind rush, chimes and thuds. No files.
export function makeAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return false; }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer; noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 900;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }
  function tone(freq, dur, type = 'sine', vol = 0.16, when = 0) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    const t = ctx.currentTime + when;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    get muted() { return muted; },
    toggleMute() { muted = !muted; if (muted && engineGain) { engineGain.gain.value = 0; windGain.gain.value = 0; } return muted; },
    engine(throttle, speed, flying) {
      if (!ctx || muted) return;
      const target = flying ? 0.035 + throttle * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
      engineOsc.frequency.setTargetAtTime(52 + throttle * 88 + speed * 0.35, ctx.currentTime, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speed / 1400) : 0, ctx.currentTime, 0.2);
    },
    chime(centre) { tone(centre ? 1318 : 880, 0.35); tone(centre ? 1760 : 1174, 0.4, 'sine', 0.13, 0.09); },
    drop() { tone(392, 0.22, 'triangle', 0.18); tone(587, 0.3, 'triangle', 0.14, 0.12); },
    thud() { tone(74, 0.4, 'sine', 0.32); tone(49, 0.55, 'triangle', 0.26, 0.03); },
    alarm() { tone(988, 0.14, 'square', 0.05); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.16, i * 0.13)); },
    click() { tone(740, 0.07, 'triangle', 0.1); },
  };
}
