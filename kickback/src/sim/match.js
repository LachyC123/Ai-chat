import {
  ABILITY_START, BLAZE_TIME, BLAZE_SPEED, SLIP_CARRY_SPEED, SLIP_CARRY_BONUS, COMET_BOOST,
  DOME_TIME, DOME_R, DOME_SLOW, LIMBS_REACH, LIMBS_DIVE, LIMBS_COOL,
  PHANTOM_ARM, PHANTOM_REVEAL, SHOWTIME_SPEED, SHOWTIME_WHIP, SHOWTIME_REFUND,
  BLINK_DIST, BLINK_SNATCH, SNATCH_REACH, PICK_REACH, PICK_REFUND, KITS,
} from './kits.js';

// Kickback simulation. Fixed 120 Hz step, deterministic except for bot randomness.
// Court: x in [-11.4, 11.4], z in [-19.6, 19.6]. Goals sit on z = ±20.
// Slots 0,1 are team 0 (defends +z, attacks -z); slots 2,3 are team 1.
// Even slots are keepers (deep), odd slots are forwards.

export const DT = 1 / 120;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const LINK_MULT = [1, 1.16, 1.24];
export const MAX_SPEED = 36;
export const CATCH_LIMIT = 26;
export const DRILLS = [
  'Free movement',
  'Wall run',
  'Endless shots',
  'Corner saves',
  'Aerial saves',
  'Redirects',
  'Fake volleys',
  'Speed challenge',
];
// Base contact radius for bots (the original value) and for humans by assist level.
export const BOT_REACH = 1.62;
export const HUMAN_REACH = [1.72, 1.98, 2.22];
export const DIVE_BONUS = 0.75;
export const KICK_WINDOW = 0.2; // active kick time for humans (was 0.14)
export const KICK_BUFFER = 0.34; // a kick pressed up to this early stays live until the ball arrives
// Humans are a touch quicker than bots so chasing a ball down is always in your hands.
export const HUMAN_RUN = 10, HUMAN_SPRINT = 13, HUMAN_CARRY = 8.5;
export const ASSIST_PULL = [0, 0.3, 0.55];
// Possession balance.
export const CARRY_TIME = 2.6; // seconds a carrier may hold the ball before fumbling it
export const CARRY_TOP = 8; // carriers run slower than sprinting defenders (12)
export const POKE_REACH = 1.3; // standing kick-tackle range (+0.25 for humans)
export const SLIDE_REACH = 1.5; // slide-tackle range (+0.3 for humans)
export const GRAB_REACH = 1.05; // loose-ball pickup radius (+0.25 for humans)
export const BALL_FLOOR = 0.3;
// Curve: how far a struck ball swerves off the straight line (metres per metre of aim).
export const CURVE = 0.62;

export const emptyInput = () => ({
  x: 0, z: 0, jump: false, dash: false, slide: false, sprint: false,
  kick: false, fake: false, catch: false, pass: false,
});

export function newPlayer(i) {
  const team = i >> 1;
  const side = team ? -1 : 1;
  return {
    team, side,
    x: i % 2 ? 4 : 0, y: 0, z: side * (i % 2 ? 7 : 16),
    vx: 0, vy: 0, vz: 0,
    jumps: 2, dash: 1, burst: 0, wall: 0, refresh: true, grace: 0, buffer: 0,
    slide: 0, pose: 0, feint: false, kick: 0, kickMax: 0.14, cd: 0, lag: 0, miss: 0,
    land: 0, lift: 0, run: 0, stride: 0, strike: 0, cheer: 0, walling: false,
    carry: false, trap: 0, throwing: 0, reach: 0, turn: 0, drive: 0, meet: 0, lean: 0,
    dive: 0, diveDir: 0, recover: 0,
    stun: 0, juke: 0, nograb: 0,
    // Kit (athlete) and ability state: cool = cooldown left, abil = active time left,
    // armed = Rocco's phantom primed, dome = Zuri's bubble centre.
    kit: i, cool: ABILITY_START, abil: -9, armed: 0, domeX: 0, domeZ: 0,
  };
}

// Player movement / action physics. Shared by host and by network clients predicting
// their own athlete, so it must only touch the player object.
export function movePlayer(n, input, human = false) {
  let r = input;
  const len = Math.max(1, Math.hypot(r.x, r.z));
  const ax = r.x / len;
  const az = r.z / len;
  n.meet = 0;
  n.drive -= DT;
  n.trap -= DT;
  n.throwing -= DT;
  n.reach = r.catch ? 0.32 : n.reach - DT;
  n.stun -= DT;
  n.juke -= DT;
  n.nograb -= DT;
  // Carriers can't sprint, jump or slide; dash becomes a juke (a sidestep that beats one tackle).
  if (n.carry) r = { ...r, sprint: false, slide: false, jump: false, fake: false };
  // Knocked off the ball: briefly stumbling, no actions.
  if (n.stun > 0) r = { ...r, sprint: false, dash: false, slide: false, jump: false, fake: false, kick: false };
  n.land -= DT;
  n.lift -= DT;
  n.strike -= DT;
  n.recover -= DT;
  const flat = Math.hypot(n.vx, n.vz);
  n.run += (Math.min(1, flat / 9) - n.run) * 0.125;
  n.stride += DT * (4.2 + 5.3 * n.run + 1.2 * clamp((flat - 9) / 3, 0, 1));
  n.pose -= DT;
  n.kick -= DT;
  n.cd -= DT;
  if (n.slide > 0 && n.slide <= DT) n.recover = 0.2; // getting up after a slide: a committed move
  n.slide -= DT;
  n.burst -= DT;
  n.buffer = r.jump ? 0.12 : n.buffer - DT;
  n.grace = n.y <= 0 ? 0.1 : n.grace - DT;
  if (n.grace <= 0 && n.jumps === 2) n.jumps = 1;

  if (n.dive > 0) {
    // Committed dive: no steering, gentle air drag, then a short recovery on landing.
    n.dive -= DT;
    n.vx *= 0.992;
    n.vz *= 0.97;
    n.walling = false;
    if (n.dive <= 0) n.recover = 0.2;
  } else {
    const walling = !n.carry && Math.abs(n.x) > 11.37 && n.y > 0 && n.y < 6 && Math.abs(az) > 0.2 && n.wall < 1.2;
    n.walling = walling;
    if (walling) {
      n.wall += DT;
      n.vy = Math.max(n.vy, 0.3);
      if (n.refresh) { n.dash = 1; n.refresh = false; }
    } else if (Math.abs(n.x) < 11) n.wall = 0;
    if (n.buffer > 0 && (n.jumps || walling)) {
      n.lift = 0.22;
      n.buffer = 0;
      n.vy = 12.5;
      n.jumps = Math.max(0, n.jumps - 1);
      if (walling) { n.vx = -Math.sign(n.x) * 12; n.burst = 0.18; }
    }
    if (r.dash && n.dash && n.carry) {
      // Juke: a short sidestep (stick direction, or across the body) that dodges challenges.
      const lx = ax || az ? ax : (n.x > 0 ? -1 : 1), lz = ax || az ? az : 0;
      const l = Math.hypot(lx, lz) || 1;
      n.dash = 0;
      n.burst = 0.12;
      n.juke = 0.34;
      n.vx = (lx / l) * 17;
      n.vz = (lz / l) * 17;
    } else if (r.dash && n.dash) {
      n.dash = 0;
      n.burst = 0.16;
      n.vx = ax * 28;
      n.vz = (ax || az ? az : -n.side) * 28;
      n.vy = Math.max(n.vy, 0);
    }
    if (r.slide && n.y > 0) n.vy = -22;
    else if (r.slide && n.slide < -0.3) n.slide = 0.32;
    if (n.burst <= 0) {
      let top = n.slide > 0 ? 16
        : n.carry ? (n.kit === 0 ? SLIP_CARRY_SPEED : human ? HUMAN_CARRY : CARRY_TOP)
          : r.sprint || walling ? (human ? HUMAN_SPRINT : 12) : human ? HUMAN_RUN : 9;
      if (n.kit === 0 && n.abil > 0 && n.slide <= 0) top = BLAZE_SPEED; // Blaze Run
      if (n.recover > 0) top *= 0.35;
      if (n.stun > 0) top *= 0.3;
      // Humans get a snappier response curve (faster acceleration, quicker stops).
      const k = human ? (Math.abs(ax) + Math.abs(az) > 0.05 ? 0.26 : 0.3) : 0.21;
      n.vx += (ax * top - n.vx) * k;
      n.vz += ((!ax && !az && n.slide > 0 ? -n.side : az) * top - n.vz) * k;
    }
  }
  n.x = clamp(n.x + n.vx * DT, -11.4, 11.4);
  n.z = clamp(n.z + n.vz * DT, -19.6, 19.6);
  n.vy -= 28 * DT;
  n.y += n.vy * DT;
  if (n.y <= 0) {
    if (n.vy < -4) n.land = 0.22;
    n.y = n.vy = n.wall = 0;
    n.jumps = 2;
    n.refresh = true;
    if (n.burst < (n.carry ? (n.kit === 0 ? -0.6 : -1.2) : -0.22)) n.dash = 1; // a juke takes longer to recharge than a dash
    if (n.dive > 0.06) { n.dive = 0; n.recover = 0.18; }
  }
  if ((r.kick || r.fake) && n.cd <= 0 && n.dive <= 0) {
    n.feint = r.fake;
    // An early press is buffered: the kick stays live until the ball arrives (kickHold).
    n.kickMax = human ? Math.max(KICK_WINDOW, r.kickHold || 0) : 0.14;
    n.kick = r.fake ? 0 : n.kickMax;
    n.cd = human ? 0.22 : 0.27;
    n.pose = 0.29;
  }
}

