import './style.css';
import { Match, DT, DRILLS, emptyInput, intercept, clamp, CATCH_LIMIT, CARRY_TIME, tackleCue, looseDist, diveCue, abilityReady } from './sim/match.js';
import { KITS } from './sim/kits.js';
import { createAudio } from './audio.js';
let NET = null; // networking is loaded on demand
const loadNet = async () => (NET ??= await import('./net/net.js'));
import { asset } from './render/assets.js';

const $ = (s) => document.querySelector(s);
const main = $('main'), hud = $('#hud'), nav = $('nav');
const NAMES = ['Kai', 'Zuri', 'Rocco', 'Mimi'];
// Ability and passive art: single evenodd paths on a 24-unit grid.
const KIT_ICONS = {
  blaze: 'M12 1Q14 6 18 9Q21 12 20 16A8 8 0 0 1 4 16Q3 12 7 8Q7 12 9.5 13Q8 6 12 1ZM12 12Q15 15 15 18A3 3 0 0 1 9 18Q9 15 12 12Z',
  dome: 'M1 21A11 11 0 0 1 23 21ZM4.5 21A7.5 7.5 0 0 1 19.5 21ZM9 11H15L12 15ZM9 20H15L12 16Z',
  phantom: 'M14 3a5 5 0 1 0 .01 0M14 5a3 3 0 1 0 .01 0M5 12a3 3 0 1 0 .01 0M5 13.6a1.4 1.4 0 1 0 .01 0M8 17a3 3 0 1 0 .01 0M8 18.6a1.4 1.4 0 1 0 .01 0M1 7H7V9H1Z',
  blink: 'M14 1L4 14H11L9 23 20 9H13ZM1 4H5V6H1ZM0 9H3V11H0ZM19 17H23V19H19Z',
  carrier: 'M12 2a3 3 0 1 0 .01 0M6 9H17L20 14 17 15 15 12 14 17 17 23H14L11 18 8 23H5L9 16V12L7 15 4 14Z',
  keeper: 'M3 5a2 2 0 1 0 .01 0M21 5a2 2 0 1 0 .01 0M12 6a3 3 0 1 0 .01 0M3 9L9 12H15L21 9 22 11 16 15V23H13V18H11V23H8V15L2 11Z',
  showman: 'M12 1L15 8H23L17 13 19 21 12 16 5 21 7 13 1 8H9Z',
  thief: 'M2 9Q12 2 22 9L21 13Q12 9 3 13ZM6 11a3 3 0 1 0 .01 0M18 11a3 3 0 1 0 .01 0M6 18H18V20H6Z',
};
const kitIcon = (k) => '<svg viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="' + KIT_ICONS[k] + '"/></svg>';
const ROLE_ICON = ['carrier', 'keeper', 'showman', 'thief'];
// Ability callouts: [for you, for an ally, for a rival]
const ABILITY_CALL = {
  BLAZE: ['BLAZE RUN!', 'BLAZE RUN!', 'BLAZE RUN — WATCH OUT'],
  DOME: ['STASIS DOME!', 'STASIS DOME!', 'STASIS DOME'],
  ARMED: ['PHANTOM ARMED', 'PHANTOM ARMED', 'PHANTOM ARMED'],
  BLINK: ['BLINK!', 'BLINK!', 'BLINK!'],
};
const SELF_ABILITY = Object.keys(ABILITY_CALL);
const LEVELS = ['Rookie', 'Amateur', 'Professional', 'Elite'];
const ASSISTS = ['Off', 'Standard', 'Max'];
const QUALITY = ['Auto', 'Low', 'Medium', 'High'];
const coarse = matchMedia('(pointer:coarse)').matches;
const ICONS = {
  play: 'M5 2L22 12 5 22Z',
  train: 'M10 1H14V4H10ZM9 6H15L16 10H8ZM7 12H17L19 17H5ZM2 19H22V22H2Z',
  athlete: 'M12 2a5 5 0 1 0 .01 0M3 22V19Q3 13 12 13T21 19V22Z',
  friends: 'M8 3a4 4 0 1 0 .01 0M17 5a3.2 3.2 0 1 0 .01 0M0 21V18Q0 12 8 12T16 18V21ZM17.5 21V18Q17.5 14.5 15 12.6Q16 12 17 12Q24 12 24 17V21Z',
  pin: 'M12 23Q4 15 4 9a8 8 0 1 1 16 0Q20 15 12 23M12 6a3 3 0 1 0 .01 0',
  sound: 'M2 9H6L12 4V20L6 15H2ZM15 7Q21 12 15 17L14 15Q18 12 14 9ZM18 4Q27 12 18 20L17 18Q24 12 17 6Z',
  mute: 'M2 9H6L12 4V20L6 15H2ZM15 8L18 11 21 8 23 10 20 13 23 16 21 18 18 15 15 18 13 16 16 13 13 10Z',
  settings: 'M10 1H14L15 4 18 5 21 5 23 9 21 11V13L23 15 21 19 18 19 15 20 14 23H10L9 20 6 19 3 19 1 15 3 13V11L1 9 3 5 6 5 9 4ZM12 7a5 5 0 1 0 .01 0',
  full: 'M2 2H10V5H5V10H2ZM14 2H22V10H19V5H14ZM2 14H5V19H10V22H2ZM19 14H22V22H14V19H19Z',
  pause: 'M5 3H10V21H5ZM14 3H19V21H14Z',
  music: 'M8 5L21 2V17a4 3 0 1 1-3-3V7L10 9V19a4 3 0 1 1-3-3Z',
  wifi: 'M12 18a2 2 0 1 0 .01 0M5 12Q12 5 19 12L17 14Q12 9 7 14ZM1 8Q12 -2 23 8L21 10Q12 2 3 10Z',
};
const icon = (k) => '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="' + ICONS[k] + '"/></svg>';

// ---------------------------------------------------------------- Settings
const T = {
  dusk: true, rumble: true, id: 0, alt: false, level: 1, sound: true, music: true,
  reduce: matchMedia('(prefers-reduced-motion:reduce)').matches, replay: true,
  keys: ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'ShiftLeft', 'ControlLeft', 'KeyE', 'KeyQ', 'KeyF', 'KeyR', 'KeyG'],
  sense: 1, zone: 0.15, assist: 1, quality: 0, clutch: true, name: '',
  ...JSON.parse(localStorage.kickback || '{}'),
};
if (T.keys.length < 12) T.keys = [...T.keys, 'KeyG']; // saves from before abilities
const save = () => (localStorage.kickback = JSON.stringify(T));
const btn = (act, html, cls = '') => '<button data-act="' + act + '" class="' + cls + '">' + html + '</button>';

// ---------------------------------------------------------------- Audio & haptics
let ctx, audio;
function initAudio() {
  ctx ??= new AudioContext();
  audio ??= createAudio(ctx);
  ctx.resume();
}
let beat = 0;
setInterval(() => {
  if (!ctx || !T.music || document.hidden || audio?.buffers.has('skyline')) return;
  audio.tone([110, 164.8, 220, 246.94, 196, 164.8, 130.8, 146.8][beat % 8], 0.23, 0.022);
  if (beat % 2 === 0) audio.tone(64, 0.2, 0.12, 'sine');
  if (beat % 4 === 2 && T.sound) audio.clap(beat % 8 === 2 ? -0.18 : 0.18);
  beat++;
}, 235);
function rumble(ms) {
  if (!T.rumble || T.reduce) return;
  const pad = navigator.getGamepads?.()[0];
  if (pad?.vibrationActuator?.playEffect) pad.vibrationActuator.playEffect('dual-rumble', { duration: ms * 3, strongMagnitude: 0.42, weakMagnitude: 0.65 }).catch(() => {});
  else navigator.vibrate?.(ms);
}

// ---------------------------------------------------------------- Camera rig
const rot = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); return { x: c * x - s * z, z: s * x + c * z }; };
// Steering frame: the camera angle the stick steers by. It is locked while the stick is held, so
// Ball Cam turning to follow the ball never drags your run off course. Your own look drags still
// re-aim it, and it catches up with the camera when you let go or change direction.
let steerYaw = 0, steerDir = null;
const rig = {
  // pref: the player's Ball Cam choice. A drag only borrows the camera; it hands back after a moment.
  yaw: 0, pitch: 0, tracking: true, pref: true, lastLook: 0, base: 0,
  reset(base = this.base) { this.base = base; this.yaw = steerYaw = base; steerDir = null; this.pitch = 0; this.tracking = this.pref; },
  rotate(dx, dy) { this.tracking = false; this.lastLook = performance.now(); this.yaw += dx; steerYaw += dx; this.pitch = clamp(this.pitch + dy, -0.32, 0.76); },
  follow(dx, dz, dt, slow) {
    if (!this.tracking) return;
    if (Math.hypot(dx, dz) > 1.1) {
      // Lean toward the ball but always keep facing up-court (never swing round behind the player),
      // so "up" on the stick keeps meaning "towards the rival goal".
      const sb = Math.sin(this.base), cb = Math.cos(this.base);
      const forward = dx * sb - dz * cb, lateral = dx * cb + dz * sb;
      const want = this.base + clamp(Math.atan2(lateral, Math.max(forward, 7)), -0.95, 0.95);
      const d = want - this.yaw, w = Math.atan2(Math.sin(d), Math.cos(d)), lim = (slow ? 3.8 : 7.8) * dt;
      this.yaw += clamp(w * (1 - Math.exp(-dt * 10)), -lim, lim);
    }
    this.pitch *= Math.exp(-dt * 10);
  },
};

