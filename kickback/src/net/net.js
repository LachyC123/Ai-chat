import { Peer } from 'peerjs';
import { DT, clamp, emptyInput, movePlayer, tryDive, kickBuffer, assistInput, looseBall, useAbility, tickAbility } from '../sim/match.js';

const PREFIX = 'kickback-v2-room-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const makeCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
const wall = () => performance.now() / 1000;

// Optional self-hosted signalling: ?peer=host:port (used for offline LAN play and tests).
function peerOptions() {
  const q = new URLSearchParams(location.search).get('peer');
  const base = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };
  if (!q) return base;
  const [host, port] = q.split(':');
  return { ...base, host, port: +port || 9000, path: '/', secure: location.protocol === 'https:' && host !== 'localhost', config: { iceServers: [] } };
}

class Emitter {
  handlers = {};
  on(type, fn) { (this.handlers[type] ??= []).push(fn); return this; }
  emit(type, ...a) { for (const f of this.handlers[type] || []) f(...a); }
}

// ---------------------------------------------------------------- Host
export class HostSession extends Emitter {
  constructor(me) {
    super();
    this.code = makeCode();
    this.players = [{ id: 'host', name: me.name, body: me.body, team: 0, host: true }];
    this.conns = new Map();
    this.state = 'lobby';
    this.open();
  }
  open() {
    this.peer = new Peer(PREFIX + this.code, peerOptions());
    this.peer.on('open', () => this.emit('open', this.code));
    this.peer.on('error', (e) => {
      if (e.type === 'unavailable-id') { this.code = makeCode(); this.peer.destroy(); this.open(); return; }
      this.emit('error', e);
    });
    this.peer.on('connection', (conn) => {
      conn.on('open', () => {
        if (this.state !== 'lobby' || this.players.length >= 4) { conn.send({ t: 'full', why: this.state !== 'lobby' ? 'Match already started' : 'Room is full' }); setTimeout(() => conn.close(), 300); return; }
        this.conns.set(conn.peer, conn);
      });
      conn.on('data', (msg) => this.handle(conn, msg));
      conn.on('close', () => this.drop(conn.peer));
      conn.on('error', () => this.drop(conn.peer));
    });
  }
  handle(conn, msg) {
    if (msg.t === 'ping') { conn.send({ t: 'pong', c: msg.c, h: wall() }); return; }
    if (msg.t === 'hello') {
      if (this.players.some((p) => p.id === conn.peer)) return;
      const counts = [0, 1].map((t) => this.players.filter((p) => p.team === t).length);
      this.players.push({ id: conn.peer, name: String(msg.name || 'Player').slice(0, 12), body: msg.body | 0, team: counts[1] < counts[0] ? 1 : 0 });
      this.lobbyChanged();
      return;
    }
    if (msg.t === 'team') {
      const p = this.players.find((x) => x.id === conn.peer);
      if (p && this.players.filter((x) => x.team === msg.team).length < 2) { p.team = msg.team; this.lobbyChanged(); }
      return;
    }
    if (msg.t === 'body') {
      const p = this.players.find((x) => x.id === conn.peer);
      if (p) { p.body = msg.body | 0; this.lobbyChanged(); }
      return;
    }
    this.emit('msg', conn.peer, msg);
  }
  drop(id) {
    if (!this.conns.has(id) && !this.players.some((p) => p.id === id)) return;
    this.conns.delete(id);
    const p = this.players.find((x) => x.id === id);
    this.players = this.players.filter((x) => x.id !== id);
    if (this.state === 'lobby') this.lobbyChanged();
    if (p) this.emit('left', p);
  }
  setTeam(id, team) {
    const p = this.players.find((x) => x.id === id);
    if (p && this.players.filter((x) => x.team === team && x !== p).length < 2) { p.team = team; this.lobbyChanged(); }
  }
  setBody(body) { this.players[0].body = body; this.lobbyChanged(); }
  lobbyChanged() {
    this.broadcast({ t: 'lobby', players: this.players, code: this.code });
    this.emit('lobby', this.players);
  }
  // Fill slots: humans first by team (keeper slot first), then bots.
  assign() {
    const slots = [null, null, null, null];
    for (const p of this.players) {
      const base = p.team * 2;
      const s = slots[base] === null ? base : slots[base + 1] === null ? base + 1 : -1;
      if (s >= 0) slots[s] = p;
    }
    return slots;
  }
  broadcast(msg) { for (const c of this.conns.values()) if (c.open) c.send(msg); }
  send(id, msg) { const c = this.conns.get(id); if (c?.open) c.send(msg); }
  close() { this.state = 'closed'; this.broadcast({ t: 'bye' }); setTimeout(() => this.peer?.destroy(), 200); }
}