// Free-ball physics: gravity, bounces, rolling friction, walls. Shared with network clients.
export function looseBall(b) {
  b.vy -= 22 * DT;
  b.x += b.vx * DT;
  b.y += b.vy * DT;
  b.z += b.vz * DT;
  if (b.y < BALL_FLOOR) {
    b.y = BALL_FLOOR;
    b.vy = b.vy < -1.6 ? -b.vy * 0.52 : 0;
  }
  const drag = b.y <= BALL_FLOOR + 1e-3 && b.vy === 0 ? 1 - 1.5 * DT : 1 - 0.25 * DT;
  b.vx *= drag;
  b.vz *= drag;
  if (Math.abs(b.x) > 11.1) { b.x = Math.sign(b.x) * 11.1; b.vx = -b.vx * 0.7; }
  if (Math.abs(b.z) > 19.45 && !(Math.abs(b.x) < 5.45 && b.y < 3.4)) { b.z = Math.sign(b.z) * 19.45; b.vz = -b.vz * 0.7; }
}

export function isMatchWon(a, b) {
  return Math.max(a, b) >= 7 && (Math.abs(a - b) >= 2 || Math.max(a, b) >= 10);
}

const newStats = () => ({ saves: 0, switches: 0, perfects: 0, firstTimes: 0, assists: 0, dives: 0, goals: 0, tackles: 0, recoveries: 0 });

export class Match {
  // ctrl[i]: 'human' or 'bot'. remote[i]: movement for this slot is applied from the network.
  constructor(mode = -1, level = 1, opts = {}) {
    this.mode = mode;
    this.level = level;
    this.ctrl = opts.ctrl || ['human', 'bot', 'bot', 'bot'];
    this.assist = opts.assist || [1, 1, 1, 1];
    this.remote = opts.remote || [false, false, false, false];
    this.net = !!opts.net;
    this.kits = opts.bodies || [0, 1, 2, 3]; // athlete (kit) per slot
    this.abilities = opts.abilities ?? mode < 0; // abilities are a match feature
    this.ps = [0, 1, 2, 3].map(newPlayer);
    this.ps.forEach((p, i) => (p.kit = this.kits[i]));
    this.b = { x: 0, y: 1, z: 0, tx: 0, ty: 1, sx: 0, sy: 1, sz: 0, t: 0, bend: 0, team: 1, second: false, speed: 14, vx: 0, vy: 0, vz: 0 };
    this.score = [0, 0];
    this.hits = 0;
    this.best = 0;
    this.time = 0;
    this.wait = 3;
    this.goal = -1;
    this.over = false;
    this.shot = 0;
    this.last = 0;
    this.carrier = -1;
    this.receiver = -1;
    this.hold = 0;
    this.passes = 0;
    this.links = [0, 0];
    this.request = [0, 0];
    this.streak = 0;
    this.bestStreak = 0;
    this.feedback = '';
    this.fakeTouch = false;
    this.queuedShot = null;
    this.queuedBy = -1;
    this.firstTime = false;
    this.baseSpeed = 14;
    this.charge = 0;
    this.safeUntil = 0;
    this.dribble = false;
    this.passTime = 0;
    this.assistFrom = -1;
    this.finish = '';
    this.seq = 0; // increments on every launch; lets network clients detect new flights
    this.pendingGoal = 0;
    this.loose = false; // ball is bouncing free after a tackle or fumble
    this.looseFrom = -1;
    this.carryStart = 0;
    this.jukeSeen = false;
    this.stats = [0, 1, 2, 3].map(newStats);
    this.event = () => {};
    this.reset();
  }

  isBot(i) { return this.ctrl[i] !== 'human'; }
  partnerHuman(i) { return this.ctrl[i ^ 1] === 'human'; }
  reachOf(i) {
    const p = this.ps[i];
    const base = this.isBot(i) ? BOT_REACH : HUMAN_REACH[this.assist[i] ?? 1];
    return base + (p.dive > 0 ? DIVE_BONUS : 0) + (p.kit === 1 && this.abilities ? LIMBS_REACH : 0);
  }
  // Deepest player of a team: the one guarding the goal.
  keeperOf(team) {
    const a = this.ps[team * 2], b = this.ps[team * 2 + 1];
    return a.z * a.side >= b.z * b.side ? a : b;
  }
  activeCount() { return this.mode > 0 ? 1 : this.mode === 0 ? 2 : 4; }

  placeBall(i) {
    const n = this.ps[i], r = this.b;
    const k = this.dribble ? 0 : Math.sin(Math.PI * clamp(n.trap / 0.29, 0, 1));
    r.x = n.x + (0.32 - 0.13 * k) * n.side;
    r.y = n.y + (this.dribble ? 0.55 + 0.09 * Math.abs(Math.sin(n.stride)) : 1.32 - 0.18 * k + 0.04 * Math.sin(n.stride));
    r.z = n.z - (this.dribble ? 1.07 : 0.68 - 0.15 * k) * n.side;
  }