// ---------------------------------------------------------------- Game state
let world = null;
let N = new Match();
// Test hook (?debug): exposes the live match for automated browser checks.
if (new URLSearchParams(location.search).has('debug')) window.__kb = { get N() { return N; }, get stick() { return [stickX, stickY, padId]; }, get yaw() { return rig.yaw; }, get cam() { return rig.tracking; } };
let playing = false, screen = '', inMatch = false, rebind = -1;
let ME = 0;
let session = null, role = 'solo', mirror = null, roster = null; // roster: per-slot {name, body}
let callout = '', calloutUntil = 0, timing = '', timingUntil = 0, hitStop = 0, replay = [], replayAt = 0;
let timeScale = 1, slowUntil = 0, hype = 0;
let inspectTurn = 0, inspectRun = false;
const inspectMatch = new Match(0);
const pendingRemote = [null, null, null, null];
let snapTick = 0;
const myTeam = () => N.ps[ME].team;
const slotName = (i) => (roster?.[i]?.human ? roster[i].name : NAMES[roster?.[i]?.body ?? (T.id + i) % 4]);

function camButton() {
  const b = nav.querySelector('[data-act=cam]');
  if (!b || b.getAttribute('aria-pressed') === String(rig.tracking)) return;
  b.setAttribute('aria-pressed', String(rig.tracking));
  b.innerHTML = '<span class="lens">◉</span> BALL CAM <b>' + (rig.tracking ? 'ON' : 'OFF') + '</b>';
}
function toggleCam() {
  rig.pref = rig.tracking = !rig.tracking;
  camButton();
}
function navBar() {
  const items = playing ? [['cam', 'Ball Cam'], ['pause', 'Pause']] : screen === 'home' ? [[T.sound ? 'sound' : 'mute', 'Sound'], ['settings', 'Settings'], ['full', 'Fullscreen']] : [];
  nav.innerHTML = items.map(([a, l]) => '<button data-act="' + a + '" aria-label="' + l + '" title="' + l + '">' + (a === 'cam' ? '' : icon(a)) + '</button>').join('');
  camButton();
}
let toastTimer = 0;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 3200);
}

// ---------------------------------------------------------------- Screens
function show(name) {
  audio?.mix(T.sound, T.music, false);
  world?.fx.reset();
  screen = name;
  rebind = -1;
  playing = false;
  main.hidden = false;
  main.className = name === 'home' ? 'home' : '';
  main.dataset.screen = name;
  hud.hidden = true;
  navBar();
  const panel = (title, body) => (main.innerHTML = '<section class="panel"><h2>' + title + '</h2>' + body + '</section>');
  const back = btn(inMatch ? 'pause' : 'home', '← Back');
  if (name === 'home') {
    inMatch = false;
    main.innerHTML =
      '<div id="title"><h1>KICKBACK</h1><div id="fest">SKYLINE FESTIVAL</div></div><div class="menu">' +
      btn('play', icon('play') + 'Quick Match', 'choice primary') +
      btn('friends', icon('friends') + 'Play with Friends', 'choice') +
      btn('train', icon('train') + 'Training', 'choice') +
      btn('athlete', icon('athlete') + 'Athletes', 'choice') +
      '</div><footer><span>' + icon('pin') + 'SOLARA HEIGHTS</span>' +
      btn('dusk', T.dusk ? '☀　Golden hour' : '☀　Daylight', 'weather') +
      '<span>' + icon('music') + 'SKYLINE FM</span></footer>';
  }
  if (name === 'train') {
    const desc = ['Pass and finish with your partner', 'Chain wall runs and air dashes', 'Find the gold timing window', 'Cover both posts', 'Jump to meet the cyan ring', 'Switch your partner’s shot', 'Sell the kick and let it fly', 'Each save raises the pace'];
    main.innerHTML = '<section class="academy"><header><h2>Training</h2>' + back + '</header><div>' +
      DRILLS.map((d, i) => btn('d' + i, '<img class="art" alt="" src="' + asset('drill' + i + '.webp') + '"><i>0' + (i + 1) + '</i><span>' + d + '<small>' + desc[i] + (T.records?.[i] ? '　◆ ' + T.records[i] : '') + '</small></span>')).join('') +
      '</div></section>';
  }
  if (name === 'athlete') {
    const k = KITS[T.id];
    main.innerHTML = '<section class="roster"><h2>Select athlete</h2><div>' +
      NAMES.map((n, i) => btn('a' + i, '<img src="' + asset(n.toLowerCase() + '-card.webp') + '"><strong>' + n + '</strong><small style="--kc:' + KITS[i].color + '">' + kitIcon(ROLE_ICON[i]) + KITS[i].role.toUpperCase() + '</small>', T.id === i ? 'selected' : '')).join('') +
      '</div><article class="kit" style="--kc:' + k.color + '">' +
      '<div><i>' + kitIcon(ROLE_ICON[T.id]) + '</i><small>PASSIVE　•　ALWAYS ON</small><b>' + k.passive.name + '</b><p>' + k.passive.text + '</p></div>' +
      '<div class="active" style="--art:url(' + new URL(asset(k.ability.key + '-art.webp'), location.href).href + ')"><i>' + kitIcon(k.ability.key) + '</i><small>ABILITY　•　' + k.ability.cooldown + 's COOLDOWN</small><b>' + k.ability.name + '</b><p>' + k.ability.text + '</p></div>' +
      '</article><aside>' + back + btn('inspect', '3D View') + btn('alt', 'Kit • ' + (T.alt ? 'Lagoon' : 'Tangerine')) + btn('play', 'Quick match »', 'selected') + '</aside></section>';
  }
  if (name === 'settings') {
    panel('Settings',
      btn('level', 'Bots • ' + LEVELS[T.level]) +
      btn('assist', 'Save assist • ' + ASSISTS[T.assist]) +
      btn('quality', 'Graphics • ' + QUALITY[T.quality]) +
      ['sound', 'music', 'clutch', 'replay', 'rumble', 'reduce'].map((k, i) => btn(k + 'Opt', ['Audio', 'Music', 'Clutch slow-mo', 'Goal replays', 'Haptics', 'Reduced motion'][i] + ' • ' + (T[k] ? 'On' : 'Off'))).join('') +
      btn('keys', 'Controls') + btn('sense', 'Look sensitivity • ' + T.sense) + btn('zone', 'Stick dead zone • ' + T.zone) + back);
  }
  if (name === 'keys') {
    panel('Controls',
      '<p><b>Saving:</b> watch the gold ring close in on the ball — kick as it locks on. Kick a touch early and it still lands — it holds until the ball arrives. When a shot is out of reach, the Slide button becomes <b>Dive</b>. A centred stick aims for the open side of the goal; push left or right to pick a corner. Save assist helps you stop on the ball’s line while you steer — it never moves you by itself.</p>' +
      '<p>Tap or click to volley. C catches below 26 m/s and cools the ball by 20%. V passes or calls for a pass. Tap Kick in the final moments of a pass to shoot first time. A cyan ring signals a high ball. Carry for three seconds or run across the goal line. Each volley adds 7% speed; two passes add +16% then +24%. Drag to look around. Right click to fake. Controller: A jump, B dash, X slide, RT volley, LT fake, RB sprint, LB catch, D-pad up pass, Y ability, View ball cam.</p><p><b>Abilities:</b> every athlete has a passive that is always on and an ability on a cooldown — G, or the round button above the action buttons. Abilities unlock 5 seconds into a match and are switched off in training. Select a key to change it.</p>' +
      ['Forward', 'Back', 'Left', 'Right', 'Jump', 'Dash', 'Slide', 'Sprint', 'Tracking', 'Volley', 'Feint', 'Ability'].map((k, i) => btn('k' + i, k + '　' + T.keys[i])).join('') +
      btn('settings', 'Back'));
  }
  if (name === 'pause') {
    panel(role === 'solo' ? 'Paused' : 'Menu',
      btn('resume', 'Resume', 'selected') +
      (role === 'solo' ? btn('retry', N.mode < 0 ? 'Restart match' : 'Repeat shot') : '') +
      btn('settings', 'Settings') + btn('leave', role === 'solo' ? 'Main menu' : 'Leave match'));
  }
  if (name === 'result') {
    const mine = myTeam(), won = N.score[mine] > N.score[mine ^ 1];
    if (won && T.sound) audio?.play('win', 0.64);
    const st = N.stats[ME];
    const stats = [['Best rally', N.best], ['Returns', st.saves], ['Dive saves', st.dives], ['Assists', st.assists], ['Perfect', st.perfects], ['Tackles', st.tackles || 0]];
    main.innerHTML = '<section class="panel result"><div class="report"><small>SOLARA HEIGHTS　 /　 FINAL</small><h2>' + (won ? 'Victory!' : 'Defeat') + '</h2><div class="finalScore"><b>' + N.score[0] + '</b> — <b>' + N.score[1] + '</b></div><div class="stats">' +
      stats.map(([l, v]) => '<span><b>' + v + '</b>' + l + '</span>').join('') + '</div>' +
      (role === 'client' ? '<p>Waiting for the host…</p>' : btn(role === 'host' ? 'toLobby' : 'play', role === 'host' ? 'Back to lobby' : 'Rematch', 'selected')) + btn('leave', 'Main menu') +
      '</div><figure class="' + (won ? 'won' : 'lost') + '"><img src="' + asset(NAMES[roster?.[ME]?.body ?? T.id].toLowerCase() + (won ? '-win' : '-lose') + '.webp') + '"><figcaption>' + slotName(ME) + '</figcaption></figure></section>';
  }
  if (name === 'friends') {
    panel('Play with Friends',
      '<p>Everyone opens Kickback on the same Wi-Fi. One person hosts and shares the 4-letter code; friends join with it. Up to 4 players — empty spots are filled by bots.</p>' +
      '<label class="field">Your name<input id="nick" maxlength="12" autocomplete="off" value="' + escapeHtml(T.name || NAMES[T.id]) + '"></label>' +
      btn('host', icon('wifi') + 'Host a game', 'selected') + btn('join', 'Join with code') + btn('home', '← Back'));
  }
  if (name === 'join') {
    panel('Join game',
      '<label class="field">Room code<input id="code" class="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD"></label>' +
      btn('joinGo', 'Join »', 'selected') + btn('friends', '← Back'));
    setTimeout(() => $('#code')?.focus(), 50);
  }
  if (name === 'connecting') panel('Connecting…', '<p id="netStatus">Reaching the room…</p>' + btn('leave', 'Cancel'));
  if (name === 'lobby') renderLobby();
}
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

