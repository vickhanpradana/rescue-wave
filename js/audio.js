window.RWAudio = (() => {
  let ctx = null, masterGain = null, musicGain = null, sfxGain = null;
  let muted = false, started = false, step = 0, timerId = null;

  const SCALE = [293.66, 349.23, 392.00, 440.00, 523.25, 587.33, 698.46, 783.99];
  const MELODY = [0,-1,2,-1,4,-1,2,3, 1,-1,-1,3,5,-1,4,-1, 0,-1,2,4,6,-1,5,4, 3,-1,2,-1,1,2,0,-1];
  const BASS   = [1,-1,-1,1,-1,2,-1,-1, 1,-1,3,-1,2,-1,1,-1, 0,-1,-1,0,-1,2,-1,3, 1,-1,2,-1,0,-1,1,2];

  function ensureCtx() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    masterGain = ctx.createGain(); masterGain.gain.value = muted ? 0 : 0.85; masterGain.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.34; musicGain.connect(masterGain);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55; sfxGain.connect(masterGain);
  }

  function start() {
    ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (started) return;
    started = true;
    startAmbient();
    timerId = setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      playStep(step++);
    }, 245);
  }

  function toggleMute() {
    ensureCtx();
    muted = !muted;
    if (masterGain) masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.05);
    return muted;
  }

  function playStep(s) {
    const i = s % 32;
    if (i % 8 === 0) playDrum(88, 0.22, 0.52);
    if (i % 8 === 3) playDrum(115, 0.15, 0.34);
    if (i % 8 === 5) playDrum(100, 0.17, 0.38);
    if (i % 4 === 2) playShaker(0.18);
    if (BASS[i] >= 0) playNote(SCALE[BASS[i]] * 0.5, 0.34, 0.24, 'sine');
    if (MELODY[i] >= 0) playNote(SCALE[MELODY[i]], 0.44, 0.22, 'triangle');
  }

  function playDrum(freq, dur, gv) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + dur);
    g.gain.setValueAtTime(gv, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(musicGain); osc.start(now); osc.stop(now + dur + 0.02);
  }

  function playShaker(gv) {
    const now = ctx.currentTime;
    const len = ctx.sampleRate * 0.06;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3600;
    const g = ctx.createGain(); g.gain.setValueAtTime(gv, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(f); f.connect(g); g.connect(musicGain); src.start(now);
  }

  function playNote(freq, dur, gv, type) {
    const now = ctx.currentTime;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.type = type; o2.type = 'sine';
    o1.frequency.setValueAtTime(freq, now); o2.frequency.setValueAtTime(freq * 2, now);
    g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(gv, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o1.connect(g); o2.connect(g); g.connect(musicGain);
    o1.start(now); o2.start(now); o1.stop(now + dur + 0.02); o2.stop(now + dur + 0.02);
  }

  function startAmbient() {
    const now = ctx.currentTime;
    const len = ctx.sampleRate * 2.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      d[i] = (last + 0.02 * w) / 1.02; last = d[i];
    }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 360;
    const g = ctx.createGain(); g.gain.value = 0.22;
    src.connect(flt); flt.connect(g); g.connect(masterGain); src.start(now);
  }

  function tone(freq, dur, gv, when) {
    ensureCtx(); if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(gv, when); g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    o.connect(g); g.connect(sfxGain); o.start(when); o.stop(when + dur + 0.02);
  }

  return {
    start, toggleMute,
    sfxJump() { ensureCtx(); if (!ctx) return; const n = ctx.currentTime; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(240, n); o.frequency.exponentialRampToValueAtTime(540, n + 0.14); g.gain.setValueAtTime(0.24, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.16); o.connect(g); g.connect(sfxGain); o.start(n); o.stop(n + 0.18); },
    sfxSlide() { ensureCtx(); if (!ctx) return; const n = ctx.currentTime; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(250, n); o.frequency.exponentialRampToValueAtTime(105, n + 0.16); g.gain.setValueAtTime(0.16, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.18); o.connect(g); g.connect(sfxGain); o.start(n); o.stop(n + 0.2); },
    sfxRescue() { ensureCtx(); if (!ctx) return; const n = ctx.currentTime; [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.22, 0.22, n + i * 0.055)); },
    sfxHit() { ensureCtx(); if (!ctx) return; const n = ctx.currentTime; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(170, n); o.frequency.exponentialRampToValueAtTime(52, n + 0.24); g.gain.setValueAtTime(0.34, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.26); o.connect(g); g.connect(sfxGain); o.start(n); o.stop(n + 0.28); },
    sfxQuiz() { ensureCtx(); if (!ctx) return; const n = ctx.currentTime; tone(660, 0.1, 0.22, n); tone(880, 0.14, 0.22, n + 0.08); },
    sfxVictory() { ensureCtx(); if (!ctx) return; const n = ctx.currentTime; [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.42, 0.26, n + i * 0.09)); },
    sfxSpeak() { ensureCtx(); if (!ctx) return; tone(430 + Math.random() * 70, 0.05, 0.07, ctx.currentTime); }
  };
})();