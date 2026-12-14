import { clamp } from './sim/match.js';
import { asset } from './render/assets.js';

const TRACKS = ['skyline', 'terraces', 'rush', 'goal', 'shoe', 'volley', 'perfect', 'catchball', 'pass', 'call', 'spark',
  'overdrive', 'cannon', 'fanfare', 'kickoff', 'steal', 'landing', 'ready', 'win', 'cross', 'breakaway'];

// Sample playback, looping music/crowd beds and procedural noise layers (crowd roar, ball whoosh).
export function createAudio(ctx) {
  const buffers = new Map();
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -14;
  master.ratio.value = 3.5;
  master.connect(ctx.destination);
  const crowdBus = ctx.createGain(), musicBus = ctx.createGain(), sfxBus = ctx.createGain();
  for (const g of [crowdBus, musicBus, sfxBus]) { g.gain.value = 0; g.connect(master); }
  let musicDuck = 1;
  const ready = Promise.all(TRACKS.map(async (name) => {
    try {
      const res = await fetch(asset(name + '.mp3'));
      if (!res.ok) return;
      const buf = await ctx.decodeAudioData(await res.arrayBuffer());
      buffers.set(name, buf);
      if (name === 'skyline' || name === 'terraces') {
        const s = ctx.createBufferSource();
        s.buffer = buf; s.loop = true;
        s.connect(name === 'skyline' ? musicBus : crowdBus);
        s.start();
      }
    } catch { /* missing sample: stay silent */ }
  }));

  function play(name, vol, rate = 1, pan = 0) {
    const buf = buffers.get(name);
    if (!buf) return;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf;
    s.playbackRate.value = rate;
    g.gain.value = vol;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      s.connect(g).connect(p).connect(sfxBus);
    } else s.connect(g).connect(sfxBus);
    s.start();
  }
  let soundOn = false, musicOn = false, inGame = false;
  function mix(sound, music, game) {
    soundOn = sound; musicOn = music; inGame = game;
    musicBus.gain.setTargetAtTime(sound && music ? (game ? 0.2 : 0.36) * musicDuck : 0, ctx.currentTime, 0.09);
    sfxBus.gain.setTargetAtTime(+!!sound, ctx.currentTime, 0.012);
  }
  // Briefly pull the music down under big moments.
  function duck(amount, seconds) {
    musicDuck = 1 - amount;
    mix(soundOn, musicOn, inGame);
    setTimeout(() => { musicDuck = 1; mix(soundOn, musicOn, inGame); }, seconds * 1000);
  }

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  function band(freq, q, pan) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = noise; s.loop = true;
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    p.pan.value = pan; g.gain.value = 0;
    s.connect(f).connect(g).connect(p).connect(master);
    return { src: s, gain: g.gain, f: f.frequency, pan: p.pan };
  }
  function hit(freq, dur, vol, pan = 0, delay = 0) {
    if (!soundOn) return;
    const b = band(freq, 0.85, pan), t = ctx.currentTime + delay;
    b.gain.setValueAtTime(1e-4, t);
    b.gain.linearRampToValueAtTime(vol, t + 0.006);
    b.gain.exponentialRampToValueAtTime(1e-4, t + dur);
    b.src.start(t, Math.random());
    b.src.stop(t + dur);
  }
  const roar = [band(590, 2.9, -0.73), band(830, 3.1, 0.73)];
  const whoosh = band(1300, 1.6, 0);
  for (const b of [...roar, whoosh]) b.src.start(0, Math.random());

  function update(m, on, me = 0, hype = 0) {
    const now = ctx.currentTime, b = m.b, p = m.ps[me];
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    crowdBus.gain.setTargetAtTime(on && m.mode < 0 ? 0.32 : 0, now, 0.16);
    const rally = Math.max(hype, Math.min(1, m.hits / 14));
    const goal = m.goal >= 0 ? Math.min(1, m.wait) : 0;
    roar.forEach((r, i) => {
      const v = 0.023 + 0.05 * rally + 0.18 * goal + 0.006 * Math.sin(m.time * 3 + i * 5);
      r.gain.setTargetAtTime(on && m.mode < 0 ? v : 0, now, 0.13);
      r.f.setTargetAtTime(540 + i * 230 + 140 * rally + 180 * goal, now, 0.09);
    });
    whoosh.gain.setTargetAtTime(on && m.wait <= 0 && m.carrier < 0 && m.mode !== 1 ? 0.09 / (1 + d * 0.4) : 0, now, 0.04);
    whoosh.pan.setTargetAtTime(clamp((b.x - p.x) / 6, -1, 1), now, 0.05);
    whoosh.f.setTargetAtTime(480 + b.speed * 26 + 1200 / (1 + d), now, 0.04);
  }
  function clap(pan) { for (const t of [0, 0.012, 0.026, 0.043]) hit(1750, 0.09, 0.04, pan, t); }
  function tone(freq, dur = 0.12, vol = 0.055, type = 'triangle') {
    if (!soundOn) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(1e-4, ctx.currentTime + dur);
    o.connect(g).connect(master);
    o.start(); o.stop(ctx.currentTime + dur);
  }
  function sweep(from, to, dur, vol) {
    if (!soundOn) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
    o.connect(g).connect(master);
    o.start(); o.stop(t + dur);
  }
  return { update, hit, clap, play, mix, duck, tone, sweep, ready, buffers };
}
