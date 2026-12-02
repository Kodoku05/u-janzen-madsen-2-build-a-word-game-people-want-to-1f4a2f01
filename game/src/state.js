import { LOCKS } from './locks.js';
import { ROUND, SCORE } from './config.js';
import { judgeGuess } from './check.js';
import { seededRandom, shuffle } from './random.js';

export function makeState(seed = 1) {
  return { screen: 'start', phase: 'play', lockIndex: 0, score: 0, streak: 0, bestStreak: 0,
    opened: 0, attemptsLeft: ROUND.attempts, hints: 0, timeLeft: LOCKS[0].seconds,
    slots: [], lockedSlots: [], highlighted: [], tiles: [], feedback: null, lastGuess: '',
    message: '', reveal: '', pointsPop: '', muted: false, seed };
}

export function currentLock(state) { return LOCKS[state.lockIndex]; }

function makeTiles(state, lock) {
  const random = seededRandom(state.seed + state.lockIndex * 7919);
  const letters = [...lock.answer, ...lock.decoys];
  return shuffle(letters.map((letter, index) => ({ id: `${state.lockIndex}-${index}`, letter, decoy: index >= lock.answer.length })), random);
}

export function startGame(state) {
  state.screen = 'play';
  state.phase = 'play';
  state.lockIndex = 0;
  state.score = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.opened = 0;
  state.hints = 0;
  state.pointsPop = '';
  loadLock(state);
  return state;
}

export function loadLock(state) {
  const lock = currentLock(state);
  state.phase = 'play';
  state.attemptsLeft = ROUND.attempts;
  state.hints = 0;
  state.timeLeft = lock.seconds;
  state.slots = Array(lock.answer.length).fill(null);
  state.lockedSlots = [];
  state.highlighted = [];
  state.tiles = makeTiles(state, lock);
  state.feedback = null;
  state.lastGuess = '';
  state.message = '';
  state.reveal = '';
  state.pointsPop = '';
}

export function placedIds(state) { return new Set(state.slots.filter(Boolean)); }

export function putTile(state, tileId) {
  if (state.screen !== 'play' || state.phase !== 'play') return false;
  const tile = state.tiles.find((item) => item.id === tileId);
  if (!tile || placedIds(state).has(tileId)) return false;
  const index = state.slots.findIndex((item, slot) => !item && !state.lockedSlots.includes(slot));
  if (index < 0) return false;
  state.slots[index] = tile.id;
  state.message = '';
  return true;
}

export function returnTile(state, index) {
  if (state.phase !== 'play' || state.lockedSlots.includes(index) || !state.slots[index]) return false;
  state.slots[index] = null;
  return true;
}

export function typeLetter(state, letter) {
  const tile = state.tiles.find((item) => item.letter === letter.toUpperCase() && !placedIds(state).has(item.id));
  return tile ? putTile(state, tile.id) : false;
}

function failLock(state, reason) {
  state.phase = 'failed';
  state.streak = 0;
  state.reveal = currentLock(state).answer;
  state.message = reason || `The lock wanted ${state.reveal}.`;
  state.feedback = { rhyme: false, meaning: false, failed: true };
  return { type: 'lock-failed' };
}

export function submitGuess(state) {
  if (state.screen !== 'play' || state.phase !== 'play' || state.slots.some((id) => !id)) return null;
  const guess = state.slots.map((id) => state.tiles.find((tile) => tile.id === id).letter).join('');
  const result = judgeGuess(currentLock(state), guess);
  state.lastGuess = guess;
  state.feedback = result;
  state.message = result.message;
  if (result.rhyme && result.meaning) {
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const bonus = Math.min(SCORE.streakCap, state.streak * SCORE.streakStep);
    const points = SCORE.open + Math.floor(state.timeLeft) * SCORE.perSecond + bonus;
    state.score += points;
    state.opened += 1;
    state.phase = 'unlock';
    state.pointsPop = `+${points}`;
    return { type: 'lock-open', points };
  }
  state.attemptsLeft -= 1;
  if (state.attemptsLeft <= 0) return failLock(state, `The lock wanted ${currentLock(state).answer}.`);
  return { type: result.rhyme ? 'rhyme-pass' : 'guess-fail' };
}

export function buyHint(state) {
  if (state.screen !== 'play' || state.phase !== 'play' || state.hints >= ROUND.hintLimit) return false;
  state.score = Math.max(0, state.score - SCORE.hintCost);
  state.hints += 1;
  const lock = currentLock(state);
  if (state.hints === 1) {
    const first = state.tiles.find((tile) => tile.letter === lock.answer[0]);
    state.slots[0] = first.id;
    state.lockedSlots = [0];
    state.message = `First letter revealed: ${lock.answer[0]}.`;
  } else {
    state.highlighted = Array.from({ length: lock.ending.length }, (_, index) => lock.answer.length - lock.ending.length + index);
    state.message = `Rhyme ending revealed: ${lock.ending}.`;
  }
  return true;
}

export function tick(state, seconds = 1) {
  if (state.screen !== 'play' || state.phase !== 'play') return null;
  state.timeLeft = Math.max(0, state.timeLeft - seconds);
  return state.timeLeft <= 0 ? failLock(state, `Time ran out. The lock wanted ${currentLock(state).answer}.`) : null;
}

export function advance(state) {
  if (state.phase !== 'unlock' && state.phase !== 'failed') return false;
  if (state.lockIndex === LOCKS.length - 1) {
    state.screen = 'results';
    state.phase = 'done';
    return true;
  }
  state.lockIndex += 1;
  loadLock(state);
  return true;
}

export function gradeFor(opened) {
  if (opened === 10) return 'Master Rhymester';
  if (opened >= 8) return 'Rhyme Smith';
  if (opened >= 6) return 'Word Turner';
  if (opened >= 4) return 'Lock Picker';
  return 'Apprentice';
}