// ---------------------------------------------------------------- Client
export class ClientSession extends Emitter {
  constructor(code, me) {
    super();
    this.code = code.toUpperCase();
    this.offset = 0;
    this.bestRtt = 1;
    this.rtt = 0;
    this.peer = new Peer(peerOptions());
    this.peer.on('error', (e) => this.emit('error', e));
    this.peer.on('open', () => {
      const conn = (this.conn = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' }));
      const timer = setTimeout(() => { if (!conn.open) this.emit('error', { type: 'timeout' }); }, 9000);
      conn.on('open', () => {
        clearTimeout(timer);
        conn.send({ t: 'hello', name: me.name, body: me.body });
        this.ping();
        this.pinger = setInterval(() => this.ping(), 700);
        this.emit('open');
      });
      conn.on('data', (msg) => {
        if (msg.t === 'pong') {
          const now = wall(), rtt = now - msg.c;
          this.rtt = rtt;
          // Keep the clock estimate from the fastest round trips (least queueing noise).
          if (rtt <= this.bestRtt * 1.25 || rtt < 0.02) {
            this.bestRtt = Math.min(this.bestRtt * 1.02, rtt);
            const est = msg.h + rtt / 2 - now;
            this.offset = this.synced ? this.offset + (est - this.offset) * 0.3 : est;
            this.synced = true;
          }
          return;
        }
        this.emit(msg.t, msg);
      });
      conn.on('close', () => this.emit('closed'));
    });
  }
  hostNow() { return wall() + this.offset; }
  ping() { if (this.conn?.open) this.conn.send({ t: 'ping', c: wall() }); }
  send(msg) { if (this.conn?.open) this.conn.send(msg); }
  close() { clearInterval(this.pinger); this.peer?.destroy(); }
}

// ---------------------------------------------------------------- State sync
const r3 = (v) => Math.round(v * 1000) / 1000;
// Fields a client simulates for its own athlete.
const OWN = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'run', 'stride', 'pose', 'slide', 'burst', 'walling', 'feint', 'kick', 'kickMax', 'cd',
  'dive', 'diveDir', 'land', 'lift', 'jumps', 'dash', 'recover', 'reach', 'wall', 'refresh', 'grace', 'buffer', 'juke'];
// Fields the host decides for everyone.
const GAME = ['carry', 'trap', 'throwing', 'turn', 'drive', 'meet', 'lean', 'cheer', 'strike', 'stun'];
// Ability state is decided by the host, but a client predicts its own activation for a moment.
const ABIL = ['cool', 'abil', 'armed', 'domeX', 'domeZ'];
const PLAYER = [...OWN, ...GAME, ...ABIL];
const MATCH = ['hits', 'best', 'time', 'wait', 'goal', 'over', 'shot', 'last', 'carrier', 'receiver', 'hold', 'passes', 'charge', 'dribble',
  'passTime', 'assistFrom', 'finish', 'seq', 'baseSpeed', 'safeUntil', 'pendingGoal', 'loose', 'looseFrom', 'carryStart'];

export function snapshot(m) {
  const s = { t: 'snap', w: wall(), b: {}, ps: [], score: m.score, request: m.request, links: m.links, stats: m.stats, ctrl: m.ctrl };
  for (const k of MATCH) s[k] = typeof m[k] === 'number' ? r3(m[k]) : m[k];
  for (const k in m.b) s.b[k] = typeof m.b[k] === 'number' ? r3(m.b[k]) : m.b[k];
  for (const p of m.ps) {
    const o = {};
    for (const k of PLAYER) o[k] = typeof p[k] === 'number' ? r3(p[k]) : p[k];
    s.ps.push(o);
  }
  return s;
}