function renderLobby(players = session?.lastPlayers || []) {
  if (screen !== 'lobby') return;
  const myId = role === 'host' ? 'host' : session?.peer?.id;
  const col = (team) => {
    const ps = players.filter((p) => p.team === team);
    let h = '';
    for (let i = 0; i < 2; i++) {
      const p = ps[i];
      h += p
        ? '<div class="slot' + (p.id === myId ? ' me' : '') + '"><img src="' + asset(NAMES[p.body].toLowerCase() + '-card.webp') + '"><b>' + escapeHtml(p.name) + '</b><small>' + (p.host ? 'HOST　•　' : '') + '<span style="color:' + KITS[p.body].color + '">' + KITS[p.body].role.toUpperCase() + '</span></small></div>'
        : '<div class="slot bot"><i>BOT</i><small>' + LEVELS[T.level] + '</small></div>';
    }
    return '<div class="team t' + team + '"><h3>' + (team ? 'Lagoon' : 'Tangerine') + '</h3>' + h + '</div>';
  };
  main.innerHTML = '<section class="lobby"><header><small>ROOM CODE</small><div class="roomcode">' + (session?.code || '····') + '</div>' +
    '<p>' + (role === 'host' ? 'Friends tap <b>Play with Friends → Join</b> and enter this code.' : 'Waiting for the host to start…') + '</p></header>' +
    '<div class="teams">' + col(0) + '<em>VS</em>' + col(1) + '</div>' +
    '<div class="picks">' + NAMES.map((n, i) => btn('pick' + i, '<img src="' + asset(n.toLowerCase() + '-card.webp') + '"><span style="color:' + KITS[i].color + '">' + kitIcon(KITS[i].ability.key) + '</span>', (players.find((p) => p.id === myId)?.body ?? T.id) === i ? 'selected' : '')).join('') + '</div>' +
    '<aside>' + btn('switchTeam', 'Switch team') + (role === 'host' ? btn('level', 'Bots • ' + LEVELS[T.level]) + btn('netStart', 'Start match »', 'selected') : '') + btn('leave', 'Leave') + '</aside></section>';
}

// ---------------------------------------------------------------- Match lifecycle
function enterPlay() {
  audio?.mix(T.sound, T.music, true);
  playing = true;
  main.hidden = true;
  hud.hidden = false;
  navBar();
  screen = 'game';
  keys.clear();
  taps.clear();
  stickX = stickY = 0;
}

async function ensureWorld(progress) {
  if (!world) {
    const { createWorld } = await import('./render/world.js');
    world = createWorld($('#game'), { quality: T.quality ? T.quality - 1 : undefined, onProgress: progress });
  } else if (T.quality) world.setQuality(T.quality - 1);
}

// opts: { net: {role, slot, ctrl, bodies, kits, names, level} }
async function startMatch(mode, opts = {}) {
  show('loading');
  const net = opts.net;
  ME = net ? net.slot : 0;
  const bodies = net ? net.bodies : [0, 1, 2, 3].map((i) => (T.id + i) % 4);
  const kits = net ? [true, true, false, false] : [0, 1, 2, 3].map((i) => (i < 2) !== T.alt);
  roster = bodies.map((b, i) => ({ body: b, name: net?.names?.[i] || NAMES[b], human: net ? net.ctrl[i] === 'human' : i === 0 }));
  const cards = [0, 1, 2, 3].map((i) => '<div class="introPlayer t' + (i >> 1) + '"><img src="' + asset(NAMES[bodies[i]].toLowerCase() + '-card.webp') + '"><b>' + escapeHtml(roster[i].name) + '</b><span style="--kc:' + KITS[bodies[i]].color + '">' + KITS[bodies[i]].role + '</span></div>');
  main.innerHTML = '<section class="intro"><strong>SKYLINE FESTIVAL</strong><h2>Solara Heights</h2><article>' +
    (mode < 0 ? cards.slice(0, 2).join('') + '<em>VS</em>' + cards.slice(2).join('') : cards[0]) +
    '</article><small>' + (mode < 0 ? (net ? 'FRIENDS MATCH　 /　 FIRST TO 7' : 'DOUBLES　 /　 FIRST TO 7') : mode === -2 ? 'ATHLETE STUDIO' : DRILLS[mode].toUpperCase()) +
    '</small><i><u style="width:0%"></u></i></section>';
  const bar = main.querySelector('.intro u');
  const started = performance.now();
  try {
    await ensureWorld((p) => bar && (bar.style.width = Math.round(p * 80) + '%'));
    await world.setup({ bodies, kits, dusk: T.dusk });
    if (bar) bar.style.width = '100%';
    // Let the versus card breathe for a moment.
    const wait = 1100 - (performance.now() - started);
    if (wait > 0 && mode < 0) await new Promise((r) => setTimeout(r, wait));
  } catch (e) {
    console.error(e);
    main.innerHTML = '<section class="panel">Unable to load the 3D court. Check your connection and WebGL 2 support, then reload.' + btn('home', 'Back') + '</section>';
    return;
  }
  if (mode === -2) {
    screen = 'inspect';
    inspectTurn = 0;
    inspectRun = false;
    main.className = 'inspect';
    main.innerHTML = '<h2>' + NAMES[T.id] + '</h2><aside>' + btn('athlete', 'Back') + btn('turn', 'Turn') + btn('motion', 'Run / Idle') + '</aside>';
    return;
  }
  const assist = [0, 1, 2, 3].map(() => T.assist);
  if (net) {
    role = net.role;
    N = new Match(mode, net.level, { ctrl: net.ctrl, assist: net.assist || assist, remote: net.ctrl.map((c, i) => c === 'human' && (role === 'client' || i !== ME)), net: true, bodies });
    if (role === 'client') {
      N.remote = [true, true, true, true];
      mirror = new NET.ClientMirror(N, ME, session);
    }
  } else {
    role = 'solo';
    N = new Match(mode, T.level, { assist, bodies });
  }
  replay = [];
  replayAt = 0;
  hitStop = 0;
  calloutUntil = timingUntil = 0;
  rig.reset(N.ps[ME].team ? Math.PI : 0);
  inMatch = true;
  N.event = onEvent;
  if (role === 'host') {
    N.event = (k, i, x) => { onEvent(k, i, x); session.broadcast({ t: 'ev', k, i, x }); };
    // Hold kickoff until every friend has the court loaded.
    waitingFor = new Set(roster.map((r, i) => (net.ctrl[i] === 'human' && i !== ME ? i : -1)).filter((i) => i >= 0));
    holdUntil = performance.now() + 15000;
  }
  if (role === 'client') session.send({ t: 'ready' });
  enterPlay();
}
let waitingFor = new Set(), holdUntil = 0;

