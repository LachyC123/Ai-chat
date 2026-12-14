import { Match, emptyInput, intercept, DT, useAbility } from '../src/sim/match.js';
let events = {}, finishes = {}, looseMax = 0, failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.log('FAIL:', msg); } };
function run(ctrl, level, assist, humanAI, maxT = 600) {
  const m = new Match(-1, level, { ctrl, assist });
  m.event = (k) => {
    events[k] = (events[k] || 0) + 1;
    if (k === 'GOAL!') finishes[m.finish] = (finishes[m.finish] || 0) + 1;
  };
  let steps = 0, looseFor = 0;
  while (!m.over && m.time < maxT) {
    const inputs = [0,1,2,3].map(i => ctrl[i] === 'human' ? humanAI(m, i) : null);
    m.step(inputs); steps++;
    looseFor = m.loose ? looseFor + DT : 0;
    looseMax = Math.max(looseMax, looseFor);
    for (const p of m.ps) check(Math.abs(p.x) <= 11.4 && Math.abs(p.z) <= 19.6, 'player out of court');
    if (m.carrier < 0 && m.receiver < 0 && !m.loose && m.wait <= 0) check(Math.abs(m.b.x) < 11.6, 'ball flight outside walls x=' + m.b.x.toFixed(2));
  }
  return m;
}
// A simple "human" that stands at the intercept x with some reaction noise and presses kick at a random-ish moment.
function human(m, i) {
  const inp = emptyInput();
  const p = m.ps[i];
  const h = intercept(m, i);
  if (h) {
    // human imprecision: only moves halfway with 150ms reaction
    if (h.seconds < 0.9) inp.x = Math.max(-1, Math.min(1, (h.x - p.x) * 0.25));
    // Kick around the arrival (sometimes early, which the buffer should rescue); dive at balls out of reach.
    if (Math.abs(h.seconds - 0.05 - (Math.random()*0.3 - 0.06)) < DT) {
      if (Math.abs(h.x - p.x) > m.reachOf(i)) inp.slide = true; else inp.kick = true;
    }
  }
  inp.z = Math.max(-1, Math.min(1, (16 * p.side - p.z)));
  return inp;
}
for (const lvl of [0,1,2,3]) {
  events = {};
  finishes = {};
  const m = run(['bot','bot','bot','bot'], lvl, [1,1,1,1], null, 1500);
  console.log('bots lvl', lvl, 'score', m.score, 'time', m.time.toFixed(0), 'over', m.over, 'goals by', JSON.stringify(finishes),
    'tackles', (events['TACKLE!'] || 0) + '/' + (events['POKE!'] || 0), 'jukes', events['JUKE!'] || 0, 'fumbles', events['FUMBLE!'] || 0, 'recoveries', events['RECOVER!'] || 0);
  check(m.over, 'bot match at level ' + lvl + ' did not finish');
}
for (const assist of [0,1,2]) {
  let saves=0, goalsAgainst=0, dives=0;
  for (let k=0;k<5;k++){ events={}; const m = run(['human','bot','bot','bot'], 1, [assist,1,1,1], human); saves+=m.stats[0].saves; dives+=m.stats[0].dives; goalsAgainst+=m.score[1]; }
  console.log('assist', assist, 'human saves', saves, 'dives', dives, 'goals against', goalsAgainst);
}
console.log(events);

