import { Match, emptyInput, intercept, DT } from '../src/sim/match.js';
let events = {};
function run(ctrl, level, assist, humanAI, maxT = 600) {
  const m = new Match(-1, level, { ctrl, assist });
  m.event = (k) => (events[k] = (events[k] || 0) + 1);
  let steps = 0;
  while (!m.over && m.time < maxT) {
    const inputs = [0,1,2,3].map(i => ctrl[i] === 'human' ? humanAI(m, i) : null);
    m.step(inputs); steps++;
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
    if (Math.abs(h.seconds - 0.05 - (Math.random()*0.12 - 0.06)) < DT) inp.kick = true;
  }
  inp.z = Math.max(-1, Math.min(1, (16 * p.side - p.z)));
  return inp;
}
for (const lvl of [0,1,2,3]) {
  events = {};
  const m = run(['bot','bot','bot','bot'], lvl, [1,1,1,1], null);
  console.log('bots lvl', lvl, 'score', m.score, 'time', m.time.toFixed(0), 'over', m.over);
}
for (const assist of [0,1,2]) {
  let saves=0, goalsAgainst=0, dives=0;
  for (let k=0;k<5;k++){ events={}; const m = run(['human','bot','bot','bot'], 1, [assist,1,1,1], human); saves+=m.stats[0].saves; dives+=m.stats[0].dives; goalsAgainst+=m.score[1]; }
  console.log('assist', assist, 'human saves', saves, 'dives', dives, 'goals against', goalsAgainst);
}
console.log(events);