export function ownState(p, inp, btn) {
  const o = { t: 'in', ix: r3(inp.x), iz: r3(inp.z), btn };
  for (const k of OWN) o[k] = typeof p[k] === 'number' ? r3(p[k]) : p[k];
  return o;
}

// Host: merge a client's athlete state and buttons into the match.
export function hostApplyInput(m, slot, msg, pending) {
  if (m.wait <= 0) for (const k of OWN) if (k in msg) m.ps[slot][k] = msg[k];
  const inp = (pending[slot] ??= emptyInput());
  inp.x = msg.ix; inp.z = msg.iz;
  for (const k of ['pass', 'kick', 'catch', 'ability']) if (msg.btn?.[k]) inp[k] = true;
}

// Host: validate and apply a client's claimed ball contact, rewinding to when it happened.
export function hostApplyHit(m, slot, msg) {
  const b = m.b;
  if (msg.seq !== m.seq || m.loose || m.carrier >= 0 || m.receiver >= 0 || m.over) return false;
  if (m.goal >= 0 && !m.pendingGoal) return false;
  const age = clamp(wall() - msg.w, 0, 0.3);
  const end = b.team ? 20 : -20;
  const rate = b.speed / Math.max(0.01, Math.abs(end - b.sz));
  const t = b.t - age * rate;
  if (t < 0) return false;
  const p = m.ps[slot];
  if (!m.eligible(p)) return false;
  Object.assign(p, msg.p);
  // Loose plausibility check against where the ball really was.
  b.t = t;
  Object.assign(b, m.predict(t));
  b.z = b.sz + (end - b.sz) * t;
  if (Math.hypot(b.x - p.x, b.z - p.z, b.y - p.y - 1.1) > m.reachOf(slot) + 1.6) return false;
  m.pendingGoal = 0;
  m.applyHit(slot, { ...emptyInput(), x: msg.ix, z: msg.iz }, msg.dist);
  // Fast-forward the new flight to the present.
  if (m.carrier < 0 && m.receiver < 0) for (let k = 0; k < Math.round(age / DT); k++) m.advanceFlight();
  return true;
}

// Client: mirrors the host match. Own athlete is simulated locally; the ball is extrapolated
// with the same flight equations; other athletes are interpolated from a snapshot buffer.
export class ClientMirror {
  constructor(m, slot, session) {
    this.m = m;
    this.slot = slot;
    this.session = session;
    this.buf = [];
    this.claimSeq = -1;
    this.claimAt = 0;
    this.shot = -1;
    this.btn = {};
    this.sendTick = 0;
    this.abilAt = -9;
  }
  receive(s) {
    this.buf.push(s);
    if (this.buf.length > 20) this.buf.shift();
  }
  latest() { return this.buf[this.buf.length - 1]; }