  take(i, kind) {
    const r = this.ps[i], b = this.b;
    const stolen = kind === 'STEAL!' || kind === 'INTERCEPT!' || kind === 'RECOVER!';
    this.loose = false;
    this.looseFrom = -1;
    this.jukeSeen = false;
    if (stolen) {
      this.queuedShot = null;
      this.charge = this.passes = 0;
      this.assistFrom = -1;
      if (kind !== 'RECOVER!') b.speed = this.baseSpeed; // a scramble keeps the rally's pace
    }
    this.receiver = -1;
    this.carrier = i;
    this.last = i;
    this.dribble = false;
    // Humans get a beat of breathing room after winning the ball.
    this.safeUntil = this.time + (kind === 'RECOVER!' ? 0.45 : stolen ? 1.0 : 0.23) + (this.isBot(i) ? 0 : 0.3);
    this.hold = CARRY_TIME + (r.kit === 0 && this.abilities ? SLIP_CARRY_BONUS : 0);
    this.carryStart = this.time;
    r.meet = 0;
    r.carry = true;
    r.throwing = r.pose = r.strike = r.drive = 0;
    r.feint = false;
    r.trap = 0.29;
    r.reach = 0;
    r.cd = r.kick = r.slide = r.burst = r.dive = 0;
    r.vx = clamp(r.vx, -9, 9);
    r.vz = clamp(r.vz, -9, 9);
    b.team = r.team;
    b.t = 0;
    this.placeBall(i);
    this.event(kind, i);
  }

  send(i) {
    if (this.passes >= 2) return;
    const n = this.ps[i], b = this.b, to = this.ps[i ^ 1];
    this.placeBall(i);
    this.queuedShot = null;
    this.passes++;
    this.request[n.team] = 0;
    this.dribble = false;
    this.receiver = i ^ 1;
    this.carrier = -1;
    this.last = i;
    n.carry = false;
    n.throwing = 0.42;
    n.turn = clamp(((to.x - n.x) * n.side) / 5, -1, 1);
    Object.assign(b, { sx: b.x, sy: b.y, sz: b.z, t: 0, team: n.team });
    const v = this.passes === 1 ? clamp(b.speed + 9, 23, 31) : clamp(b.speed + 14, 30, 36);
    this.passTime = clamp(Math.hypot(to.x - b.x, to.z - b.z) / v, 0.14, 2);
    this.seq++;
    this.event('PASS!', i);
  }

  passStep() {
    const ri = this.receiver, rp = this.ps[ri], b = this.b;
    b.t = Math.min(1, b.t + DT / this.passTime);
    rp.meet = clamp(1 - ((1 - b.t) * this.passTime) / 0.25, 0, 1);
    rp.lean = clamp(((b.sx - rp.x) * rp.side) / 4, -1, 1);
    b.x = b.sx + (rp.x + 0.32 * rp.side - b.sx) * b.t;
    b.y = b.sy + (rp.y + 1.25 - b.sy) * b.t + 1.15 * Math.sin(b.t * Math.PI);
    b.z = b.sz + (rp.z - 0.68 * rp.side - b.sz) * b.t;
    if (this.mode < 0 && b.t > 0.1) {
      for (let e = 0; e < 4; e++) {
        const t = this.ps[e];
        if (t.team === rp.team) continue;
        if (Math.hypot(b.x - t.x, b.z - t.z, b.y - t.y - 1.25) > 1.21 + (this.isBot(e) ? 0 : 0.25)) continue;
        this.take(e, 'INTERCEPT!');
        return;
      }
    }
    if (b.t >= 1) {
      this.charge = this.passes;
      b.speed = Math.min(MAX_SPEED, b.speed * LINK_MULT[this.charge]);
      this.links[rp.team]++;
      this.assistFrom = this.last;
      this.take(ri, this.passes === 2 ? 'ONE-TWO!' : 'LINK!');
      if (this.queuedShot && this.queuedBy === ri) {
        const q = this.queuedShot;
        this.queuedShot = null;
        this.firstTime = true;
        this.stats[ri].firstTimes++;
        this.carryStep(q);
        this.firstTime = false;
      }
    }
  }

  goalFor(team, how) {
    this.goal = team;
    this.finish = how;
    this.pendingGoal = 0;
    for (const e of this.ps) {
      e.carry = false;
      e.trap = e.reach = e.throwing = e.drive = e.slide = e.meet = e.burst = e.lift = e.dive = e.stun = e.juke = 0;
      e.abil = -9; e.armed = 0;
      e.vx = e.vz = 0;
    }
    this.loose = false;
    this.score[team]++;
    this.wait = this.mode < 0 ? 2.6 : 0.85;
    const scorer = this.last;
    if (this.ps[scorer]?.team === team) this.stats[scorer].goals++;
    if (this.assistFrom >= 0 && this.ps[this.assistFrom].team === team && scorer !== this.assistFrom) this.stats[this.assistFrom].assists++;
    this.event('GOAL!', scorer);
  }

  // Forward component of a world-space stick for a given player (+1 = towards the rival goal).
  fwd(inp, p) { return -inp.z * p.side; }

  carryStep(e) {
    const n = this.carrier, r = this.ps[n], b = this.b;
    this.placeBall(n);
    if (this.dribble && e.catch) { this.take(n, 'CATCH!'); return; }
    if (!this.dribble) this.hold -= DT;
    const blazing = this.abilities && r.kit === 0 && r.abil > 0;
    if (this.mode < 0) {
      for (let i = 0; i < 4; i++) {
        const t = this.ps[i];
        if (t.team === r.team || t.stun > 0) continue;
        const d = Math.hypot(r.x - t.x, r.z - t.z);
        if (Math.abs(r.y - t.y) > 1.2) continue;
        if (blazing) {
          // Blaze Run: anyone who gets in the way (or tries a tackle) is flattened.
          if (d < 1.15 || ((t.slide > 0 || t.kick > 0) && d < SLIDE_REACH + 0.3)) {
            t.stun = 0.7; t.kick = 0; t.slide = 0;
            t.vx = (t.x - r.x) * 9; t.vz = (t.z - r.z) * 9;
            this.event('BOUNCED!', i, { by: n });
          }
          continue;
        }
        // Blink snatch: Mimi landing beside the carrier takes it clean.
        if (this.abilities && t.kit === 3 && t.abil > 0 && d < SNATCH_REACH) {
          r.stun = 0.35;
          t.abil = 0;
          t.cool = Math.max(0, t.cool - PICK_REFUND);
          this.stats[i].tackles++;
          this.take(i, 'SNATCH!');
          return;
        }
        if (this.time < this.safeUntil) continue;
        const human = !this.isBot(i);
        const slide = t.slide > 0 && d < SLIDE_REACH + (human ? 0.3 : 0);
        const poke = t.kick > 0 && !t.feint && d < POKE_REACH + (human ? 0.25 : 0) + (t.kit === 3 && this.abilities ? PICK_REACH : 0);
        if (!slide && !poke) continue;
        if (r.juke > 0) {
          // Beaten by the juke: the defender is left on the floor.
          if (!this.jukeSeen) { this.jukeSeen = true; this.event('JUKE!', n); }
          t.kick = 0;
          if (slide) t.recover = 0.35;
          continue;
        }
        this.knockLoose(i, slide ? 'TACKLE!' : 'POKE!');
        return;
      }
    }
    if (-r.z * r.side >= 19.38 && Math.abs(r.x) < 5.45 && b.y < 5.5) { this.goalFor(r.team, 'RUN-IN'); return; }
    const bot = this.isBot(n);
    const held = this.time - this.carryStart; // seconds since the catch
    const mateCalled = bot && this.partnerHuman(n) && this.request[r.team] > 0 && held > 0.26;
    const drillReturn = this.mode === 0 && n === 1 && held > 0.7;
    const firstPass = bot && this.passes === 0 && held > 0.62 &&
      (this.partnerHuman(n) || this.ps[n ^ 1].z * r.side < r.z * r.side - 3);
    const oneTwo = bot && !this.partnerHuman(n) && this.passes === 1 && held > 0.46 &&
      this.ps[n ^ 1].z * r.side < r.z * r.side + 2;
    const timeUp = !this.dribble && this.hold <= 1e-6;
    if (timeUp) {
      // Held too long: the ball squirts loose ahead of the carrier.
      this.knockLoose(-1, 'FUMBLE!');
      return;
    }
    if (this.passes < 2 && (bot ? mateCalled || drillReturn || firstPass || oneTwo : e.pass)) {
      this.send(n);
      return;
    }
    // Bots under pressure get rid of it early.
    const pressed = bot && this.mode < 0 && held > ([0.5, 0.42, 0.36, 0.3][this.level] ?? 0.36) &&
      this.ps.some((t) => t.team !== r.team && Math.hypot(t.x - r.x, t.z - r.z) < 2);
    if (!(bot ? held > 1.14 || pressed : e.kick)) return;
    const charged = this.charge > 0;
    r.drive = charged ? 0.4 : 0;
    r.trap = r.throwing = 0;
    r.carry = false;
    this.carrier = -1;
    this.dribble = false;
    r.strike = 0.24;
    r.pose = 0.22;
    r.feint = false;
    r.kick = 0;
    const corner = [3.1, 3.9, 4.4, 4.6][this.level] ?? 4.6;
    const keeper = this.keeperOf(r.team ^ 1);
    const f = this.fwd(e, r);
    const tx = bot ? (keeper.x > 0 ? -corner : corner) : this.aimFor(n, e);
    this.launch(r.team, tx, bot ? 2.45 : f > 0.3 ? 4 : 1.6, charged, b.speed,
      this.curveFor(n, tx, bot ? 0.35 + 0.15 * this.level : 1));
    this.event(this.firstTime ? 'FIRST TIME!' : charged ? 'COMBO!' : 'SHOT!', n);
    this.afterStrike(n);
  }

