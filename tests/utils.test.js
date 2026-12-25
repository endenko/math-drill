import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeRng, randInt, gcd, reduceFraction,
  generateProblem, checkAnswer, formatFraction, formatProblemAnswer,
  formatTime, recordResult, bestFor, computeScore, validateLevel, loadState, LEVELS,
} from '../js/utils.js';

test('makeRng: deterministic, different seeds differ', () => {
  assert.equal(makeRng(42)(), makeRng(42)());
  assert.notEqual(makeRng(1)(), makeRng(2)());
});

test('randInt: bounded', () => {
  const rng = makeRng(7);
  for (let i = 0; i < 50; i++) {
    const n = randInt(3, 9, rng);
    assert.ok(n >= 3 && n <= 9);
  }
});

test('gcd + reduceFraction', () => {
  assert.equal(gcd(12, 8), 4);
  assert.deepEqual(reduceFraction(6, 8), { num: 3, den: 4 });
  assert.deepEqual(reduceFraction(4, 2), { num: 2, den: 1 });
  assert.deepEqual(reduceFraction(0, 5), { num: 0, den: 1 });
  assert.deepEqual(reduceFraction(5, 0), { num: 0, den: 1 });
});

test('generateProblem: easy → integer answer in range', () => {
  const rng = makeRng(1);
  for (let i = 0; i < 20; i++) {
    const p = generateProblem('easy', rng);
    assert.equal(p.kind, 'integer');
    assert.equal(typeof p.answer, 'number');
    assert.ok(Number.isFinite(p.answer));
    assert.ok(p.expr.includes('= ?'));
    assert.equal(p.level, 'easy');
  }
});

test('generateProblem: medium → integer answer', () => {
  const rng = makeRng(2);
  for (let i = 0; i < 20; i++) {
    const p = generateProblem('medium', rng);
    assert.equal(p.kind, 'integer');
    assert.equal(typeof p.answer, 'number');
    assert.ok(Number.isFinite(p.answer));
  }
});

test('generateProblem: hard → fraction (reduced) or integer percent', () => {
  const rng = makeRng(3);
  let sawFraction = false;
  for (let i = 0; i < 30; i++) {
    const p = generateProblem('hard', rng);
    if (p.kind === 'fraction') {
      sawFraction = true;
      const { num, den } = p.answer;
      assert.equal(gcd(Math.abs(num), den), 1); // already reduced
      assert.ok(den > 0);
    } else {
      assert.equal(p.kind, 'integer');
      assert.equal(typeof p.answer, 'number');
    }
  }
  assert.ok(sawFraction, 'expected at least one fraction problem');
});

test('generateProblem: throws on invalid level', () => {
  assert.throws(() => generateProblem('nightmare', makeRng(1)));
});

test('checkAnswer: integer, fraction, equivalent fraction, decimal, empty, wrong', () => {
  const intProblem = { kind: 'integer', expr: '2+2', answer: 4, level: 'easy' };
  assert.equal(checkAnswer(intProblem, '4'), true);
  assert.equal(checkAnswer(intProblem, ' 4 '), true);
  assert.equal(checkAnswer(intProblem, '4.0'), true);
  assert.equal(checkAnswer(intProblem, '5'), false);
  assert.equal(checkAnswer(intProblem, ''), false);
  assert.equal(checkAnswer(intProblem, 'abc'), false);

  const fracProblem = { kind: 'fraction', expr: '1/2+1/2', answer: { num: 1, den: 1 }, level: 'hard' };
  assert.equal(checkAnswer(fracProblem, '1'), true); // 1 == 1/1
  assert.equal(checkAnswer(fracProblem, '1.0'), true);
  assert.equal(checkAnswer(fracProblem, '1/1'), true);
  assert.equal(checkAnswer(fracProblem, '2/2'), true); // equivalent form
  assert.equal(checkAnswer(fracProblem, '0.5'), false);

  const fracProblem2 = { kind: 'fraction', expr: 'a/b', answer: { num: 3, den: 4 }, level: 'hard' };
  assert.equal(checkAnswer(fracProblem2, '3/4'), true);
  assert.equal(checkAnswer(fracProblem2, '6/8'), true); // equivalent
  assert.equal(checkAnswer(fracProblem2, '0.75'), true);
  assert.equal(checkAnswer(fracProblem2, '1/2'), false);
});

test('formatFraction / formatProblemAnswer', () => {
  assert.equal(formatFraction({ num: 3, den: 4 }), '3/4');
  assert.equal(formatFraction({ num: 2, den: 1 }), '2');
  assert.equal(formatProblemAnswer({ kind: 'fraction', answer: { num: 3, den: 4 } }), '3/4');
  assert.equal(formatProblemAnswer({ kind: 'integer', answer: 42 }), '42');
});

test('formatTime: m:ss', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(61000), '1:01');
  assert.equal(formatTime(-5000), '0:00');
});

test('recordResult: keeps best higher, increments games, sets last', () => {
  const s1 = { best: { easy: 70 }, games: { easy: 2 }, last: null };
  const out = recordResult(s1, 'easy', { correct: 8, total: 10, timeMs: 30000 });
  assert.equal(out.best.easy, 80); // 80 > 70
  assert.equal(out.games.easy, 3);
  assert.equal(out.last.level, 'easy');
  assert.equal(out.last.pct, 80);
  const out2 = recordResult(out, 'easy', { correct: 5, total: 10, timeMs: 20000 });
  assert.equal(out2.best.easy, 80); // keeps best
  assert.equal(out2.games.easy, 4);
  assert.equal(out2.last.pct, 50);
});

test('bestFor / computeScore / validateLevel', () => {
  const s = { best: { easy: 60 }, games: {}, last: null };
  assert.equal(bestFor(s, 'easy'), 60);
  assert.equal(bestFor(s, 'hard'), 0);
  assert.equal(computeScore(3, 4), 75);
  assert.equal(computeScore(1, 0), 0);
  assert.equal(validateLevel('medium'), 'medium');
  assert.equal(validateLevel('zzz'), 'easy');
});

test('loadState: garbage-safe, valid kept, junk dropped', () => {
  assert.deepEqual(loadState(null), { best: {}, games: {}, last: null });
  assert.deepEqual(loadState('not json'), { best: {}, games: {}, last: null });
  const raw = JSON.stringify({
    best: { easy: 80, unknown: 999, medium: 'bad' },
    games: { easy: 3, hard: -1, nightmare: 2 },
    last: { level: 'easy', pct: 80, timeMs: 12000, correct: 8, total: 10 },
  });
  const s = loadState(raw);
  assert.equal(s.best.easy, 80);
  assert.equal(s.best.unknown, undefined);
  assert.equal(s.best.medium, undefined);
  assert.equal(s.games.easy, 3);
  assert.equal(s.games.hard, undefined); // negative
  assert.equal(s.games.nightmare, undefined); // invalid level
  assert.deepEqual(s.last, { level: 'easy', pct: 80, timeMs: 12000, correct: 8, total: 10 });
});

test('LEVELS: easy/medium/hard', () => {
  assert.deepEqual(LEVELS, ['easy', 'medium', 'hard']);
});
