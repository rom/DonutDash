// The bot plays every level. A level it cannot win on normal is a bug.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../web/js/sim/game.js';
import { botInput } from '../web/js/sim/ai.js';
import { LEVELS, newStats, levelUp, DIFFS, DIFF_IDS, CHARS, timeLimit } from '../web/js/sim/data.js';

export function play(level, diff, stats, seed, max = 420, char = 'duo') {
  const g = new Game({ level, diff, seed, players: [{ char, stats }] });
  while (g.state !== 'win' && g.state !== 'lose' && g.time < max) { g.step([botInput(g, g.players[0])]); g.events.length = 0; for (const p of g.players) assert.ok(Number.isFinite(p.x + p.y + p.z), `level ${level}: position is a number`); }
  return g;
}
// plausible() in internal/server/scores.go; a real run must stay far below it
const limit = (t, diff) => (60000 + t * 4000) * DIFFS[diff].score;
const statsAt = (n) => { let s = newStats(); for (let i = 1; i < n; i++) s = levelUp(s, i, 8000, true).stats; return s; };

test('there are 40 levels, a boss every fifth, the megaboss last', () => {
  assert.equal(LEVELS.length, 40);
  for (let i = 5; i <= 40; i += 5) assert.equal(LEVELS[i - 1].goal, 'boss', `level ${i}`);
  assert.equal(LEVELS[39].boss, 'lavaum');
});
test('normal gives at least four minutes, each easier difficulty at least one more', () => {
  for (const l of LEVELS.filter((l) => l.time)) { const [s, e, n, h] = ['supereasy', 'easy', 'normal', 'hard'].map((d) => timeLimit(l, d)); assert.ok(n >= 240, `normal: ${n}`); assert.ok(e >= n + 60, `easy: ${e}`); assert.ok(s >= e + 60, `super easy: ${s}`); assert.ok(h < n, `hard: ${h}`); }
  for (const l of LEVELS.filter((l) => l.goal === 'boss' || l.goal === 'race')) assert.equal(timeLimit(l, 'normal'), 0);
  const g = new Game({ level: 1, diff: 'easy', players: [{ char: 'duo' }] }); assert.equal(g.left, timeLimit(LEVELS[0], 'easy'));
});
test('every hero can win each kind of level', () => {
  for (const char of Object.keys(CHARS)) for (const n of [1, 2, 3, 5, 7, 8, 12]) assert.ok([1, 2, 3, 4].some((s) => play(n, 'normal', statsAt(n), 900 + n * 7 + s, 420, char).state === 'win'), `${char}: level ${n}`);
});
test('the pufferfish pricks those who bite and floats down', () => {
  const g = new Game({ level: 2, diff: 'normal', seed: 5, players: [{ char: 'puffer' }] }), p = g.players[0]; g.state = 'play'; g.monsters.length = 0; g.spawnMonster(); const m = g.monsters[0], hp = m.hp; m.x = p.x + 1; m.z = p.z; p.inv = 0; g.hurtPlayer(p, 5, m); assert.ok(m.hp < hp);
  const fall = (jump) => { p.y = 60; p.vy = 0; p.ground = false; for (let i = 0; i < 60; i++) g.stepPlayer(p, { mx: 0, mz: 0, jump }, 1 / 60); return 60 - p.y; }; assert.ok(fall(true) < fall(false) / 2);
});
for (const diff of process.env.ALL_DIFFS ? DIFF_IDS : (process.env.DIFFS || 'normal').split(',')) for (let n = 1; n <= 40; n++) {
  test(`${diff}: level ${n} (${LEVELS[n - 1].goal}) can be won`, () => {
    const log = [];
    for (let t = 0; t < (diff === 'insane' ? 12 : 6); t++) { const g = play(n, diff, statsAt(n), 5000 + n * 31 + t); log.push(`${g.state}/${g.result?.why || ''} t=${g.time.toFixed(0)} ${g.count}/${g.target} lives=${g.lives} boss=${g.boss ? Math.round((100 * g.boss.hp) / g.boss.hpMax) : '-'} place=${g.players[0].place} score=${g.score}`); if (g.state === 'win') { assert.ok(g.score < limit(g.time, diff) / 2, `the server would doubt this score: ${g.score} in ${g.time} s`); if (process.env.V) console.log(n, LEVELS[n - 1].goal, log.join(' | ')); return; } }
    assert.fail(log.join(' | '));
  });
}
test('two players can win together and never stand inside each other', () => {
  for (const n of [1, 5, 12]) {
    const g = new Game({ level: n, diff: 'easy', seed: 77 + n, players: [{ char: 'meg', stats: statsAt(n) }, { char: 'bob', stats: statsAt(n) }] }); let close = 0;
    while (g.state !== 'win' && g.state !== 'lose' && g.time < 420) { g.step(g.players.map((p) => botInput(g, p))); g.events.length = 0; const [a, b] = g.players; close = !a.dead && !b.dead && Math.hypot(a.x - b.x, a.z - b.z) < 0.6 && Math.abs(a.y - b.y) < 1 ? close + 1 : 0; assert.ok(close < 30, `level ${n}: half a second in the same spot`); }
    assert.equal(g.state, 'win', `level ${n}`);
  }
});