  // Where a human's strike goes. A deliberate sideways stick picks the side; a centred stick
  // finds the open side of the goal instead of hitting it straight back at the keeper.
  aimFor(n, inp, width = 4.9) {
    if (Math.abs(inp.x) >= 0.25) return inp.x * width;
    const keeper = this.keeperOf(this.ps[n].team ^ 1);
    const side = Math.abs(keeper.x) > 0.4 ? -Math.sign(keeper.x) : this.b.x > 0 ? -1 : 1;
    return side * width * 0.72;
  }

  // Swerve for a strike by slot n aimed at tx: the ball starts away from the target and bends in.
  // Running across the ball adds sidespin.
  curveFor(n, tx, amount = 1) {
    const p = this.ps[n], b = this.b;
    const bend = (-tx * CURVE - p.vx * 0.14) * amount;
    // Keep the whole arc (widest near the middle of the flight) inside the side walls.
    const mid = (b.x + tx) / 2;
    return clamp(bend, -10.6 - mid, 10.6 - mid);
  }

  // The carrier loses the ball: it pops free and bounces until someone claims it.
  // by = tackler slot (or -1 for a fumble).
  knockLoose(by, kind) {
    const n = this.carrier, r = this.ps[n], b = this.b;
    const t = by >= 0 ? this.ps[by] : null;
    let dx, dz, speed, up;
    const pick = t && t.kit === 3 && this.abilities;
    if (pick) {
      // Pickpocket: the ball pops softly back toward Mimi.
      const ox = t.x - b.x, oz = t.z - b.z;
      dx = ox; dz = oz;
      speed = 3 + Math.random();
      up = 2.4;
    } else if (t) {
      const ox = b.x - t.x, oz = b.z - t.z, ol = Math.hypot(ox, oz) || 1;
      const vl = Math.hypot(t.vx, t.vz) || 1;
      const w = kind === 'TACKLE!' ? 0.6 : 0.25;
      dx = (ox / ol) * (1 - w) + (t.vx / vl) * w;
      dz = (oz / ol) * (1 - w) + (t.vz / vl) * w;
      speed = kind === 'TACKLE!' ? 9 + Math.random() * 3 : 7 + Math.random() * 2;
      up = kind === 'TACKLE!' ? 4.6 : 3.4;
    } else {
      dx = r.vx * 0.1; dz = -r.side;
      speed = 5 + Math.random() * 1.5;
      up = 2.6;
    }
    const spread = (Math.random() - 0.5) * (pick ? 0.3 : kind === 'POKE!' ? 1.3 : 0.8);
    const c = Math.cos(spread), s = Math.sin(spread), l = Math.hypot(dx, dz) || 1;
    const ux = (dx * c - dz * s) / l, uz = (dx * s + dz * c) / l;
    this.carrier = -1;
    this.loose = true;
    this.looseFrom = n;
    this.dribble = false;
    this.queuedShot = null;
    this.charge = this.passes = 0;
    this.assistFrom = -1;
    this.hold = 0;
    r.carry = false;
    r.trap = r.throwing = 0;
    r.stun = t ? (kind === 'TACKLE!' ? 0.6 : 0.4) : 0.15;
    r.nograb = r.stun + 0.15;
    r.vx *= 0.3; r.vz *= 0.3;
    if (t) {
      t.kick = 0;
      t.strike = 0.24;
      t.pose = 0.22;
      t.nograb = pick ? 0.1 : kind === 'TACKLE!' ? 0.45 : 0.32; // the ball must really run loose before the tackler can claim it
      if (pick) t.cool = Math.max(0, t.cool - PICK_REFUND);
      t.cool = Math.max(0, t.cool - 2); // momentum: winning the ball charges your ability
      this.stats[by].tackles++;
      this.last = by;
    }
    Object.assign(b, { vx: ux * speed, vy: up, vz: uz * speed, team: t ? t.team : r.team, t: 1, second: false });
    this.seq++;
    this.event(kind, t ? by : n);
  }

  // One step of free-ball physics, then pickups / first-time strikes.
  looseStep(count) {
    const b = this.b;
    looseBall(b);
    // Rolling into a goal mouth counts.
    if (Math.abs(b.z) >= 19.45 && Math.abs(b.x) < 5.45 && b.y < 3.4) {
      this.goalFor(b.z < 0 ? 0 : 1, 'SCRAMBLE');
      return;
    }
    for (let i = 0; i < count; i++) {
      const p = this.ps[i];
      if (p.stun > 0 || p.nograb > 0 || p.dive > 0) continue;
      const human = !this.isBot(i);
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      const h = b.y - p.y;
      if (h > 2.4 || h < -0.5) continue;
      if (p.kick > 0 && !p.feint && d < GRAB_REACH + 0.45 + (human ? 0.25 : 0)) {
        // First-time strike off the loose ball.
        this.loose = false;
        this.last = i;
        b.speed = Math.max(this.baseSpeed, 16);
        b.x = clamp(b.x, -11, 11);
        const inp = this.looseInput?.[i] || emptyInput();
        const f = human ? this.fwd(inp, p) : 1;
        const keeper = this.keeperOf(p.team ^ 1);
        const tx = human ? this.aimFor(i, inp) : (keeper.x > 0 ? -3.6 : 3.6);
        p.kick = 0; p.strike = 0.24; p.pose = 0.22;
        this.stats[i].recoveries++;
        this.launch(p.team, tx, human ? (f > 0.3 ? 4 : 1.6) : 2, false, b.speed, this.curveFor(i, tx, human ? 1 : 0.7));
        this.event('SCRAMBLE!', i);
        this.afterStrike(i);
        return;
      }
      if (d < GRAB_REACH + (human ? 0.25 : 0) && h < 1.9) {
        this.stats[i].recoveries++;
        this.take(i, 'RECOVER!');
        return;
      }
    }
  }