// ---------------------------------------------------------------- Game events → juice
const PASSY = ['CALL!', 'CATCH!', 'LINK!', 'ONE-TWO!', 'PASS!', 'STEAL!', 'INTERCEPT!', 'RECOVER!'];
const KNOCKS = ['TACKLE!', 'POKE!', 'FUMBLE!'];
const HITS = ['RETURN!', 'PERFECT!', 'DIVE SAVE!', 'SWITCH!', 'CATCH!'];
function say(text, dur) {
  callout = text;
  calloutUntil = N.time + dur;
  if (!T.reduce) $('#hit').animate([{ scale: '1.5', opacity: 0.3 }, { scale: '.93', opacity: 1, offset: 0.65 }, { scale: '1' }], { duration: 200 });
}
function onEvent(kind, who = -1, extra = {}) {
  if (!world) return;
  const b = N.b, fx = world.fx, mine = who === ME, ally = who >= 0 && N.ps[who].team === myTeam();
  const snd = (n, v, r = 1) => T.sound && audio?.play(n, v, r, clamp((b.x - N.ps[ME].x) / 10, -0.8, 0.8));
  if (kind === 'DIVE') {
    const p = N.ps[who];
    fx.emit('dash', p.x, p.y + 1, p.z, 1.1);
    snd('rush', mine ? 0.5 : 0.25, 1.25);
    snd('shoe', 0.35, 0.9);
    if (mine) rumble(14);
    return;
  }
  if (KNOCKS.includes(kind)) {
    // The ball is knocked free: punchy impact on the challenge, and a big rumble for the victim.
    const victim = N.looseFrom, robbed = victim === ME, tackler = kind !== 'FUMBLE!' ? N.ps[who] : null;
    fx.emit('impact', b.x, b.y, b.z, kind === 'TACKLE!' ? 1.25 : 0.85);
    if (tackler) fx.emit('dash', tackler.x, tackler.y + 0.5, tackler.z, kind === 'TACKLE!' ? 1.2 : 0.7);
    snd('steal', kind === 'FUMBLE!' ? 0.35 : 0.62, kind === 'POKE!' ? 1.15 : 0.92);
    snd('shoe', 0.4, 0.8);
    audio?.hit(260, 0.18, kind === 'TACKLE!' ? 0.3 : 0.18);
    if (mine || robbed) rumble(robbed ? 45 : 28);
    if ((mine || robbed) && !T.reduce && role === 'solo') hitStop = kind === 'TACKLE!' ? 0.07 : 0.045;
    if (mine) hype = Math.max(hype, 0.5);
    say(robbed ? (kind === 'FUMBLE!' ? 'HELD TOO LONG' : 'TACKLED!') : kind === 'FUMBLE!' ? 'FUMBLE!' : kind, 0.55);
    return;
  }
  if (kind === 'JUKE!') {
    const p = N.ps[who];
    fx.emit('dash', p.x, p.y + 1, p.z, 1.2);
    snd('rush', mine ? 0.55 : 0.3, 1.35);
    snd('shoe', 0.3, 1.2);
    if (mine) { rumble(18); audio?.tone(740, 0.16, 0.1); hype = Math.max(hype, 0.5); }
    say(mine ? 'JUKE!' : ally ? slotName(who).toUpperCase() + ' JUKE!' : 'JUKED!', 0.5);
    return;
  }
  if (PASSY.includes(kind)) {
    const isCall = kind === 'CALL!', isPass = kind === 'PASS!', link = kind === 'LINK!' || kind === 'ONE-TWO!';
    if (kind === 'STEAL!' || kind === 'INTERCEPT!') snd('steal', 0.56);
    if (link && !(N.queuedShot && N.last === ME)) {
      fx.emit('charge', b.x, b.y, b.z, N.charge === 2 ? 1.65 : 1.1);
      snd(N.charge === 2 ? 'overdrive' : 'spark', ally ? 0.55 : 0.3);
    }
    if (!N.queuedShot) snd(isCall ? 'call' : isPass ? 'pass' : 'catchball', isCall ? 0.42 : 0.63);
    if (!isCall && !N.queuedShot && mine) rumble(link ? 19 : 11);
    if (!isCall && !N.queuedShot) fx.emit('jump', b.x, b.y, b.z, 0.78);
    if (isCall || ally || N.receiver === ME || kind === 'STEAL!' || kind === 'INTERCEPT!' || kind === 'RECOVER!')
      say(kind === 'CATCH!' && N.baseSpeed > 14 ? 'COOLED −20%' : link ? (b.speed >= 36 ? 'MAX SPEED' : N.charge === 2 ? 'ONE-TWO! +24%' : 'LINK! +16%') : kind, link ? 0.67 : 0.48);
    return;
  }
  if (kind === 'RESET') return;
  if (onAbility(kind, who, extra, mine, ally, snd)) return;
  const goal = kind === 'GOAL!';
  const solo = role === 'solo';
  fx.emit(goal ? 'goal' : 'impact', b.x, b.y, b.z, goal ? 2.2 : mine ? (kind === 'FIRST TIME!' ? 0.75 : 1.05) : 0.54);
  if (mine && !goal) rumble(kind === 'PERFECT!' || kind === 'FIRST TIME!' || kind === 'DIVE SAVE!' ? 32 : 15);
  if ((kind === 'PERFECT!' || kind === 'DIVE SAVE!') && mine) fx.emit('charge', b.x, b.y, b.z, kind === 'DIVE SAVE!' ? 1.8 : 1.44);
  if (kind === 'COMBO!' || kind === 'FIRST TIME!' || kind === 'SCRAMBLE!') {
    if (kind !== 'COMBO!') snd('breakaway', 0.42);
    fx.emit('charge', b.x, b.y, b.z, mine ? 2.1 : 1.35);
    snd('cannon', mine ? 0.62 : 0.32, N.charge === 2 ? 1.08 : 1);
  }
  if (mine && !goal && !T.reduce && solo) hitStop = kind === 'PERFECT!' || kind === 'FIRST TIME!' || kind === 'DIVE SAVE!' ? 0.06 : 0.035;
  if (mine && kind === 'PERFECT!') { audio?.tone(880, 0.23, 0.135); setTimeout(() => audio?.tone(1320, 0.26, 0.1), 65); }
  if (mine && kind === 'DIVE SAVE!') { audio?.tone(660, 0.2, 0.12); setTimeout(() => audio?.tone(990, 0.3, 0.1), 70); }
  snd(goal ? 'goal' : 'volley', goal ? 0.53 : mine ? 0.72 : 0.35, goal ? 1 : 0.96 + 0.014 * N.hits);
  if (mine && (kind === 'PERFECT!' || kind === 'DIVE SAVE!')) snd('perfect', 0.4, kind === 'DIVE SAVE!' ? 0.85 : 1);
  audio?.hit(850, 0.145, mine ? 0.25 : 0.1, clamp((b.x - N.ps[ME].x) / 8, -1, 1));
  audio?.hit(3900, 0.075, 0.07);
  if (goal) {
    const ours = N.goal === myTeam();
    if (ours && N.mode < 0 && who >= 0 && N.ps[who].team === N.goal) scorerCard(who);
    if (N.mode < 0) snd('fanfare', ours ? 0.52 : 0.28, ours ? 1 : 0.86);
    for (let e = 0; e < 15; e++) audio?.hit(1200 + e * 96, 0.18, 0.057, Math.sin(e * 43), e * 0.054);
    if (N.mode < 0) {
      world.goalBurst(N);
      fx.flash(ours ? '#fff4c8' : '#ff6a4d', 0.55);
      audio?.duck(0.6, 2.2);
      if (solo && !T.reduce) slowUntil = performance.now() + 650;
      rumble(ours ? 60 : 25);
      hype = 1;
    }
  }
  if (mine || goal) audio?.sweep(goal ? 90 : 180, goal ? 28 : 55, 0.17, 0.4);
  if (mine && extra.ms !== undefined && !goal && kind !== 'SWITCH!') {
    timing = kind === 'DIVE SAVE!' ? 'FULL STRETCH' : Math.abs(extra.ms) < 15 ? 'ON THE BEAT' : Math.abs(extra.ms) + ' MS ' + (extra.ms > 0 ? 'EARLY' : 'LATE');
    timingUntil = N.time + 0.9;
  }
  if (!mine && !goal && who >= 0 && N.ps[who].team === myTeam()) hype = Math.max(hype, 0.4);
  say(kind, kind === 'PERFECT!' || kind === 'DIVE SAVE!' ? 0.6 : 0.4);
  audio?.tone(goal ? 392 : 170 + N.hits * 22, 0.3, 0.15);
  if (goal) [494, 587, 784].forEach((f, i) => setTimeout(() => audio?.tone(f, 0.45, 0.09), 100 + i * 100));
}

// Super-move banner: the athlete's ability art sweeps across the screen when you cast.
function cutIn(kit) {
  const el = $('#cutin');
  if (T.reduce || !playing) return;
  el.querySelector('img').src = asset(kit.ability.key + '-art.webp');
  el.querySelector('small').textContent = kit.role.toUpperCase() + '　•　ABILITY';
  el.querySelector('b').textContent = kit.ability.name;
  el.style.setProperty('--kc', kit.color);
  el.hidden = false;
  el.getAnimations().forEach((a) => a.cancel());
  const a = el.animate([
    { transform: 'translateX(-110%) skew(-12deg)', opacity: 0.4, easing: 'cubic-bezier(.2,.9,.3,1)' },
    { transform: 'translateX(0) skew(-12deg)', opacity: 1, offset: 0.18 },
    { transform: 'translateX(3%) skew(-12deg)', opacity: 1, offset: 0.78, easing: 'cubic-bezier(.6,0,.9,.5)' },
    { transform: 'translateX(120%) skew(-12deg)', opacity: 0 },
  ], { duration: 1000 });
  a.onfinish = () => (el.hidden = true);
}
// Goal: the scorer's victory art swings in from the right while the crowd goes off.
function scorerCard(who) {
  const el = $('#scorer');
  if (T.reduce || !playing) return;
  const body = roster?.[who]?.body ?? N.ps[who].kit, kit = KITS[body];
  el.querySelector('img').src = asset(NAMES[body].toLowerCase() + '-win.webp');
  el.querySelector('small').textContent = (who === ME ? 'YOU SCORED' : 'SCORER') + '　•　' + kit.role.toUpperCase();
  el.querySelector('b').textContent = slotName(who);
  el.style.setProperty('--kc', kit.color);
  el.hidden = false;
  el.getAnimations().forEach((a) => a.cancel());
  el.animate([
    { transform: 'translateX(130%) rotate(6deg)', opacity: 0, easing: 'cubic-bezier(.2,.9,.3,1.15)' },
    { transform: 'translateX(0) rotate(-3deg)', opacity: 1, offset: 0.14 },
    { transform: 'translateX(-2%) rotate(-3deg)', opacity: 1, offset: 0.85, easing: 'cubic-bezier(.6,0,.9,.5)' },
    { transform: 'translateX(130%) rotate(4deg)', opacity: 0 },
  ], { duration: 2100 }).onfinish = () => (el.hidden = true);
}
// Preload the art so the first cast never shows an empty banner.
KITS.forEach((k, i) => { new Image().src = asset(k.ability.key + '-art.webp'); new Image().src = asset(NAMES[i].toLowerCase() + '-win.webp'); });

