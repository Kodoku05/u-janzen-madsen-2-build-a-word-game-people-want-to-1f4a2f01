import { LOCKS } from './locks.js';
import { makeState, startGame, loadLock } from './state.js';
import { judgeGuess } from './check.js';

function atLock(index) {
  const state = makeState(1);
  startGame(state);
  state.lockIndex = index;
  loadLock(state);
  return state;
}

function fillAnswer(state, count = LOCKS[state.lockIndex].answer.length) {
  const answer = LOCKS[state.lockIndex].answer;
  for (let index = 0; index < count; index += 1) {
    const tile = state.tiles.find((item) => item.letter === answer[index] && !state.slots.includes(item.id));
    state.slots[index] = tile.id;
  }
}

export function stageScene(name) {
  if (name === 'start') return { ...makeState(1), screen: 'start', highScore: 2740 };
  if (name === 'cover') {
    const state = atLock(3);
    fillAnswer(state, 3);
    state.score = 340;
    state.streak = 3;
    state.bestStreak = 3;
    state.opened = 3;
    state.timeLeft = 19;
    state.attemptsLeft = 2;
    state.lastGuess = 'LAKE';
    state.feedback = judgeGuess(LOCKS[3], 'LAKE');
    state.message = state.feedback.message;
    return state;
  }
  if (name === 'unlock') {
    const state = atLock(3);
    fillAnswer(state);
    state.score = 526;
    state.streak = 4;
    state.bestStreak = 4;
    state.opened = 4;
    state.timeLeft = 23;
    state.feedback = { rhyme: true, meaning: true, word: 'SNAKE' };
    state.lastGuess = 'SNAKE';
    state.message = 'Perfect rhyme and meaning. CAKE unlocks.';
    state.phase = 'unlock';
    state.pointsPop = '+186';
    return state;
  }
  if (name === 'end') {
    const state = makeState(1);
    state.screen = 'results';
    state.score = 1820;
    state.opened = 8;
    state.bestStreak = 5;
    state.highScore = 1820;
    return state;
  }
  return null;
}