  reset(keepShot = false) {
    this.queuedShot = null;
    this.firstTime = false;
    this.feedback = '';
    this.fakeTouch = false;
    this.pendingGoal = 0;
    const prev = this.ps[0];
    const cool = this.ps.map((p) => p.cool);
    this.ps = [0, 1, 2, 3].map(newPlayer);
    this.ps.forEach((p, i) => { p.kit = this.kits[i]; p.cool = Math.max(0, (cool[i] ?? ABILITY_START) - 1); });
    this.goal = -1;
    this.last = 1;
    this.carrier = this.receiver = this.assistFrom = -1;
    this.loose = false;
    this.looseFrom = -1;
    this.charge = this.passes = this.hold = 0;
    this.request = [0, 0];
    this.dribble = false;
    this.finish = '';
    if (this.mode === 0 && !keepShot && this.shot > 0) { this.ps[0].x = prev.x; this.ps[0].z = clamp(prev.z, -15, 17); }
    if (!keepShot) { this.hits = this.mode === 7 ? this.stats[0].saves : 0; this.shot++; }
    this.wait = this.mode < 0 ? 3 : this.mode < 2 ? 0 : 0.7;
    const b = this.b;
    b.x = 0; b.y = 1.5; b.z = 0;
    if (this.mode === 5 || this.mode === 6) { b.z = 19; this.ps[0].z = 10; }
    this.launch(
      this.mode === 5 || this.mode === 6 ? 0 : this.mode < 0 ? this.shot % 2 : 1,
      this.mode === 3 ? (this.shot % 2 ? 5 : -5) : this.mode === 2 ? 4 * Math.sin(this.shot) : 0,
      this.mode === 4 ? 4.4 : 1.1,
      false,
    );
    this.baseSpeed = b.speed;
    if (this.mode === 0) {
      this.carrier = 0;
      this.last = 0;
      this.dribble = true;
      b.team = 0;
      this.placeBall(0);
    }
  }

  launch(team, tx, ty, second, speed = 14 * 1.07 ** this.hits, bend) {
    const b = this.b;
    Object.assign(b, {
      sx: b.x, sy: b.y, sz: b.z, tx, ty, t: 0, team, second,
      bend: bend ?? (second ? -tx * 0.32 : tx * 0.22),
      speed: Math.min(MAX_SPEED, speed),
      vx: 0, vy: 0, vz: 0,
      comet: 0, ph: 0, pax: 0, pab: 0, pbx: 0, pbb: 0,
    });
    this.seq++;
    for (const e of this.ps) {
      e.lag = [0.43, 0.27, 0.16, 0.09][this.level] ?? 0.16;
      e.miss = Math.random();
    }
  }

  predict(t) {
    const b = this.b, s = Math.sin(Math.PI * t);
    return { x: b.sx + (b.tx - b.sx) * t + b.bend * s, y: b.sy + (b.ty - b.sy) * t + s * (b.ty > 3 ? 1.6 : 0.52) };
  }

  // The same flight shape with a different target/bend (used for Phantom Shot decoys).
  predictWith(t, tx, bend) {
    const b = this.b, s = Math.sin(Math.PI * t);
    return { x: b.sx + (tx - b.sx) * t + bend * s, y: b.sy + (b.ty - b.sy) * t + s * (b.ty > 3 ? 1.6 : 0.52) };
  }

  // Time scale for the ball in flight: rival Stasis Domes slow it down.
  flightScale() {
    if (!this.abilities) return 1;
    const b = this.b;
    for (const p of this.ps) {
      if (p.kit !== 1 || p.abil <= 0 || p.team === b.team) continue;
      if (Math.hypot(b.x - p.domeX, b.z - p.domeZ) < DOME_R) return DOME_SLOW;
    }
    return 1;
  }

  // Comet and Phantom Shot, applied right after `slot` strikes the ball.
  afterStrike(slot) {
    if (!this.abilities) return;
    const p = this.ps[slot], b = this.b;
    if (p.kit === 0 && p.abil > -0.6) { // during Blaze Run or just after it
      b.speed = Math.min(MAX_SPEED * 1.1, b.speed * COMET_BOOST);
      b.comet = 1;
      this.event('COMET!', slot);
    }
    if (p.kit === 2 && p.armed > 0) {
      p.armed = 0;
      // Two decoys on clearly different lines, each with its own swerve.
      const a = b.tx > 0 ? -1 : 1;
      b.ph = 1;
      b.pax = clamp(b.tx + a * (4 + Math.random() * 2), -5, 5);
      b.pab = -b.pax * 0.55 + (Math.random() - 0.5) * 1.5;
      b.pbx = clamp((b.tx + b.pax) / 2 + (Math.random() - 0.5) * 2, -5, 5);
      b.pbb = (b.bend > 0 ? -1 : 1) * (1.5 + Math.random() * 1.5);
      this.event('PHANTOM!', slot);
    }
  }

  eligible(p) {
    const b = this.b;
    return p.team !== b.team || (!b.second && p.side * b.z > 0 && p !== this.ps[this.last]);
  }

  // True when a kick pressed right now by `slot` would connect.
  kickCue(slot) {
    const t = this.ps[slot], n = this.b;
    if (this.loose || this.carrier >= 0 || this.receiver >= 0 || this.wait > 0 || this.mode === 0 || this.mode === 1 || !this.eligible(t) || t.cd > 0) return false;
    const end = n.team ? 20 : -20;
    const rel = n.speed * (n.team ? 1 : -1) - t.vz;
    const a = clamp((t.z - n.z) / (rel || 0.001), 0, 0.14);
    const o = clamp(n.t + (a * n.speed) / Math.max(0.01, Math.abs(end - n.sz)), 0, 1);
    const s = this.predict(o);
    const c = Math.max(0, t.y + t.vy * a - 14 * a * a) + (t.slide > 0 ? 0.5 : 1.1);
    return Math.hypot(s.x - t.x - t.vx * a, s.y - c, n.sz + (end - n.sz) * o - t.z - t.vz * a) < this.reachOf(slot) * 0.92;
  }