// Ability moments. Returns true when the event was an ability event.
function onAbility(kind, who, extra, mine, ally, snd) {
  const fx = world.fx, b = N.b, p = who >= 0 ? N.ps[who] : null, kit = p ? KITS[p.kit] : null;
  if (ABILITY_CALL[kind]) {
    const c = ABILITY_CALL[kind][mine ? 0 : ally ? 1 : 2];
    if (kind === 'BLAZE') {
      fx.emit('flame', p.x, p.y + 1, p.z, 1.6, kit.color);
      snd('breakaway', mine ? 0.5 : 0.3, 1.1);
      audio?.sweep(120, 620, 0.35, mine ? 0.3 : 0.15);
    } else if (kind === 'DOME') {
      fx.emit('sparkle', p.x, 1.5, p.z, 2.2, kit.color);
      audio?.sweep(900, 140, 0.6, mine ? 0.3 : 0.18);
      snd('overdrive', mine ? 0.4 : 0.25, 0.7);
    } else if (kind === 'ARMED') {
      fx.emit('sparkle', p.x, p.y + 1.4, p.z, 1, kit.color);
      if (mine || ally) audio?.tone(990, 0.2, 0.08);
      if (!mine && !ally) return true; // a rival arming is a secret worth keeping — the swirl around them is the tell
    } else if (kind === 'BLINK') {
      fx.emit('sparkle', extra.x ?? p.x, 1.2, extra.z ?? p.z, 1.3, kit.color);
      fx.emit('sparkle', p.x, p.y + 1.2, p.z, 1.5, kit.color);
      audio?.sweep(1600, 300, 0.16, mine ? 0.3 : 0.16);
      snd('rush', mine ? 0.5 : 0.3, 1.6);
    }
    if (mine) { rumble(kind === 'BLINK' ? 22 : 30); hype = Math.max(hype, 0.55); cutIn(kit); }
    say((mine ? '' : (slotName(who).toUpperCase() + '　')) + c, 0.6);
    return true;
  }
  if (kind === 'PHANTOM!') {
    fx.emit('sparkle', b.x, b.y, b.z, 1.8, kit.color);
    snd('cannon', mine ? 0.6 : 0.4, 1.15);
    audio?.sweep(400, 1800, 0.25, 0.18);
    if (mine) rumble(30);
    say(mine ? 'PHANTOM SHOT!' : ally ? 'PHANTOM SHOT!' : 'WHICH ONE IS REAL?', 0.7);
    return true;
  }
  if (kind === 'REVEAL') {
    fx.emit('sparkle', b.x, b.y, b.z, 1.4, '#ffffff');
    audio?.tone(1480, 0.14, 0.09);
    if (b.team !== myTeam()) say('THAT ONE!', 0.4);
    return true;
  }
  if (kind === 'COMET!') {
    fx.emit('flame', b.x, b.y, b.z, 2.2, kit.color);
    snd('overdrive', mine ? 0.6 : 0.35, 0.85);
    audio?.sweep(80, 30, 0.3, 0.35);
    if (mine) { rumble(40); hype = 1; }
    say(mine || ally ? 'COMET!' : 'INCOMING COMET!', 0.6);
    return true;
  }
  if (kind === 'BOUNCED!') {
    const v = N.ps[extra.by ?? -1];
    fx.emit('impact', v ? v.x : p.x, 1, v ? v.z : p.z, 1.3);
    fx.emit('flame', p.x, p.y + 1, p.z, 1, kit.color);
    snd('steal', 0.5, 0.7);
    audio?.hit(140, 0.22, 0.32);
    if (mine || extra.by === ME) rumble(extra.by === ME ? 50 : 30);
    if ((mine || extra.by === ME) && !T.reduce && role === 'solo') hitStop = 0.06;
    say(extra.by === ME ? 'FLATTENED' : mine ? 'BOUNCED OFF!' : 'BOUNCED!', 0.55);
    return true;
  }
  if (kind === 'SNATCH!') {
    fx.emit('sparkle', b.x, b.y, b.z, 1.4, kit.color);
    fx.emit('impact', b.x, b.y, b.z, 0.9);
    snd('steal', 0.65, 1.25);
    if (mine) { rumble(35); hype = Math.max(hype, 0.7); audio?.tone(1175, 0.18, 0.1); }
    if (N.looseFrom === ME || (N.ps[ME].team !== p.team)) rumble(40);
    say(mine ? 'SNATCHED!' : ally ? 'SNATCH!' : 'PICKPOCKETED!', 0.6);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- Menu actions
async function act(a) {
  initAudio();
  audio.tone(490, 0.08);
  if (a === 'skip') { if (playing && N.goal >= 0 && role !== 'client') N.wait = DT; return; }
  if (a === 'cam') return toggleCam();
  if (a === 'inspect') return startMatch(-2);
  if (a === 'motion') { inspectRun = !inspectRun; return; }
  if (a === 'turn') { inspectTurn += Math.PI / 2; return; }
  if (a === 'play') { leaveSession(); return startMatch(-1); }
  if (/^d\d/.test(a)) return startMatch(+a.slice(1));
  if (/^a\d/.test(a)) { T.id = +a.slice(1); a = 'athlete'; }
  if (/^pick\d/.test(a)) {
    T.id = +a.slice(4); save();
    if (role === 'host') session.setBody(T.id); else session?.send({ t: 'body', body: T.id });
    return;
  }
  if (a === 'alt') { T.alt = !T.alt; a = 'athlete'; }
  if (a === 'resume') return enterPlay();
  if (a === 'repeat') { N.reset(true); return; }
  if (a === 'retry') { if (N.mode < 0) return startMatch(-1); N.reset(true); return enterPlay(); }
  if (a === 'leave') { leaveSession(); return show('home'); }
  if (a === 'sound' || a === 'mute') { T.sound = !T.sound; a = 'home'; }
  if (a === 'full') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().then(() => window.screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); return; }
  if (a === 'dusk') { T.dusk = !T.dusk; a = 'home'; }
  if (a === 'level') {
    T.level = (T.level + 1) % 4; N.level = T.level; save();
    if (screen === 'lobby') return renderLobby();
    a = 'settings';
  }
  if (a === 'assist') { T.assist = (T.assist + 1) % 3; N.assist = N.assist.map((v, i) => (i === ME ? T.assist : v)); a = 'settings'; }
  if (a === 'quality') { T.quality = (T.quality + 1) % 4; if (world && T.quality) world.setQuality(T.quality - 1); a = 'settings'; }
  if (a === 'sense') { T.sense = (T.sense % 2) + 0.5; a = 'settings'; }
  if (a === 'zone') { T.zone = T.zone === 0.15 ? 0.25 : T.zone === 0.25 ? 0.05 : 0.15; a = 'settings'; }
  if (a.endsWith('Opt')) { const k = a.slice(0, -3); T[k] = !T[k]; a = 'settings'; }
  if (/^k\d/.test(a)) { rebind = +a.slice(1); $('[data-act=' + a + ']').textContent = 'Press a key'; return; }
  if (a === 'host' || a === 'join') { T.name = ($('#nick')?.value || '').trim().slice(0, 12) || NAMES[T.id]; save(); }
  if (a === 'host') return hostGame();
  if (a === 'joinGo') return joinGame(($('#code')?.value || '').trim().toUpperCase());
  if (a === 'switchTeam') {
    if (role === 'host') { const me = session.players[0]; session.setTeam('host', me.team ^ 1); }
    else { const me = session.lastPlayers?.find((p) => p.id === session.peer.id); session.send({ t: 'team', team: (me?.team ?? 0) ^ 1 }); }
    return;
  }
  if (a === 'netStart') return hostStart();
  if (a === 'toLobby') { session.state = 'lobby'; session.broadcast({ t: 'toLobby' }); inMatch = false; show('lobby'); return renderLobby(session.players); }
  save();
  show(a);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('button')?.dataset.act;
  if (a) act(a);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'code') act('joinGo');
  if (e.target.id === 'code') setTimeout(() => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '')), 0);
});

// ---------------------------------------------------------------- Multiplayer glue
function leaveSession() {
  session?.close();
  session = null;
  mirror = null;
  role = 'solo';
}
function netError(e) {
  const why = e?.type === 'peer-unavailable' ? 'No room with that code. Check the letters and try again.'
    : e?.type === 'network' || e?.type === 'server-error' || e?.type === 'socket-error' ? 'Couldn’t reach the matchmaking server. Check your internet connection.'
    : e?.type === 'timeout' ? 'The host didn’t answer. Make sure you’re on the same Wi-Fi.'
    : e?.type === 'browser-incompatible' ? 'This browser doesn’t support peer-to-peer play.'
    : 'Connection problem (' + (e?.type || 'unknown') + ').';
  leaveSession();
  show('friends');
  toast(why);
}
async function hostGame() {
  leaveSession();
  try { await loadNet(); } catch { toast('Couldn’t load multiplayer. Check your connection.'); return; }
  role = 'host';
  inMatch = false;
  session = new NET.HostSession({ name: T.name, body: T.id });
  session.lastPlayers = session.players;
  show('lobby');
  session.on('open', () => renderLobby(session.players));
  session.on('lobby', (ps) => { session.lastPlayers = ps; renderLobby(ps); });
  session.on('error', netError);
  session.on('left', (p) => {
    toast(p.name + ' left' + (playing ? ' — a bot takes over' : ''));
    if (!inMatch || !roster) return;
    const slot = roster.findIndex((r) => r.id === p.id);
    if (slot >= 0) { N.ctrl[slot] = 'bot'; N.remote[slot] = false; roster[slot].human = false; }
  });
  session.on('msg', (id, msg) => {
    if (!inMatch || !roster) return;
    const slot = roster.findIndex((r) => r.id === id);
    if (slot < 0) return;
    if (msg.t === 'ready') waitingFor.delete(slot);
    else if (msg.t === 'in') NET.hostApplyInput(N, slot, msg, pendingRemote);
    else if (msg.t === 'hit') NET.hostApplyHit(N, slot, msg);
  });
}
function hostStart() {
  const slots = session.assign();
  const used = new Set(slots.filter(Boolean).map((p) => p.body));
  const free = [0, 1, 2, 3].filter((b) => !used.has(b));
  const bodies = slots.map((p, i) => (p ? p.body : free.shift() ?? i));
  const ctrl = slots.map((p) => (p ? 'human' : 'bot'));
  const names = slots.map((p, i) => (p ? p.name : NAMES[bodies[i]]));
  const kits = [true, true, false, false];
  session.state = 'match';
  const base = { ctrl, bodies, kits, names, level: T.level, dusk: T.dusk };
  slots.forEach((p, i) => { if (p && !p.host) session.send(p.id, { t: 'start', ...base, slot: i }); });
  const mySlot = slots.findIndex((p) => p?.host);
  startMatch(-1, { net: { ...base, role: 'host', slot: mySlot } }).then(() => {
    roster.forEach((r, i) => (r.id = slots[i]?.id));
  });
}
async function joinGame(code) {
  if (!/^[A-Z]{4}$/.test(code)) { toast('Enter the 4-letter room code'); return; }
  leaveSession();
  try { await loadNet(); } catch { toast('Couldn’t load multiplayer. Check your connection.'); return; }
  role = 'client';
  show('connecting');
  session = new NET.ClientSession(code, { name: T.name, body: T.id });
  session.on('error', netError);
  session.on('open', () => { $('#netStatus') && ($('#netStatus').textContent = 'Connected! Joining lobby…'); });
  session.on('full', (m) => { leaveSession(); show('friends'); toast(m.why); });
  session.on('lobby', (m) => {
    session.lastPlayers = m.players;
    session.code = m.code;
    if (!inMatch && screen !== 'lobby' && screen !== 'loading') show('lobby');
    renderLobby(m.players);
  });
  session.on('toLobby', () => { inMatch = false; show('lobby'); });
  session.on('start', (m) => startMatch(-1, { net: { ...m, role: 'client' } }));
  session.on('snap', (s) => mirror?.receive(s));
  session.on('ev', (m) => {
    if (!inMatch) return;
    if (m.i === ME && (HITS.includes(m.k) || m.k === 'DIVE' || SELF_ABILITY.includes(m.k))) return; // already predicted locally
    onEvent(m.k, m.i, m.x);
  });
  session.on('bye', () => { if (session) { leaveSession(); show('home'); toast('The host ended the session'); } });
  session.on('closed', () => { if (session) { leaveSession(); show('home'); toast('Lost connection to the host'); } });
}

