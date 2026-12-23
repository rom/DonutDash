// The bot plays every level. A level it cannot win on normal is a bug.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../web/js/sim/game.js';
import { botInput } from '../web/js/sim/ai.js';
import { LEVELS, newStats, levelUp, DIFFS, DIFF_IDS } from '../web/js/sim/data.js';

export function play(level, diff, stats, seed, max = 420) {
  const g = new Game({ level, diff, seed, players: [{ char: 'duo', stats }] });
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