  bot(n) {
    const r = this.ps[n], a = this.b, o = emptyInput();
    const own = r.team === a.team;
    r.lag -= DT;
    const fwd = n % 2 === 1;
    let depth = fwd ? 6 : 17;
    let tx = fwd ? (a.x > 0 ? -3 : 3) : 0;
    if (this.loose) {
      // Nearest player of each team chases the free ball (leading it); the keeper only leaves
      // the goal when the ball is in their own third.
      const lead = clamp(Math.hypot(a.x - r.x, a.z - r.z) / 14, 0, 0.6);
      const gx = a.x + a.vx * lead, gz = a.z + a.vz * lead;
      const dist = (p) => (p.stun > 0 ? 99 : Math.hypot(a.x - p.x, a.z - p.z));
      const mate = this.ps[n ^ 1];
      const chaser = dist(r) <= dist(mate) || (!fwd && a.z * r.side > 9);
      if (chaser && (fwd || a.z * r.side > 6 || dist(r) < 4)) {
        tx = gx; depth = gz * r.side;
        // Attacking end: hit it first time instead of stopping to pick it up.
        if (Math.hypot(a.x - r.x, a.z - r.z) < 2 && -a.z * r.side > 7 && r.cd <= 0 && Math.random() < 0.04 * (this.level + 1)) o.kick = true;
      } else if (!fwd) { tx = clamp(a.x, -4.7, 4.7); depth = 17.5; }
      else { tx = a.x > 0 ? -4 : 4; depth = clamp(a.z * r.side - 6, -14, 8); }
    } else if (this.carrier >= 0 || this.receiver >= 0) {
      const t = this.ps[this.carrier >= 0 ? this.carrier : this.last];
      if (this.carrier === n) { depth = -19.6; tx = clamp(r.x, -4, 4); }
      else if (t.team === r.team) { tx = t.x >= 0 ? -4.8 : 4.8; depth = clamp(t.z * r.side - 9, -16, 10); }
      else if (fwd) { tx = t.x; depth = t.z * r.side + 1; }
      // Keeper: hold the line, but rush a carrier who gets close.
      else if (this.carrier >= 0 && t.z * r.side > 12.5) { tx = t.x; depth = t.z * r.side + 0.8; }
      else { tx = clamp(t.x, -4.7, 4.7); depth = 18.4; }
      if (this.carrier >= 0 && t.team !== r.team && this.mode < 0 && this.time >= this.safeUntil && r.stun <= 0) {
        // Challenge after a level-based read of the carrier: poke up close, slide from a bit further.
        const d = Math.hypot(t.x - r.x, t.z - r.z);
        const read = this.time - this.carryStart > ([0.95, 0.75, 0.55, 0.4][this.level] ?? 0.55);
        if (read && d < POKE_REACH - 0.05 && r.cd <= 0 && Math.random() < ([0.025, 0.04, 0.07, 0.1][this.level] ?? 0.07)) o.kick = true;
        else if (read && d < SLIDE_REACH + 0.25 && d > 0.9 && r.slide < -0.3 && Math.random() < ([0.01, 0.02, 0.035, 0.05][this.level] ?? 0.03)) o.slide = true;
      }
      if (this.carrier === n && this.mode < 0) {
        // Carrier: juke a defender closing from in front.
        const threat = this.ps.find((q) => q.team !== r.team && q.stun <= 0 && Math.hypot(q.x - r.x, q.z - r.z) < 2.6 && (r.z - q.z) * r.side > -0.5);
        if (threat && r.dash && this.level > 0 && Math.random() < ([0, 0.012, 0.022, 0.035][this.level] ?? 0.02)) {
          o.dash = true;
          o.x = threat.x > r.x ? -1 : 1;
          o.z = 0;
          return o;
        }
      }
    } else if (r.lag < 0 && this.eligible(r) && (!own || fwd)) {
      const t = clamp((r.side * depth - a.sz) / ((a.team ? 20 : -20) - a.sz || 1), a.t, 1);
      // Before a Phantom Shot reveals, a rival bot commits to one of the three balls.
      const guess = !own && a.ph && a.t < PHANTOM_REVEAL ? (r.miss < 0.34 ? 0 : r.miss < 0.67 ? 1 : 2) : 0;
      const p = guess === 1 ? this.predictWith(t, a.pax, a.pab) : guess === 2 ? this.predictWith(t, a.pbx, a.pbb) : this.predict(t);
      const giveWay = fwd && this.partnerHuman(n) && !own && this.hits === 0 && this.request[r.team] <= 0;
      tx = p.x + (giveWay ? 5 : 0);
      const dz = Math.abs(a.z - r.z);
      if (dz < 0.32 * a.speed && p.y > 2.3 && r.y === 0) o.jump = true;
      if (dz < 1.65 && r.cd <= 0 && !giveWay) {
        if (!own && ((this.partnerHuman(n) && this.request[r.team] > 0) || r.miss > 0.75) && a.speed < CATCH_LIMIT) o.catch = true;
        else if (own && r.miss < 0.35) o.fake = true;
        else if (own || r.miss > ([0.35, 0.19, 0.095, 0.04][this.level] ?? 0.1) + (fwd ? 0.18 : 0)) o.kick = true;
      }
    }
    o.x = clamp(tx - r.x, -1, 1);
    o.z = clamp(depth * r.side - r.z, -1, 1);
    o.sprint = true;
    if (this.abilities && r.cool <= 0 && r.stun <= 0 && this.level > 0 && Math.random() < 0.02 * this.level) o.ability = this.botWantsAbility(n);
    return o;
  }

  // When a bot fires its ability. Deliberately simple, readable triggers.
  botWantsAbility(n) {
    const r = this.ps[n], a = this.b;
    const near = (team, d) => this.ps.some((q) => q.team === team && q.stun <= 0 && Math.hypot(q.x - r.x, q.z - r.z) < d);
    const incoming = this.carrier < 0 && this.receiver < 0 && !this.loose && a.team !== r.team;
    if (r.kit === 0) return (this.carrier === n && near(r.team ^ 1, 4)) || (this.loose && Math.hypot(a.x - r.x, a.z - r.z) > 6);
    if (r.kit === 1) {
      const hit = incoming && intercept(this, n);
      return !!hit && a.speed > 20 && Math.abs(hit.x - r.x) > 1.4 && hit.seconds < 0.9;
    }
    if (r.kit === 2) return incoming && !!intercept(this, n) && r.armed <= 0;
    if (r.kit === 3) {
      if (this.carrier >= 0 && this.ps[this.carrier].team !== r.team) {
        const c = this.ps[this.carrier], d = Math.hypot(c.x - r.x, c.z - r.z);
        return d > 2.5 && d < BLINK_DIST + 1 && this.time > this.safeUntil;
      }
      return this.loose && Math.hypot(a.x - r.x, a.z - r.z) > 4;
    }
    return false;
  }

  advanceFlight(limit = 1) {
    const b = this.b, end = b.team ? 20 : -20;
    b.t = Math.min(limit, b.t + (DT * b.speed * this.flightScale()) / Math.max(0.01, Math.abs(end - b.sz)));
    if (b.ph && b.t >= PHANTOM_REVEAL) { b.ph = 0; this.event('REVEAL', -1); }
    Object.assign(b, this.predict(b.t));
    b.z = b.sz + (end - b.sz) * b.t;
  }

  drillResult(ok, text) {
    this.feedback = text;
    this.streak = ok ? this.streak + 1 : 0;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.goal = +!ok;
    this.wait = 0.65;
  }

  // Ball contact by slot `t`. `inp` is the striker's input (for aim), `dist` the contact distance.
  applyHit(t, inp, dist) {
    const a = this.ps[t], r = this.b, drill = this.mode > 0;
    const same = a.team === r.team;
    const ms = Math.round(((a.z - r.z) * (r.team ? 1 : -1) * 1000) / r.speed);
    const perfect = Math.abs(a.z - r.z) / r.speed <= 0.065 && a.kick >= a.kickMax - 0.065 && dist < 1.25;
    const isCatch = !drill && !same && a.reach > 0 && a.kick <= 0;
    const diving = a.dive > 0 && !isCatch && !same;
    const diveSave = diving && dist > this.reachOf(t) - DIVE_BONUS;
    const showtime = perfect && a.kit === 2 && this.abilities && !isCatch;
    r.speed = clamp(r.speed * (isCatch ? (a.kit === 1 && this.abilities ? LIMBS_COOL : 0.8) : diveSave ? 0.94 : showtime ? 1.07 * SHOWTIME_SPEED : 1.07), 14, MAX_SPEED);
    if (showtime) a.cool = Math.max(0, a.cool - SHOWTIME_REFUND);
    if (perfect || diveSave) a.cool = Math.max(0, a.cool - 1.5); // momentum: great plays charge your ability
    this.hits++;
    if (!same) { this.baseSpeed = r.speed; this.charge = this.passes = 0; this.assistFrom = -1; }
    this.best = Math.max(this.best, this.hits);
    if (same) this.stats[t].switches++; else this.stats[t].saves++;
    if (isCatch) { this.take(t, 'CATCH!'); return; }
    a.kick = 0;
    a.strike = 0.24;
    a.pose = 0.22;
    this.last = t;
    const human = !this.isBot(t);
    const spread = [0.55, 0.75, 0.9, 1][this.level] ?? 1;
    const f = human ? this.fwd(inp, a) : 0;
    const tx = human ? this.aimFor(t, inp, diveSave ? 3.4 : 4.9) : (Math.random() - 0.5) * 9.8 * spread;
    // Perfect contact puts the most whip on it; dive saves are mostly blocks. Bot curve scales with level.
    const whip = human ? (diveSave ? 0.35 : showtime ? SHOWTIME_WHIP : perfect ? 1.2 : 0.95) : (0.25 + 0.15 * this.level) + 0.3 * spread * Math.random();
    this.launch(
      a.team,
      tx,
      human ? (diveSave ? 1.6 : f > 0.3 ? 4.6 : f < -0.3 ? 0.65 : 1.5) : 0.8 + Math.random() * 3.7 * spread,
      same,
      r.speed,
      this.curveFor(t, tx, whip),
    );
    if (diveSave) this.stats[t].dives++;
    if (!same && perfect && !diveSave) this.stats[t].perfects++;
    this.event(same ? 'SWITCH!' : diveSave ? 'DIVE SAVE!' : perfect ? 'PERFECT!' : 'RETURN!', t, { ms, perfect });
    this.afterStrike(t);
    if (drill) {
      const txt = Math.abs(ms) < 15 ? 'ON BEAT' : Math.abs(ms) + ' MS ' + (ms > 0 ? 'EARLY' : 'LATE');
      this.drillResult(this.mode !== 6, this.mode === 6 ? 'USE FAKE' : diveSave ? 'DIVE SAVE' : txt);
    }
  }