// ---------------------------------------------------------------- Input
const keys = new Set(), taps = new Set();
let stickX = 0, stickY = 0;
addEventListener('keydown', (e) => {
  if (e.repeat || e.target.tagName === 'INPUT') return;
  if (rebind >= 0) {
    const i = T.keys.indexOf(e.code);
    if (i >= 0) T.keys[i] = T.keys[rebind];
    T.keys[rebind] = e.code;
    save();
    show('keys');
    return;
  }
  if (e.code === 'Escape') {
    if (playing) show('pause');
    else if (screen === 'pause') enterPlay();
    else if (screen !== 'loading') show(inMatch ? 'pause' : 'home');
    return;
  }
  if (!playing) {
    if (e.code === 'Enter' && screen === 'home' && document.activeElement === document.body) act('play');
    return;
  }
  e.preventDefault();
  keys.add(e.code);
  const i = T.keys.indexOf(e.code);
  if (e.code === 'KeyC') taps.add('catch');
  if (e.code === 'KeyV') taps.add('pass');
  if (i === 8) toggleCam();
  if (e.code === 'KeyT' && N.mode >= 0) N.reset(true);
  else if (i >= 4) { const k = ['jump', 'dash', 'slide', '', '', 'kick', 'fake'][i - 4]; if (k) taps.add(k); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
const canvas = $('#game');
let look = null, padId = null, padOrigin = null;
function clearInput() {
  keys.clear(); taps.clear(); stickX = stickY = 0; look = null; padId = null;
  $('#pad i').style.transform = '';
}
document.addEventListener('visibilitychange', () => {
  clearInput();
  lastFrame = performance.now();
  acc = 0;
  document.hidden ? ctx?.suspend() : ctx?.resume();
});
addEventListener('blur', () => keys.clear());
oncontextmenu = (e) => e.preventDefault();

const pad = $('#pad');
canvas.addEventListener('pointerdown', (e) => {
  if (!playing) return;
  initAudio();
  if (e.pointerType === 'touch' && padId === null && e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.35) {
    // Floating joystick: centre it where the thumb lands.
    e.preventDefault();
    padId = e.pointerId;
    padOrigin = { x: e.clientX, y: e.clientY };
    pad.style.left = e.clientX - 57 + 'px';
    pad.style.top = e.clientY - 57 + 'px';
    pad.style.bottom = 'auto';
    pad.classList.add('live');
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  if (look) return;
  if (e.button === 2) { taps.add('fake'); return; }
  if (e.button !== 0) return;
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  // Kick on finger-down, every time: the moment you touch is the moment you strike.
  const instant = true;
  taps.add('kick');
  look = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, kicked: instant };
});
canvas.addEventListener('pointermove', (e) => {
  if (!playing) return;
  if (e.pointerId === padId) {
    const dx = e.clientX - padOrigin.x, dy = e.clientY - padOrigin.y, r = Math.hypot(dx, dy), max = 46;
    // Small dead zone, then full speed (and sprint) well before the edge of the pad.
    const mag = clamp((r / max - 0.08) / 0.7, 0, 1);
    stickX = r ? (dx / r) * mag : 0;
    stickY = r ? (dy / r) * mag : 0;
    const k = r > max ? max / r : 1;
    $('#pad i').style.transform = 'translate(' + (dx * k * 32) / max + 'px,' + (dy * k * 32) / max + 'px)';
    return;
  }
  if (look?.id !== e.pointerId) return;
  const dx = e.clientX - look.x, dy = e.clientY - look.y;
  if (!look.moved && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 16 : 6)) return;
  look.moved = true;
  look.x = e.clientX;
  look.y = e.clientY;
  const s = (T.sense * 3.4) / Math.max(320, Math.min(innerWidth, innerHeight * 1.32));
  rig.rotate(dx * s, dy * s * 0.55);
  camButton();
});
const endPointer = (e) => {
  if (e.pointerId === padId) {
    padId = null; stickX = stickY = 0;
    $('#pad i').style.transform = '';
    pad.style.left = pad.style.top = pad.style.bottom = '';
    pad.classList.remove('live');
    return;
  }
  if (look?.id === e.pointerId) {
    if (e.type === 'pointerup' && playing && !look.moved && !look.kicked) taps.add('kick');
    look = null;
  }
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);

const CONTROL_ICONS = {
  catch: 'M12 2a5 5 0 1 0 .01 0M2 7h3v6l5 4v5H6v-3l-4-4ZM22 7h-3v6l-5 4v5h4v-3l4-4Z',
  pass: 'M1 9h13V4l9 8-9 8v-5H6v-2H1z',
  kick: 'M12 1L21 6V17L12 23 3 17V6ZM12 4L6 8 7 15 12 19 17 15 18 8ZM12 7L16 10 14 15H10L8 10Z',
  jump: 'M1 12L12 1 23 12H16V18H8V12ZM8 20H16V23H8Z',
  dash: 'M1 4H7L14 12 7 20H1L8 12ZM11 4H17L24 12 17 20H11L18 12Z',
  fake: 'M2 21V17Q12 17 12 7H8L15 1 22 7H18Q18 21 2 21ZM2 2L9 8 6 11 0 5ZM15 17L21 21 24 18 18 14Z',
  slide: 'M1 19H23V22H1ZM3 16L16 3 20 7 11 16ZM3 4H7V8H3Z',
};
for (const k of ['kick', 'jump', 'dash', 'fake', 'slide', 'catch', 'pass']) {
  const b = document.createElement('button');
  b.dataset.control = k;
  b.innerHTML = '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="' + CONTROL_ICONS[k] + '"/></svg>' + k;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    taps.add(k);
    if (k === 'kick') navigator.vibrate?.(T.rumble ? 6 : 0);
    if (!T.reduce) b.animate([{ scale: 0.83 }, { scale: 1.08 }, { scale: 1 }], { duration: 180 });
  });
  $('#actions').append(b);
}

// Ability button: kit icon with a cooldown sweep. Fires on finger-down like Kick.
const abilityB = $('#ability');
abilityB.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  initAudio();
  taps.add('ability');
  if (!T.reduce) abilityB.animate([{ scale: 0.82 }, { scale: 1.1 }, { scale: 1 }], { duration: 200 });
});
let abilityKit = -1;
function drawAbility(replaying) {
  const p = N.ps[ME], k = KITS[p.kit];
  abilityB.hidden = !N.abilities || replaying || N.goal >= 0;
  if (abilityB.hidden) return;
  if (abilityKit !== p.kit) {
    abilityKit = p.kit;
    abilityB.style.setProperty('--kc', k.color);
    abilityB.querySelector('path').setAttribute('d', KIT_ICONS[k.ability.key]);
    abilityB.querySelector('b').textContent = k.ability.name;
  }
  abilityB.querySelector('kbd').textContent = (T.keys[11] || 'KeyG').replace(/^Key|^Digit/, '');
  const active = (p.kit === 2 ? p.armed : p.abil) > 0 && p.kit !== 3;
  const ready = abilityReady(N, ME);
  abilityB.classList.toggle('ready', ready);
  abilityB.classList.toggle('active', active);
  abilityB.style.setProperty('--cd', (active ? 1 : 1 - p.cool / k.ability.cooldown) * 360 + 'deg');
  const label = active ? (p.kit === 2 ? p.armed : p.abil).toFixed(1) : p.cool > 0 ? String(Math.ceil(p.cool)) : '';
  const span = abilityB.querySelector('span');
  if (span.textContent !== label) span.textContent = label;
}

let padPrev = [];
function pollPad(dt) {
  const p = navigator.getGamepads?.()[0];
  if (!p) return;
  const ax = (i) => (Math.abs(p.axes[i]) > T.zone ? p.axes[i] : 0);
  if (padId === null) { stickX = ax(0); stickY = ax(1); }
  if (playing && (ax(2) || ax(3))) { rig.rotate(ax(2) * dt * 3.7 * T.sense, ax(3) * dt * 1.9 * T.sense); camButton(); }
  const now = p.buttons.map((b) => b.pressed);
  now.forEach((down, i) => {
    if (!down || padPrev[i]) return;
    if (playing) {
      if (i === 9) show('pause');
      else if (i === 8) toggleCam();
      else if (i === 3) taps.add('ability');
      else if (i === 4) taps.add('catch');
      else if (i === 12) taps.add('pass');
      else { const k = ['jump', 'dash', 'slide', '', '', '', 'fake', 'kick'][i]; if (k) taps.add(k); }
    } else {
      const list = [...main.querySelectorAll('button')], at = list.indexOf(document.activeElement);
      if (i === 0) (list[at] || list[0])?.click();
      if (i === 12 || i === 13) list[(at + list.length + (i === 12 ? -1 : 1)) % list.length]?.focus();
    }
  });
  padPrev = now;
}
function readInput() {
  const k = (i) => Number(keys.has(T.keys[i]));
  const inp = { ...emptyInput(), x: k(3) - k(2) || stickX, z: k(1) - k(0) || stickY, sprint: !!k(7) || !!padPrev[5] || Math.hypot(stickX, stickY) > 0.97 };
  for (const t of ['kick', 'fake', 'dash', 'slide', 'jump', 'catch', 'pass', 'ability']) inp[t] = taps.has(t);
  if (k(11)) inp.ability = true;
  taps.clear();
  if (Math.hypot(inp.x, inp.z) < 0.2) { steerYaw = rig.yaw; steerDir = null; }
  else {
    const dir = Math.atan2(inp.x, inp.z), d = steerDir === null ? 9 : Math.abs(Math.atan2(Math.sin(dir - steerDir), Math.cos(dir - steerDir)));
    if (d > 0.8) { steerYaw = rig.yaw; steerDir = dir; } // a fresh push or a real change of direction
  }
  return Object.assign(inp, rot(inp.x, inp.z, steerYaw));
}