  // One 120 Hz step on the client.
  step(inp) {
    const m = this.m, s = this.latest();
    if (!s) return;
    const now = this.session.hostNow();
    for (const k of ['pass', 'kick', 'catch', 'ability']) if (inp[k]) this.btn[k] = true;
    const fresh = s.shot !== this.shot;
    // Match-level state comes straight from the host.
    for (const k of ['score', 'request', 'links', 'stats', 'ctrl']) m[k] = s[k];
    const claiming = this.claimSeq >= 0 && s.seq === this.claimSeq && now - this.claimAt < 0.35;
    for (const k of MATCH) if (!(claiming && (k === 'seq' || k === 'hits' || k === 'last'))) m[k] = s[k];
    m.time = s.time + (now - s.w);
    if (this.claimSeq >= 0 && (s.seq !== this.claimSeq || now - this.claimAt >= 0.35)) this.claimSeq = -1;

    // Other athletes: interpolate ~70 ms in the past.
    const rt = now - 0.07;
    let a = this.buf[0], c = this.buf[0];
    for (const x of this.buf) { if (x.w <= rt) a = x; if (x.w >= rt) { c = x; break; } c = x; }
    const k = c.w > a.w ? clamp((rt - a.w) / (c.w - a.w), 0, 1) : 1;
    m.ps.forEach((p, i) => {
      if (i === this.slot) return;
      const pa = a.ps[i], pc = c.ps[i];
      for (const f of PLAYER) p[f] = pc[f];
      for (const f of ['x', 'y', 'z', 'vx', 'vz', 'run', 'stride', 'cheer']) p[f] = pa[f] + (pc[f] - pa[f]) * k;
    });

    // Own athlete.
    const me = m.ps[this.slot];
    if (fresh || m.wait > 0) {
      for (const f of PLAYER) me[f] = s.ps[this.slot][f];
      this.shot = s.shot;
    } else {
      for (const f of GAME) me[f] = s.ps[this.slot][f];
      // Ability: trust the host's numbers unless we just fired it locally and the host hasn't caught up.
      if (now - this.abilAt > 0.4) for (const f of ABIL) me[f] = s.ps[this.slot][f];
      else tickAbility(me);
      const local = { ...inp };
      if (local.ability && useAbility(m, this.slot, local, true)) this.abilAt = now;
      if (m.carrier === this.slot) Object.assign(local, { kick: false, pass: false });
      if (m.carrier !== this.slot) {
        tryDive(m, this.slot, local);
        kickBuffer(m, this.slot, local);
        assistInput(m, this.slot, local);
      }
      movePlayer(me, local, true);
    }

    // Ball.
    if (!claiming) {
      Object.assign(m.b, s.b);
      if (m.carrier >= 0 && !m.dribble) m.placeBall(m.carrier);
      else if (m.loose) {
        // Free ball: replay the same bounce physics forward from the snapshot.
        const n = clamp(Math.round((now - s.w) / DT), 0, 36);
        for (let i = 0; i < n; i++) looseBall(m.b);
      } else if (m.receiver < 0 && m.carrier < 0) {
        const end = m.b.team ? 20 : -20;
        const rate = (m.b.speed * m.flightScale()) / Math.max(0.01, Math.abs(end - m.b.sz));
        const t = Math.min(m.wait > 0 ? 1.06 : 1.04, s.b.t + (now - s.w) * rate * (m.wait > 0 && m.goal >= 0 ? 0.55 : 1));
        m.b.t = t;
        Object.assign(m.b, m.predict(t));
        m.b.z = m.b.sz + (end - m.b.sz) * t;
      }
    } else if (m.carrier < 0 && m.receiver < 0 && !m.loose) m.advanceFlight(1.04);

    // Local contact detection → optimistic hit + claim to the host.
    if (m.wait <= 0 && m.carrier < 0 && m.receiver < 0 && !m.loose && !claiming && m.mode < 0) {
      const prevT = Math.max(0, m.b.t - (DT * m.b.speed) / Math.max(0.01, Math.abs((m.b.team ? 20 : -20) - m.b.sz)));
      const pp = m.predict(prevT);
      const prev = { x: pp.x, y: pp.y, z: m.b.sz + ((m.b.team ? 20 : -20) - m.b.sz) * prevT };
      if (m.canTouch(this.slot)) {
        const d = m.contact(this.slot, prev);
        if (d <= m.reachOf(this.slot)) {
          const seq = m.seq;
          const p = {};
          for (const f of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'kick', 'kickMax', 'dive', 'reach', 'slide']) p[f] = me[f];
          this.session.send({ t: 'hit', seq, w: now, ix: inp.x, iz: inp.z, dist: d, p });
          m.applyHit(this.slot, inp, d);
          this.claimSeq = seq;
          this.claimAt = now;
        }
      }
    }

    // Stream own state at 60 Hz (buttons are sticky until sent).
    if (++this.sendTick % 2 === 0 || Object.keys(this.btn).length) {
      this.session.send(ownState(me, inp, this.btn));
      this.btn = {};
    }
  }
}