  // Swept contact test between the ball's previous and current positions.
  contact(t, prev) {
    const a = this.ps[t], r = this.b;
    const o = clamp((a.z - prev.z) / (r.z - prev.z || 0.001), 0, 1);
    return Math.hypot(
      a.x - prev.x - (r.x - prev.x) * o,
      a.y + (a.slide > 0 ? 0.5 : a.dive > 0 ? 0.7 : 1.1) - prev.y - (r.y - prev.y) * o,
      a.z - prev.z - (r.z - prev.z) * o,
    );
  }

  canTouch(t) {
    const a = this.ps[t], r = this.b, drill = this.mode > 0;
    if (!this.eligible(a)) return false;
    return !(a.kick <= 0 && (drill || r.speed >= CATCH_LIMIT || a.reach <= 0 || a.team === r.team));
  }

  // inputs: array of 4 (entries for bots are ignored).
  step(inputs) {
    if (this.over) return;
    this.time += DT;
    const b = this.b;
    if (this.wait > 0) {
      if (this.goal >= 0 && b.t < 1.06 && this.carrier < 0 && this.receiver < 0 && (this.mode < 0 || (this.mode > 1 && this.goal === 0))) {
        const keep = b.speed;
        b.speed *= this.mode < 0 ? 0.55 : 1; // ball buries itself in the net
        this.advanceFlight(1.06);
        b.speed = keep;
      }
      if (this.goal >= 0) {
        for (const e of this.ps) {
          if (this.mode < 1) e.cheer += (e.team === this.goal ? 1 : -1) * DT;
          e.pose -= DT; e.strike -= DT; e.run *= 0.95; e.walling = false;
          e.vy -= 28 * DT; e.y = Math.max(0, e.y + e.vy * DT);
        }
      }
      this.wait -= DT;
      if (this.wait <= 0 && this.goal >= 0) {
        if (this.mode < 0 && isMatchWon(this.score[0], this.score[1])) this.over = true;
        else this.reset();
      }
      return;
    }
    const drill = this.mode > 0, count = this.activeCount();
    this.request[0] -= DT;
    this.request[1] -= DT;
    for (let h = 0; h < count; h++) {
      const inp = inputs[h];
      if (this.isBot(h) || !inp) continue;
      const tm = this.ps[h].team;
      if (inp.pass && !drill && this.carrier !== h && this.receiver !== h && this.passes < 2 && this.request[tm] <= 0) {
        this.request[tm] = 2.4;
        this.event('CALL!', h);
      }
    }
    if (this.abilities) for (let e = 0; e < count; e++) {
      tickAbility(this.ps[e]);
      // Remote players' abilities arrive as inputs too; their own device already did the movement part.
      if (!this.isBot(e) && inputs[e]?.ability) useAbility(this, e, inputs[e], !this.remote[e]);
    }
    for (let e = 0; e < count; e++) {
      if (this.remote[e]) continue;
      if (this.isBot(e)) {
        const o = this.bot(e);
        if (o.ability) useAbility(this, e, o, true);
        movePlayer(this.ps[e], o);
      } else {
        const inp = { ...emptyInput(), ...(inputs[e] || {}) };
        tryDive(this, e, inp);
        kickBuffer(this, e, inp);
        assistInput(this, e, inp);
        movePlayer(this.ps[e], inp, true);
      }
    }
    if (this.mode === 1) return;
    if (this.receiver >= 0) {
      const ri = this.receiver, inp = inputs[ri];
      if (!this.isBot(ri) && inp?.kick && this.passTime * (1 - b.t) <= (this.remote[ri] ? 0.32 : 0.26)) {
        this.queuedShot = { ...inp, pass: false };
        this.queuedBy = ri;
      }
      this.passStep();
      return;
    }
    if (this.carrier >= 0) {
      this.carryStep(inputs[this.carrier] || emptyInput());
      return;
    }
    if (this.loose) {
      this.looseInput = inputs;
      this.looseStep(count);
      return;
    }
    const prev = { x: b.x, y: b.y, z: b.z };
    this.advanceFlight(this.net ? 1.04 : 1);
    if (this.mode === 6) {
      const p = this.ps[0];
      if (p.feint && p.pose > 0 && Math.hypot(p.x - b.x, p.z - b.z, p.y + 1.1 - b.y) < 1.8) this.fakeTouch = true;
    }
    for (let t = 0; t < (this.mode === 0 ? 0 : count); t++) {
      if (this.remote[t] || !this.canTouch(t)) continue;
      const d = this.contact(t, prev);
      if (d > this.reachOf(t)) continue;
      this.applyHit(t, inputs[t] || emptyInput(), d);
      return;
    }
    if (b.t >= 1) {
      if (!drill) {
        // Online: give remote defenders a short grace so their hit claims can still land.
        if (this.net && b.t < 1.04) { this.pendingGoal = 1; return; }
        this.goalFor(b.team, this.passes ? 'COMBO' : 'SHOT');
        return;
      }
      const sold = this.mode === 6 && this.fakeTouch;
      this.score[+!sold]++;
      this.drillResult(sold, sold ? 'SOLD THE FAKE' : this.mode === 6 ? 'FAKE ON GOLD' : this.mode === 5 ? 'KICK ON GOLD' : 'MISSED');
      this.event(sold ? 'FAKE!' : 'RESET', 0);
    }
  }
}

// Where (and when) the ball will cross this player's depth, for the timing ring and assists.
export function intercept(m, slot) {
  const n = m.ps[slot], r = m.b;
  if (m.loose || m.wait > 0 || m.goal >= 0 || m.mode === 0 || m.mode === 1 || m.receiver >= 0 || m.carrier >= 0 || !m.eligible(n)) return;
  if (r.ph && r.t < PHANTOM_REVEAL && r.team !== n.team) return; // which ball is real? read it yourself
  const dir = r.team ? 1 : -1;
  let seconds = ((n.z - r.z) * dir) / r.speed;
  if (m.abilities) for (const q of m.ps) {
    // Account for the part of the path that runs through a rival Stasis Dome.
    if (q.kit !== 1 || q.abil <= 0 || q.team === r.team || Math.abs(r.x - q.domeX) > DOME_R + 3) continue;
    const lo = Math.max(Math.min(r.z, n.z), q.domeZ - DOME_R), hi = Math.min(Math.max(r.z, n.z), q.domeZ + DOME_R);
    if (hi > lo) seconds += ((hi - lo) / r.speed) * (1 / DOME_SLOW - 1);
  }
  if (seconds < 0 || seconds > 1.25) return;
  const t = clamp((n.z - r.sz) / (dir * 20 - r.sz || 0.001), r.t, 1);
  const { x, y } = m.predict(t);
  return { seconds, x, y, z: n.z, jump: y > n.y + 2.55 };
}