// ---------------------------------------------------------------- HUD
function set(sel, html) {
  const el = $(sel);
  if (el.dataset.content !== html) { el.innerHTML = html; el.dataset.content = html; }
}
function drawHud(replaying, view) {
  const t = view, p = t.ps[ME], drill = t.mode >= 0, mine = p.team;
  if (t.mode > 1 && t.bestStreak > (T.records?.[t.mode] || 0)) { (T.records ??= {})[t.mode] = t.bestStreak; save(); }
  const [ballScr, mateScr] = world.draw(view, { me: ME, yaw: rig.yaw, pitch: rig.pitch, tracking: rig.tracking, reduce: T.reduce, replay: replaying, alt: role === 'solo' && T.alt, dt: frameDt, hype });
  hud.classList.toggle('replaying', replaying);
  const firstTime = N.receiver === ME && (1 - N.b.t) * N.passTime <= 0.26;
  const tackle = replaying ? null : tackleCue(N, ME);
  const strike = !replaying && looseDist(N, ME) < 2.2;
  const ready = !replaying && (N.kickCue(ME) || firstTime || tackle === 'poke' || strike);
  const hit = replaying ? undefined : intercept(N, ME);
  hud.classList.toggle('ready', ready);
  drawAbility(replaying);
  hud.classList.toggle('high', !!hit?.jump);
  hud.classList.toggle('decider', N.mode < 0 && Math.max(...N.score) >= 6);
  hud.style.setProperty('--heat', clamp((N.b.speed - 11) / 25, 0, 1) * 100 + '%');
  hud.classList.toggle('rallyCall', !replaying && (drill || N.goal < 0) && (N.time < calloutUntil || !!N.feedback));
  hud.classList.toggle('scored', !drill && N.goal >= 0 && !replaying);
  hud.classList.toggle('reduced', T.reduce);
  hud.classList.toggle('slowmo', timeScale < 0.9);
  const info = N.mode > 1
    ? '<em>' + N.streak + ' IN A ROW　 •　 BEST ' + (T.records?.[N.mode] || 0) + '　 /　 ' + N.b.speed.toFixed(1) + ' M/S</em>'
    : N.charge ? '<em class="link' + N.charge + '">' + (N.b.team !== mine ? 'RIVAL ' : '') + (N.charge === 1 ? '◆◇ LINK' : '◆◆ OVERDRIVE') + '　' + N.b.speed.toFixed(1) + ' M/S</em>'
      : N.hits || N.mode === 0 ? '<em>' + (N.hits ? N.hits + (N.hits === 1 ? ' HIT' : ' HITS') + '　 •　' : '') + N.b.speed.toFixed(1) + ' M/S</em>' : '';
  const homeCol = role === 'solo' && T.alt ? '#00bfd1' : '#ff4922', awayCol = role === 'solo' && T.alt ? '#ff4922' : '#00bfd1';
  const label = drill ? DRILLS[N.mode].toUpperCase() : N.score[0] === 9 && N.score[1] === 9 ? 'SUDDEN DEATH' : N.score[0] === N.score[1] && N.score[0] >= 6 ? 'DEUCE' : Math.max(...N.score) >= 6 && N.score[0] !== N.score[1] ? 'MATCH POINT' : role !== 'solo' ? 'FRIENDS　/　FIRST TO 7' : '2V2　/　FIRST TO 7';
  set('#score', '<div><b style="background:' + homeCol + '">' + (N.mode === 6 ? N.score[0] : N.mode > 0 ? N.stats[0].saves + N.stats[0].switches : N.score[0]) + '</b><small>' + label + '</small><b style="background:' + awayCol + '">' + N.score[1] + '</b></div>' + info);
  hud.style.setProperty('--team', (N.goal === 0) === (role === 'solo' && T.alt) ? '#00bfd1' : '#ff4922');
  hud.classList.toggle('countdown', !drill && N.wait > 0 && N.goal < 0);
  const how = N.finish === 'RUN-IN' ? 'RUN-IN' : N.finish === 'SCRAMBLE' ? 'SCRAMBLE' : N.assistFrom >= 0 ? 'ASSIST ' + slotName(N.assistFrom).toUpperCase() : N.b.speed.toFixed(1) + ' M/S';
  set('#goalDetails', !drill && N.goal >= 0 && !replaying ? (N.goal === mine ? 'YOUR TEAM' : 'RIVALS') + '　 /　 ' + (N.hits ? slotName(N.last).toUpperCase() : 'ACE') + '　 •　 ' + how : '');
  set('#hit', role === 'host' && waitingFor.size && performance.now() < holdUntil ? 'WAITING FOR PLAYERS' : replaying ? 'REPLAY' : N.feedback || (N.goal >= 0 ? callout : N.wait > 0 && !drill ? String(Math.ceil(N.wait)) : N.time < calloutUntil ? callout : ''));
  set('#timing', !replaying && N.time < timingUntil ? timing : '');
  set('#moves', 'DASH ' + (p.dash ? '◆' : '◇') + '　JUMP ' + ('●'.repeat(p.jumps) || '○') + '<i style="width:' + Math.min(100, Math.hypot(p.vx, p.vz) * 7) + '%"></i>');
  set('#net', role !== 'solo' ? icon('wifi') + (role === 'host' ? 'HOST' : Math.round((session?.rtt || 0) * 1000) + ' MS') : '');
  if (drill || replaying || N.goal >= 0 || N.wait > 0)
    set('#tip', coarse ? (drill ? btn('repeat', '↻ Repeat') : replaying ? (role === 'client' ? '' : btn('skip', 'Skip replay »')) : rig.tracking ? (N.time < 5 ? 'DRAG TO LOOK　 •　 TAP TO KICK' : 'KICK AS THE GOLD RING CLOSES') : 'FREE LOOK　 •　 TAP BALL CAM TO TRACK')
      : replaying ? 'SPACE　 SKIP' : drill ? 'T　 REPEAT SHOT　 /　 ESC　 MENU' : 'DRAG　 LOOK　　 Q　 BALL CAM　　 SPACE　 JUMP　　 SHIFT　 DASH　　 CLICK　 VOLLEY');
  const carrying = N.carrier === ME, holding = carrying && !N.dribble, hot = N.b.speed >= CATCH_LIMIT && N.carrier < 0 && N.receiver < 0;
  const team = N.mode <= 0, someone = N.carrier >= 0 && !N.dribble, mate = ME ^ 1;
  const status = N.receiver >= 0
    ? N.receiver === ME ? (N.queuedShot && N.queuedBy === ME ? 'SHOT QUEUED' : firstTime ? 'KICK NOW' : 'RECEIVE') : 'PASS IN FLIGHT'
    : N.loose ? 'LOOSE BALL' : N.dribble ? 'FREE PLAY' : someone ? (holding ? 'CARRY' : N.carrier === mate ? slotName(mate).toUpperCase() : 'RIVAL') + '　' + N.hold.toFixed(1) + 's'
      : hot ? 'VOLLEY ONLY' : N.request[mine] > 0 ? 'PASS CALLED' : p.reach > 0 ? 'CATCH READY' : '';
  const live = team && !replaying && N.goal < 0 && N.wait <= 0;
  hud.classList.toggle('team', team);
  hud.classList.toggle('carrying', holding);
  hud.classList.toggle('hot', hot);
  const carry = $('#carry');
  carry.hidden = !live || !status;
  carry.classList.toggle('low', hot || N.loose || (someone && N.hold < 1));
  carry.style.setProperty('--clock', someone ? Math.max(0, N.hold / CARRY_TIME) * 100 + '%' : '100%');
  set('#carry', status);
  const passB = $('[data-control=pass]'), catchB = $('[data-control=catch]'), kickB = $('[data-control=kick]');
  const dashB = $('[data-control=dash]'), slideB = $('[data-control=slide]');
  const label2 = (el, s) => { if (el.lastChild.textContent !== s) el.lastChild.textContent = s; };
  label2(passB, carrying ? 'Pass' : 'Call');
  label2(kickB, firstTime ? 'Volley' : holding ? 'Shoot' : tackle === 'poke' ? 'Poke' : strike ? 'Strike' : 'Kick');
  label2(dashB, holding && N.mode < 0 ? 'Juke' : 'Dash');
  const dive = !replaying && !!diveCue(N, ME);
  label2(slideB, tackle ? 'Tackle' : dive ? 'Dive' : 'Slide');
  slideB.classList.toggle('cue', tackle === 'slide' || dive);
  dashB.disabled = holding && !p.dash;
  passB.disabled = (N.passes >= 2 && N.b.team === mine) || N.receiver === ME;
  catchB.disabled = holding || hot || N.loose || N.receiver >= 0 || (N.carrier >= 0 && N.carrier !== ME);
  if (live) {
    const tip = N.mode === 0 && N.carrier < 0 && N.receiver < 0 ? 'SHOT IN FLIGHT'
      : firstTime ? 'KICK FOR A FIRST-TIME SHOT'
        : hit?.jump ? 'JUMP TO THE CYAN RING'
          : dive && Math.abs(hit.x - p.x) > N.reachOf(ME) ? 'OUT OF REACH — HIT DIVE!'
            : hit && Math.abs(hit.x - p.x) > 1.55 ? ((hit.x > p.x) === (mine === 0) ? 'MOVE RIGHT　 »' : '«　 MOVE LEFT')
              : N.loose ? (strike ? 'RUN OVER IT　 •　 KICK TO STRIKE FIRST TIME' : 'LOOSE BALL　 —　 GET TO IT!')
                : N.dribble ? 'PASS FOR SPEED　 •　 KICK TO SHOOT'
                  : holding ? (N.passes === 2 ? 'OVERDRIVE　 •　 SHOOT OR RUN IN' : N.hold < 1 ? 'GET RID OF IT!' : 'SHOOT　 /　 PASS　 /　 DASH TO JUKE')
                    : N.carrier === mate ? (N.passes === 2 ? 'TEAMMATE FINISHING' : 'CALL FOR THE BALL')
                      : hot ? 'KICK TO RETURN' : tackle === 'poke' ? 'KICK TO POKE IT LOOSE!' : tackle === 'slide' ? 'SLIDE TO TACKLE!'
                        : N.carrier >= 0 && N.ps[N.carrier].team !== mine ? 'CLOSE DOWN THE CARRIER' : 'KICK OR CATCH ON GOLD';
    set('#tip', coarse ? tip + (N.mode === 0 ? btn('repeat', '↻') : '') : tip + '　　 C　 CATCH　　 V　 ' + (carrying ? 'PASS' : 'CALL') + '　　 ' + (N.mode === 0 ? 'T　 RESET' : 'Q　 BALL CAM') + (N.abilities ? '　　 ' + (T.keys[11] || 'KeyG').replace(/^Key|^Digit/, '') + '　 ' + KITS[p.kit].ability.name.toUpperCase() : ''));
  }
  const mateEl = $('#mate');
  const off = mateScr.z > 1 || Math.abs(mateScr.x) > 0.88 || Math.abs(mateScr.y) > 0.82;
  const left = mateScr.z > 1 ? mateScr.x > 0 : mateScr.x < 0;
  mateEl.hidden = N.goal >= 0 || N.mode > 0 || replaying || (off && !carrying);
  mateEl.classList.toggle('edge', off);
  mateEl.style.left = (off ? (left ? 8 : 92) : 50 + mateScr.x * 50) + '%';
  mateEl.style.top = (off ? 40 : clamp(50 - mateScr.y * 50, 12, 87)) + '%';
  const mn = slotName(mate).toUpperCase();
  mateEl.textContent = (off && left ? '◀ ' : '') + mn + (off ? (left ? '' : ' ▶') : ' ▼');
  const arrow = $('#arrow');
  arrow.hidden = N.goal >= 0 || N.mode === 1 || (ballScr.z < 1 && Math.max(Math.abs(ballScr.x), Math.abs(ballScr.y)) < 1);
  arrow.style.left = clamp(50 + ballScr.x * 50, 4, 96) + '%';
  arrow.style.top = clamp(ballScr.z > 1 ? 90 : 50 - ballScr.y * 50, 10, 90) + '%';
}

