// MathDrill — pure helper functions (ES modules, testable with node --test)
export const STORAGE_KEY = 'math-drill:state:v1';
export const LEVELS = ['easy', 'medium', 'hard'];

// Deterministic seeded RNG (mulberry32)
export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randInt(min, max, rng = Math.random) {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function gcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { [a, b] = [b, a % b]; }
  return a;
}

export function reduceFraction(num, den) {
  if (!Number.isInteger(num) || !Number.isInteger(den) || den === 0) return { num: 0, den: 1 };
  const g = gcd(Math.abs(num), den);
  return { num: Math.sign(num) * Math.abs(num) / g, den: den / g };
}

// ------- problem generator -------
// Returns { kind: 'integer'|'fraction', expr, answer, level }
// answer: integer for 'integer', { num, den } reduced for 'fraction'
export function generateProblem(level, rng = Math.random) {
  if (!LEVELS.includes(level)) throw new Error('Invalid level: ' + level);
  if (level === 'easy') {
    const op = ['add', 'sub', 'mul'][Math.floor(rng() * 3)];
    const a = 2 + Math.floor(rng() * 18); // 2-19
    const b = 2 + Math.floor(rng() * 18);
    if (op === 'add') return { kind: 'integer', expr: `${a} + ${b} = ?`, answer: a + b, level };
    if (op === 'sub') {
      const hi = Math.max(a, b); const lo = Math.min(a, b);
      return { kind: 'integer', expr: `${hi} - ${lo} = ?`, answer: hi - lo, level };
    }
    return { kind: 'integer', expr: `${a} × ${b} = ?`, answer: a * b, level };
  }
  if (level === 'medium') {
    if (rng() < 0.5) {
      // mul / division
      const a = 2 + Math.floor(rng() * 11); // 2-12
      const b = 2 + Math.floor(rng() * 9);  // 2-10
      const c = a * b;
      if (rng() < 0.5) return { kind: 'integer', expr: `${a} × ${b} = ?`, answer: c, level };
      return { kind: 'integer', expr: `${c} ÷ ${b} = ?`, answer: a, level };
    }
    // percentage: construct num so answer is integer
    const answer = 1 + Math.floor(rng() * 50);
    const pct = [5, 10, 20, 25, 50][Math.floor(rng() * 5)];
    const num = answer * 100 / pct;
    return { kind: 'integer', expr: `${pct}% của ${num} = ?`, answer, level };
  }
  // hard
  if (rng() < 0.5) {
    // fraction addition with same denominator
    const den = 2 + Math.floor(rng() * 8); // 2-9
    const b = 1 + Math.floor(rng() * (den - 1));
    const b2 = 1 + Math.floor(rng() * (den - 1));
    const num = b + b2;
    const { num: rn, den: rd } = reduceFraction(num, den);
    return { kind: 'fraction', expr: `${b}/${den} + ${b2}/${den} = ?`, answer: { num: rn, den: rd }, level };
  }
  // harder percent (bigger numbers, still integer answer)
  const answer = 1 + Math.floor(rng() * 50);
  const pct = [20, 25, 50, 75][Math.floor(rng() * 4)];
  const num = answer * 100 / pct;
  return { kind: 'integer', expr: `${pct}% của ${num} = ?`, answer, level };
}

export function formatFraction(answer) {
  if (answer == null) return '';
  const { num, den } = answer;
  if (den === 1) return String(num);
  return `${num}/${den}`;
}

// ------- answer checking -------
export function checkAnswer(problem, input) {
  const s = String(input || '').trim().replace(',', '.').replace(/\s+/g, '');
  if (!s) return false;
  if (problem.kind === 'fraction') {
    const m = s.match(/^(-?\d+)\/(\d+)$/);
    if (m) {
      const n = Number(m[1]); const d = Number(m[2]);
      if (d === 0) return false;
      return n / d === problem.answer.num / problem.answer.den;
    }
    const num = Number(s);
    if (Number.isFinite(num)) return Math.abs(num - problem.answer.num / problem.answer.den) < 1e-9;
    return false;
  }
  const num = Number(s);
  if (!Number.isFinite(num)) return false;
  return Math.abs(num - problem.answer) < 1e-9;
}

export function formatProblemAnswer(problem) {
  if (problem.kind === 'fraction') return formatFraction(problem.answer);
  return String(problem.answer);
}

// ------- time formatting -------
export function formatTime(ms) {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ------- results / persistence -------
export function recordResult(state, level, { correct, total, timeMs }) {
  if (!LEVELS.includes(level)) throw new Error('Invalid level: ' + level);
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const prevBest = Number.isFinite(state.best[level]) ? state.best[level] : 0;
  return {
    best: { ...state.best, [level]: Math.max(prevBest, pct) },
    games: { ...state.games, [level]: (state.games[level] || 0) + 1 },
    last: { level, pct, timeMs: Math.max(0, Math.floor(timeMs || 0)), correct, total },
  };
}

export function bestFor(state, level) {
  return Number.isFinite(state.best[level]) ? state.best[level] : 0;
}

export function computeScore(correct, total) {
  if (!total || total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

export function validateLevel(level) {
  return LEVELS.includes(level) ? level : 'easy';
}

export function loadState(raw) {
  const empty = { best: {}, games: {}, last: null };
  try {
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    const best = {};
    if (parsed.best && typeof parsed.best === 'object') {
      for (const [k, v] of Object.entries(parsed.best)) {
        const n = Number(v);
        if (LEVELS.includes(k) && Number.isFinite(n) && n >= 0 && n <= 100) best[k] = n;
      }
    }
    const games = {};
    if (parsed.games && typeof parsed.games === 'object') {
      for (const [k, v] of Object.entries(parsed.games)) {
        const n = Number(v);
        if (LEVELS.includes(k) && Number.isInteger(n) && n >= 0) games[k] = n;
      }
    }
    const last = (parsed.last && typeof parsed.last === 'object' && LEVELS.includes(parsed.last.level))
      ? { level: parsed.last.level, pct: Number(parsed.last.pct) || 0, timeMs: Number(parsed.last.timeMs) || 0, correct: Number(parsed.last.correct) || 0, total: Number(parsed.last.total) || 0 }
      : null;
    return { best, games, last };
  } catch {
    return empty;
  }
}