// Steering help for human players. It never moves an athlete on its own: it only corrects the
// sideways part of a stick that is already pushing toward the incoming ball's line, easing off as
// the player arrives so they stop on the line instead of overshooting.
export function assistInput(m, slot, inp) {
  const pull = ASSIST_PULL[m.assist[slot] ?? 1];
  if (!pull) return;
  if (Math.hypot(inp.x, inp.z) < 0.25) return; // stick idle: hands off
  const p = m.ps[slot];
  if (m.b.team === p.team || p.dive > 0) return;
  const hit = intercept(m, slot);
  if (!hit || hit.seconds > 1.1) return;
  // If a human teammate is better placed, let them take it.
  const mate = slot ^ 1;
  if (!m.isBot(mate) && m.mode < 0) {
    const mp = m.ps[mate];
    if (m.eligible(mp) && Math.abs(hit.x - mp.x) + 0.4 < Math.abs(hit.x - p.x) && mp.z * mp.side > p.z * p.side - 2) return;
  }
  const dx = hit.x - p.x;
  if (Math.abs(dx) > 6.5) return;
  if (inp.x * dx <= 0) return; // only help when already steering toward the ball's side
  const want = clamp(dx * 0.6, -1, 1);
  inp.x = clamp(inp.x + (want - inp.x) * pull, -1, 1);
}

// Where a dive would go right now (or null). Diving is deliberate: it's on the Slide/Dive button.
export function diveCue(m, slot) {
  const p = m.ps[slot];
  if (p.cd > 0 || p.dive > 0 || p.carry || p.y > 0.6 || m.mode === 6 || m.mode === 0 || m.mode === 1) return null;
  if (m.b.team === p.team) return null;
  const hit = intercept(m, slot);
  if (!hit || hit.seconds < 0.03 || hit.seconds > 0.5) return null;
  const reach = m.reachOf(slot);
  const dx = hit.x - p.x;
  const height = hit.y - (p.y + 1.1);
  const need = Math.hypot(dx, Math.max(0, height - 0.6));
  const limbs = p.kit === 1 && m.abilities ? LIMBS_DIVE : 1;
  if (need < reach * 0.6 || need > reach + 3.4 * limbs) return null;
  return { hit, dx, height, limbs };
}

// Pressing Dive (the slide button) as a shot comes in launches a full-stretch dive toward it.
export function tryDive(m, slot, inp) {
  if (!inp.slide) return false;
  const cue = diveCue(m, slot);
  if (!cue) return false;
  const p = m.ps[slot], { hit, dx, height, limbs } = cue;
  const time = Math.max(hit.seconds, 0.14);
  const travel = dx - Math.sign(dx) * 0.55;
  p.vx = clamp(travel / time, -18 * limbs, 18 * limbs);
  p.vy = clamp((height > 0.8 ? height / time + 14 * time : 3.2), 3, 11);
  p.vz *= 0.3;
  p.dive = Math.min(0.55, hit.seconds + 0.16);
  p.diveDir = Math.sign(dx) || 1;
  p.kickMax = p.dive;
  p.kick = p.dive;
  p.cd = p.dive + 0.08;
  p.pose = 0.29;
  p.feint = false;
  p.burst = 0;
  m.event('DIVE', slot);
  inp.slide = false;
  inp.kick = false;
  return true;
}

// A kick pressed a little early (ball arriving within KICK_BUFFER) stays live until contact,
// instead of whiffing and locking the player out on cooldown.
export function kickBuffer(m, slot, inp) {
  if (!inp.kick || m.carrier >= 0 || m.receiver >= 0 || m.loose) return;
  const p = m.ps[slot];
  if (p.cd > 0) return;
  const hit = intercept(m, slot);
  if (!hit || hit.seconds <= KICK_WINDOW - 0.04 || hit.seconds > KICK_BUFFER) return;
  if (Math.abs(hit.x - p.x) > m.reachOf(slot) + 2) return;
  inp.kickHold = hit.seconds + 0.07;
}

// HUD / input cues. 'poke' or 'slide' when slot can challenge the rival carrier right now.
export function tackleCue(m, slot) {
  if (m.mode >= 0 || m.carrier < 0 || m.wait > 0 || m.time < m.safeUntil) return null;
  const p = m.ps[slot], c = m.ps[m.carrier];
  if (c.team === p.team || p.stun > 0) return null;
  const d = Math.hypot(c.x - p.x, c.z - p.z);
  const bonus = m.isBot(slot) ? 0 : 1;
  if (d < POKE_REACH + 0.25 * bonus + 0.35) return 'poke';
  if (d < SLIDE_REACH + 0.3 * bonus + 1.2) return 'slide';
  return null;
}
// Distance from slot to a loose ball (Infinity when the ball is not loose).
export function looseDist(m, slot) {
  if (!m.loose) return Infinity;
  const p = m.ps[slot];
  return Math.hypot(m.b.x - p.x, m.b.z - p.z);
}

// ---------------------------------------------------------------- Abilities
export function tickAbility(p) {
  if (p.cool > 0) p.cool = Math.max(0, p.cool - DT);
  if (p.abil > -5) p.abil -= DT;
  if (p.armed > 0) p.armed = Math.max(0, p.armed - DT);
}

export function abilityReady(m, slot) {
  const p = m.ps[slot];
  return m.abilities && p.cool <= 0 && p.stun <= 0 && m.wait <= 0 && m.goal < 0 && !(p.kit === 2 && p.armed > 0);
}

// Fire slot's ability. `move` applies the movement part (Blink) to the athlete: the device that
// simulates the athlete does it, so a host skips it for remote players.
export function useAbility(m, slot, inp = emptyInput(), move = true) {
  if (!abilityReady(m, slot)) return false;
  const p = m.ps[slot], kit = KITS[p.kit];
  p.cool = kit.ability.cooldown;
  if (p.kit === 0) {
    p.abil = BLAZE_TIME;
    p.dash = 1; // a fresh juke to go with it
    m.event('BLAZE', slot);
  } else if (p.kit === 1) {
    p.abil = DOME_TIME;
    p.domeX = p.x;
    p.domeZ = p.z;
    m.event('DOME', slot);
  } else if (p.kit === 2) {
    p.armed = PHANTOM_ARM;
    m.event('ARMED', slot);
  } else {
    const fromX = p.x, fromZ = p.z;
    let dx = inp.x || 0, dz = inp.z || 0, dist = BLINK_DIST;
    if (Math.hypot(dx, dz) < 0.3) {
      // Stick centred: blink at whatever matters most right now.
      const c = m.carrier >= 0 && m.ps[m.carrier].team !== p.team ? m.ps[m.carrier] : null;
      const hit = intercept(m, slot);
      if (c) { dx = c.x - p.x; dz = c.z - p.z; dist = Math.min(dist, Math.hypot(dx, dz) - 0.9); }
      else if (m.loose) { dx = m.b.x - p.x; dz = m.b.z - p.z; dist = Math.min(dist, Math.hypot(dx, dz) - 0.4); }
      else if (hit) { dx = hit.x - p.x; dz = 0; dist = Math.min(dist, Math.abs(dx)); }
      else { dx = 0; dz = -p.side; }
    }
    const l = Math.hypot(dx, dz) || 1;
    dist = Math.max(0, dist);
    if (move) {
      p.x = clamp(p.x + (dx / l) * dist, -11.4, 11.4);
      p.z = clamp(p.z + (dz / l) * dist, -19.6, 19.6);
      p.vx = (dx / l) * 6;
      p.vz = (dz / l) * 6;
    }
    p.abil = BLINK_SNATCH;
    m.event('BLINK', slot, { x: fromX, z: fromZ });
  }
  return true;
}