// ---------------------------------------------------------------- Main loop
let lastFrame = performance.now(), acc = 0, frameDt = 0.016;
function cloneMatch(m) {
  const c = Object.assign(Object.create(Match.prototype), m);
  c.ps = m.ps.map((p) => ({ ...p }));
  c.b = { ...m.b };
  c.goal = -1;
  c.wait = 0;
  return c;
}
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.max(0, (now - lastFrame) / 1000);
  const dt = Math.min(0.1, real);
  lastFrame = now;
  frameDt = dt;
  if (document.hidden) return;
  pollPad(dt);
  // A look-around drag hands the camera back to Ball Cam once the finger has been still for a moment.
  if (playing && rig.pref && !rig.tracking && now - rig.lastLook > 1100) { rig.tracking = true; camButton(); }
  if (screen === 'inspect' && world) {
    inspectMatch.time += dt;
    inspectMatch.ps[0].run = +inspectRun;
    inspectMatch.ps[0].stride = inspectMatch.time * 13;
    world.inspect(inspectMatch, inspectTurn);
    return;
  }
  // Keep simulating online matches even while a menu is open.
  const live = playing || (inMatch && role !== 'solo' && world);
  if (!live || !world) return;
  const p = N.ps[ME];
  if (N.goal < 0 && playing) {
    const own = N.mode === 1 || N.carrier === ME || N.receiver === ME;
    rig.follow(own ? 0 : N.b.x - p.x, own ? -20 * p.side : N.b.z - p.z, Math.min(real, 0.6), T.reduce);
  }
  // Time scale: goal slow-mo and the clutch-save bullet time (single player only).
  let target = 1;
  if (role === 'solo' && !T.reduce) {
    if (performance.now() < slowUntil) target = 0.32;
    else if (T.clutch && N.mode < 0 && N.goal < 0) {
      const h = intercept(N, ME);
      if (h && N.b.speed >= 23 && h.seconds < 0.3 && h.seconds > 0.02 && Math.abs(h.x - p.x) < N.reachOf(ME) + 3) target = 0.62;
    }
  }
  timeScale += (target - timeScale) * (target < timeScale ? 0.5 : 0.12);
  hype *= Math.exp(-dt * 0.8);
  acc += dt * timeScale;
  while (acc >= DT) {
    acc -= DT;
    if (N.goal >= 0 && taps.has('jump') && role !== 'client') N.wait = DT;
    if (hitStop > 0) { hitStop -= DT; continue; }
    const q = N.ps[ME];
    const before = { wait: N.wait > 0, goal: N.goal, waitCeil: Math.ceil(N.wait), incoming: N.carrier < 0 && N.receiver < 0 && N.b.team !== q.team, dz: (q.z - N.b.z) * q.side, stride: Math.floor(q.stride / Math.PI), lift: q.lift, land: q.land, burst: q.burst, slide: q.slide, pose: q.pose, shot: N.shot };
    const inp = playing ? readInput() : { ...emptyInput() };
    if (role === 'client') mirror.step(inp);
    else {
      const inputs = [null, null, null, null];
      inputs[ME] = inp;
      if (role === 'host') for (let i = 0; i < 4; i++) if (i !== ME && N.remote[i]) { inputs[i] = pendingRemote[i] || emptyInput(); }
      const holding = role === 'host' && waitingFor.size > 0 && performance.now() < holdUntil;
      if (!holding) N.step(inputs);
      if (role === 'host') {
        for (let i = 0; i < 4; i++) if (pendingRemote[i]) Object.assign(pendingRemote[i], { pass: false, kick: false, catch: false, ability: false });
        if (++snapTick % 4 === 0) session.broadcast(NET.snapshot(N));
      }
    }
    const s = N.ps[ME];
    const dz = (s.z - N.b.z) * s.side;
    if (T.sound && before.incoming && !before.wait && before.dz > 5 && dz <= 5 && N.b.speed > 18 && N.mode !== 1) audio?.play('cross', 0.27, 0.9 + N.b.speed / 95);
    if (before.wait) {
      if (before.goal >= 0 && N.goal < 0) { replay = []; replayAt = 0; rig.reset(); }
      if (T.sound && N.mode < 0 && N.goal < 0 && before.waitCeil !== Math.ceil(N.wait) && N.wait > 0) audio?.play('ready', 0.45, 1.5 - 0.2 * before.waitCeil);
      if (N.mode < 0 && N.goal < 0 && N.wait <= 0 && T.sound) audio?.play('kickoff', 0.29);
      continue;
    }
    const at = (type, y, power) => world.fx.emit(type, s.x, s.y + y, s.z, power);
    if (before.shot !== N.shot) continue;
    if (s.lift > before.lift + 0.1) { at('jump', 0.15, 0.9); audio?.sweep(280, 760, 0.16, 0.07); }
    if (s.land > before.land + 0.1) { T.sound && audio?.play('landing', 0.34); at('land', 0.09, 0.84); audio?.sweep(120, 36, 0.16, 0.17); }
    if (s.burst > before.burst + 0.1) {
      audio?.hit(3200, 0.29, 0.12, clamp(s.vx / 28, -1, 1));
      T.sound && audio?.play('rush', 0.48, 1.18);
      at('dash', 1, 1.3);
      audio?.sweep(910, 96, 0.21, 0.065);
    }
    if (s.slide > before.slide + 0.1) { T.sound && audio?.play('shoe', 0.46); at('dust', 0.2, 0.81); audio?.sweep(240, 56, 0.24, 0.085); }
    if (s.pose > before.pose + 0.1) { at(s.feint ? 'fake' : 'kick', 1.23, s.feint ? 0.76 : 1.1); audio?.sweep(520, 110, 0.12, 0.036); }
    if (before.stride !== Math.floor(s.stride / Math.PI) && s.run > 0.6 && (s.y === 0 || s.walling)) { audio?.hit(1450, 0.087, 0.045); at('dust', 0.08, 0.31); audio?.sweep(126, 61, 0.06, 0.045); }
    if (N.mode < 0 && (N.goal >= 0 || N.time - replayAt > 0.025)) {
      replay.push(cloneMatch(N));
      if (replay.length > 70) replay.shift();
      replayAt = N.time;
    } else if (N.time < replayAt) replayAt = 0;
  }
  audio?.update(N, T.sound && playing, ME, hype);
  const replaying = N.mode < 0 && T.replay && N.goal >= 0 && N.wait < 1.6 && replay.length > 2 && role !== 'client';
  let view = N;
  if (replaying) {
    const k = clamp(1 - N.wait / 1.6, 0, 1);
    view = replay[Math.round((replay.length - 1) * (k + k * (1 - k) * 0.52))];
  }
  if (playing || role !== 'solo') drawHud(replaying, view);
  if (N.over && screen !== 'result') { inMatch = role !== 'solo'; show('result'); if (role === 'host') session.broadcast(NET.snapshot(N)); }
}

show('home');
requestAnimationFrame(frame);
// Warm the 3D engine chunk while the player looks at the menu.
setTimeout(() => import('./render/world.js'), 1500);