// Possession scenarios: a greedy human carrier gets knocked off the ball; a pressing human wins it back;
// a juking carrier dodges at least one challenge.
const clampv = (v) => Math.max(-1, Math.min(1, v));
function greedy(m, i, juke) {
  const inp = emptyInput(), p = m.ps[i];
  if (m.carrier === i) {
    inp.z = -p.side;
    const near = m.ps.find((q) => q.team !== p.team && Math.hypot(q.x - p.x, q.z - p.z) < 2.2);
    if (juke && near && p.dash) { inp.dash = true; inp.x = near.x > p.x ? -1 : 1; }
    if (m.hold < 0.15) inp.kick = true;
    return inp;
  }
  if (m.loose) { inp.x = clampv(m.b.x - p.x); inp.z = clampv(m.b.z - p.z); return inp; }
  if (m.carrier >= 0 && m.ps[m.carrier].team !== p.team) {
    const c = m.ps[m.carrier], d = Math.hypot(c.x - p.x, c.z - p.z);
    inp.x = clampv(c.x - p.x); inp.z = clampv(c.z - p.z); inp.sprint = true;
    if (d < 1.4 && Math.random() < 0.1) inp.kick = true;
    return inp;
  }
  const h = intercept(m, i);
  if (h && h.seconds < 0.9) inp.x = clampv((h.x - p.x) * 0.4);
  if (h && m.b.speed < 26 && h.seconds < 0.3) inp.catch = true;
  inp.z = clampv((i % 2 ? 7 : 16) * p.side - p.z);
  return inp;
}
for (const juke of [false, true]) {
  events = {};
  const m = run(['human', 'human', 'bot', 'bot'], 2, [1, 1, 1, 1], (mm, i) => greedy(mm, i, juke), 240);
  const knocked = (events['TACKLE!'] || 0) + (events['POKE!'] || 0);
  console.log(juke ? 'juking' : 'greedy', 'carrier: knocks', knocked, 'jukes', events['JUKE!'] || 0, 'recoveries', events['RECOVER!'] || 0, 'score', m.score);
  check(knocked > 0, 'nobody was ever tackled');
  check((events['RECOVER!'] || 0) > 0, 'loose balls were never recovered');
  if (juke) check((events['JUKE!'] || 0) > 0, 'jukes never beat a challenge');
}
// Save assist must never move a player who isn't touching the stick.
for (const level of [1, 2]) {
  const m = new Match(-1, 1, { ctrl: ['human', 'bot', 'bot', 'bot'], assist: [level, 1, 1, 1] });
  m.wait = 0;
  m.ps[0].x = -4;
  m.b.x = 4; m.b.y = 1.2; m.b.z = 0;
  m.launch(1, 4, 1.2, false, 14, 0);
  for (let k = 0; k < 90; k++) m.step([emptyInput(), null, null, null]);
  check(Math.abs(m.ps[0].x + 4) < 1e-6, 'assist level ' + level + ' moved an idle player by ' + (m.ps[0].x + 4).toFixed(2));
}
// Athlete kits: every ability does its job.
{
  const fresh = (bodies) => { const m = new Match(-1, 1, { ctrl: ['human', 'human', 'human', 'human'], remote: [false, true, true, true], bodies }); m.wait = 0; m.ps.forEach((p) => (p.cool = 0)); return m; };
  { // Kai: Blaze Run carrier shrugs off a slide tackle
    const m = fresh([0, 1, 2, 3]), ev = []; m.event = (e) => ev.push(e);
    const me = m.ps[0], d = m.ps[2]; me.x = 0; me.z = 2; d.x = 0.3; d.z = 0.6; m.take(0, 'CATCH!'); m.safeUntil = 0;
    check(useAbility(m, 0), 'Blaze Run did not fire');
    d.slide = 0.3;
    m.step([emptyInput(), null, null, null]);
    check(ev.includes('BOUNCED!') && m.carrier === 0 && d.stun > 0, 'Blaze Run carrier lost the ball to a slide');
    check(!useAbility(m, 0), 'ability fired again during its cooldown');
  }
  { // Mimi: Blink to the carrier snatches the ball even through possession protection
    const m = fresh([3, 1, 0, 2]), ev = []; m.event = (e) => ev.push(e);
    const me = m.ps[0], c = m.ps[2]; me.x = -4; me.z = 3; c.x = 1; c.z = 0; m.take(2, 'CATCH!'); m.safeUntil = m.time + 5;
    useAbility(m, 0, emptyInput());
    m.step([emptyInput(), null, null, null]);
    check(ev.includes('SNATCH!') && m.carrier === 0, 'Blink did not snatch the ball');
  }
  { // Zuri: Stasis Dome slows a rival shot and the timing ring knows it
    const m = fresh([1, 0, 2, 3]), z = m.ps[0]; z.x = 0; z.z = 14;
    m.b.x = 0; m.b.y = 1.2; m.b.z = 0; m.launch(1, 0, 1.2, false, 30, 0);
    const before = intercept(m, 0).seconds; useAbility(m, 0); const after = intercept(m, 0).seconds;
    let steps = 0; while (m.b.z < 14 && steps < 2000) { m.step([emptyInput(), null, null, null]); steps++; }
    console.log('dome: ring', before.toFixed(2), '->', after.toFixed(2), 's, ball reached Zuri after', (steps * DT).toFixed(2), 's');
    check(after > before + 0.15, 'Stasis Dome did not slow the shot');
    check(Math.abs(steps * DT - after) < 0.08, 'timing ring disagrees with the slowed ball');
  }
  { // Rocco: Phantom Shot hides the ring from rivals until the reveal
    const m = fresh([2, 0, 1, 3]), ev = []; m.event = (e) => ev.push(e);
    const r = m.ps[0]; r.x = 0; r.z = 2; m.take(0, 'CATCH!'); useAbility(m, 0);
    m.ps[2].x = 0; m.ps[2].z = -16;
    m.step([{ ...emptyInput(), kick: true, x: 0.6 }, null, null, null]);
    check(ev.includes('PHANTOM!') && intercept(m, 2) === undefined, 'Phantom Shot did not hide the real ball');
    let steps = 0; while (m.b.ph && steps < 1000) { m.step([emptyInput(), null, null, null]); steps++; }
    check(ev.includes('REVEAL') && !!intercept(m, 2), 'Phantom Shot never revealed');
  }
  { // Abilities stay off in training drills
    const m = new Match(2, 1, {}); m.ps[0].cool = 0;
    check(!useAbility(m, 0), 'ability fired in a drill');
  }
}
console.log('longest loose ball', looseMax.toFixed(2) + 's');
check(looseMax < 12, 'a loose ball went unclaimed for too long');
console.log(failures ? failures + ' FAILURES' : 'PASS');
process.exit(failures ? 1 : 0);
