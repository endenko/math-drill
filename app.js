import {
  STORAGE_KEY, LEVELS, makeRng, generateProblem, checkAnswer, formatProblemAnswer,
  formatTime, recordResult, bestFor, computeScore, validateLevel, loadState,
} from './js/utils.js';

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { best: {}, games: {}, last: null };
    const parsed = loadState(raw);
    return parsed;
  } catch {
    return { best: {}, games: {}, last: null };
  }
}

let state = load();
let phase = 'level'; // 'level' | 'drill' | 'result'
let level = 'easy';
let session = null; // { questions, index, streak, bestStreak, correct, startedAt, elapsedMs }
let timerId = null;

const TIME_LIMIT = 60_000;
const TOTAL_QUESTIONS = 10;

const $ = (id) => document.getElementById(id);
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ...state }));
  } catch { /* silent */ }
}

function show(id) {
  ['screenLevel', 'screenDrill', 'screenResult'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
}

function levelEmoji(lv) {
  return lv === 'easy' ? '🌱' : lv === 'medium' ? '⚡' : '🔥';
}
function levelName(lv) {
  return lv === 'easy' ? 'Dễ' : lv === 'medium' ? 'Trung bình' : 'Khó';
}
function levelLabel(lv) {
  return `${levelEmoji(lv)} ${levelName(lv)}`;
}

// ---------- level select ----------
function renderLevelScreen() {
  show('screenLevel');
  $('bestEasy').textContent = bestFor(state, 'easy') ? `🏆 Kỷ lục: ${bestFor(state, 'easy')}%` : 'Chưa chơi';
  $('bestMedium').textContent = bestFor(state, 'medium') ? `🏆 Kỷ lục: ${bestFor(state, 'medium')}%` : 'Chưa chơi';
  $('bestHard').textContent = bestFor(state, 'hard') ? `🏆 Kỷ lục: ${bestFor(state, 'hard')}%` : 'Chưa chơi';
  const allBest = Object.values(state.best);
  $('chipBest').textContent = allBest.length ? `🏆 Kỷ lục: ${Math.max(...allBest)}%` : '🏆 Kỷ lục: —%';
  phase = 'level';
}

// ---------- drill ----------
function startDrill(lv) {
  level = validateLevel(lv);
  session = {
    questions: Array.from({ length: TOTAL_QUESTIONS }, () => generateProblem(level, Math.random)),
    index: 0,
    streak: 0,
    bestStreak: 0,
    correct: 0,
    startedAt: Date.now(),
    elapsedMs: 0,
    answered: false,
  };
  phase = 'drill';
  show('screenDrill');
  $('drillLevelTag').textContent = levelLabel(level);
  startTimer();
  renderProblem();
}

function currentQuestion() {
  return session && session.questions[session.index];
}

function renderProblem() {
  const q = currentQuestion();
  if (!q) return;
  session.answered = false;
  $('drillProgress').textContent = `${session.index + 1} / ${session.questions.length}`;
  $('problemCount').textContent = `Câu ${session.index + 1}`;
  $('problemStreak').textContent = `🔥 ${session.streak} chuỗi`;
  $('problemText').textContent = q.expr;
  $('answerInput').value = '';
  $('answerInput').disabled = false;
  $('answerInput').classList.remove('is-correct', 'is-wrong');
  $('answerFeedback').textContent = '';
  $('answerFeedback').className = 'answer-feedback';
  $('btnSubmit').disabled = false;
  $('answerInput').focus();
}

function startTimer() {
  if (timerId) clearInterval(timerId);
  const endAt = Date.now() + TIME_LIMIT;
  timerId = setInterval(() => {
    const remaining = Math.max(0, endAt - Date.now());
    const pct = Math.round((remaining / TIME_LIMIT) * 100);
    $('timerFill').style.width = `${Math.max(0, pct)}%`;
    $('timerFill').classList.toggle('low', pct <= 25);
    $('timerText').textContent = formatTime(remaining);
    if (remaining <= 0) {
      finishDrill('time');
    }
  }, 250);
}

function finishDrill(reason) {
  if (timerId) { clearInterval(timerId); timerId = null; }
  if (!session) return;
  session.elapsedMs = Date.now() - session.startedAt;
  phase = 'result';
  const total = session.questions.length;
  const correct = session.correct;
  const pct = computeScore(correct, total);
  state = recordResult(state, level, { correct, total, timeMs: session.elapsedMs });
  save();

  show('screenResult');
  $('resultEmoji').textContent = reason === 'time' ? '⏰' : pct >= 80 ? '🏆' : pct >= 50 ? '💪' : '🔥';
  $('resultKicker').textContent = `${levelEmoji(level)} Phiên ${levelName(level)}`;
  $('resultScore').textContent = `${correct}/${total}`;
  $('resultSub').textContent = reason === 'time'
    ? 'Hết thời gian! Kỷ lục còn lại là kia thôi.'
    : `Độ chính xác: ${pct}%`;

  $('resultStats').innerHTML = `
    <span>✅ Đúng <b>${correct}/${total}</b></span>
    <span>🔥 Chuỗi dài nhất <b>${session.bestStreak}</b></span>
    <span>⏱ Thời gian <b>${formatTime(session.elapsedMs)}</b></span>
    <span>🏆 Kỷ lục <b>${bestFor(state, level)}%</b></span>
  `;

  if (reason === 'time' && session.index < session.questions.length) {
    // time ran out mid-set; advance a visual marker
    $('resultKicker').textContent = `⏰ Hết giờ tại câu ${session.index + 1}`;
  }
}

function answer(input) {
  if (phase !== 'drill' || !session || session.answered) return;
  const q = currentQuestion();
  if (!q) return;
  const isCorrect = checkAnswer(q, input);
  session.answered = true;

  const inputEl = $('answerInput');
  if (isCorrect) {
    session.correct++;
    session.streak++;
    session.bestStreak = Math.max(session.bestStreak, session.streak);
    inputEl.classList.add('is-correct');
    $('answerFeedback').textContent = `✅ Đúng! Đáp án: ${formatProblemAnswer(q)}`;
    $('answerFeedback').className = 'answer-feedback ok';
  } else {
    session.streak = 0;
    inputEl.classList.add('is-wrong');
    $('answerFeedback').textContent = `❌ Sai — đáp án là ${formatProblemAnswer(q)}`;
    $('answerFeedback').className = 'answer-feedback bad';
  }
  inputEl.disabled = true;
  $('btnSubmit').disabled = true;

  const next = () => {
    session.index++;
    if (session.index >= session.questions.length) {
      finishDrill('complete');
      return;
    }
    renderProblem();
  };
  setTimeout(next, 800);
}

function backToLevel() {
  if (timerId) { clearInterval(timerId); timerId = null; }
  phase = 'level';
  session = null;
  renderLevelScreen();
}

// ---------- init ----------
function init() {
  renderLevelScreen();

  // level cards
  document.querySelectorAll('.level-card').forEach((card) => {
    card.addEventListener('click', () => startDrill(card.dataset.level));
  });

  // answer form (Enter = submit)
  $('answerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    answer($('answerInput').value);
  });

  // back buttons
  $('btnBack').addEventListener('click', backToLevel);
  $('btnLevel').addEventListener('click', backToLevel);
  $('btnRetry').addEventListener('click', () => startDrill(level));

  // keyboard
  document.addEventListener('keydown', (e) => {
    const editing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (e.key === 'Escape') {
      if (phase !== 'level') backToLevel();
      e.preventDefault();
      return;
    }
    if (editing) return;
    if (phase === 'level') {
      if (e.key === '1') startDrill('easy');
      else if (e.key === '2') startDrill('medium');
      else if (e.key === '3') startDrill('hard');
    }
  });
}

window.DRILL = {
  get state() { return state; },
  _debug() {
    const q = currentQuestion();
    return {
      phase,
      level,
      session: session && { index: session.index, correct: session.correct, streak: session.streak, total: session.questions.length },
      currentAnswer: q ? (q.kind === 'fraction' ? `${q.answer.num}/${q.answer.den}` : String(q.answer)) : null,
    };
  },
};

init();
