import { bindInput, performAction, selfTestInputAction } from './input.js';
import { LOCKS } from './locks.js';
import { renderApp } from './render.js';
import { stageScene } from './shots.js';
import { makeState, startGame, currentLock } from './state.js';
import { buildAudioForTest } from './audio.js';

const root = document.querySelector('#game');
const query = new URLSearchParams(location.search);
const seed = Number(query.get('seed')) || 1;
const state = makeState(seed);
let transitionTimer = 0;
let timerLoop = 0;
let highScore = Number(localStorage.getItem('rhymelock-best') || 0);

function render() { renderApp(root, state, highScore); }

function saveHighScore() {
  if (state.score > highScore) {
    highScore = state.score;
    localStorage.setItem('rhymelock-best', String(highScore));
  }
}

function stopTimer() {
  if (timerLoop) clearInterval(timerLoop);
  timerLoop = 0;
}

function beginTimer() {
  stopTimer();
  timerLoop = setInterval(() => performAction({ type: 'tick', seconds: 0.25 }, context), 250);
}

const context = {
  state,
  render,
  onStart() { clearTimeout(transitionTimer); beginTimer(); },
  onTransition() {
    stopTimer();
    clearTimeout(transitionTimer);
    transitionTimer = setTimeout(() => performAction({ type: 'continue' }, context), 1350);
  },
  onContinue() {
    if (state.screen === 'results') { stopTimer(); saveHighScore(); }
    else beginTimer();
  }
};

function tileForLetter(letter, used) {
  return state.tiles.find((tile) => tile.letter === letter && !used.has(tile.id));
}

function testAssertion(condition, message) {
  if (!condition) throw new Error(message);
}

function fillWithInput(word) {
  const used = new Set(state.slots.filter(Boolean));
  [...word].forEach((letter) => {
    const tile = tileForLetter(letter, used);
    testAssertion(tile, `No tile available for ${letter} in ${word}.`);
    used.add(tile.id);
    selfTestInputAction(state, 'tile', { id: tile.id });
  });
}

function clearWithInput() {
  state.slots.forEach((tileId, index) => { if (tileId && !state.lockedSlots.includes(index)) selfTestInputAction(state, 'slot', { index }); });
}

function runSelfTest() {
  try {
    startGame(state);
    fillWithInput('BAT');
    selfTestInputAction(state, 'submit');
    testAssertion(state.feedback?.rhyme === true && state.feedback?.meaning === false, 'Lock 1 must show rhyme pass and meaning fail for BAT.');
    clearWithInput();
    fillWithInput(LOCKS[0].answer);
    selfTestInputAction(state, 'submit');
    testAssertion(state.phase === 'unlock', 'Lock 1 answer did not open.');
    selfTestInputAction(state, 'continue');

    for (let index = 1; index < LOCKS.length; index += 1) {
      if (index === 4) {
        const before = state.score;
        const bought = selfTestInputAction(state, 'hint');
        testAssertion(bought && state.score === Math.max(0, before - 25), 'Hint did not charge 25 points.');
        const first = state.tiles.find((tile) => tile.id === state.slots[0]);
        testAssertion(first?.letter === LOCKS[index].answer[0] && state.lockedSlots.includes(0), 'First-letter hint failed to lock the correct letter.');
      }
      const used = new Set(state.slots.filter(Boolean));
      [...LOCKS[index].answer].forEach((letter, slot) => {
        if (state.slots[slot]) return;
        const tile = tileForLetter(letter, used);
        testAssertion(tile, `No tile available for ${letter} on lock ${index + 1}.`);
        used.add(tile.id);
        selfTestInputAction(state, 'tile', { id: tile.id });
      });
      const action = selfTestInputAction(state, 'submit');
      testAssertion(action && state.feedback?.rhyme && state.feedback?.meaning, `Lock ${index + 1} did not accept its answer.`);
      testAssertion(state.phase === 'unlock', `Lock ${index + 1} did not open.`);
      selfTestInputAction(state, 'continue');
    }
    const audio = buildAudioForTest();
    const audioOk = audio.available && audio.ambient && audio.state !== 'unavailable';
    testAssertion(state.screen === 'results' && state.opened === 10 && state.score > 0, 'Full run did not reach 10/10 with a positive score.');
    document.querySelector('#selftest').textContent = `PASS — 10/10 locks opened · score ${state.score} · best streak ${state.bestStreak} · audio ${audioOk ? 'PASS (context + SFX + ambient pad)' : 'FAIL'}`;
  } catch (error) {
    document.querySelector('#selftest').textContent = `FAIL — ${error.message} · opened ${state.opened}/10 · score ${state.score} · best streak ${state.bestStreak}`;
  }
  const panel = document.querySelector('#selftest');
  panel.hidden = false;
  panel.style.cssText = 'position:fixed;z-index:5;left:24px;bottom:24px;padding:12px 18px;background:#10383a;color:#f5ecd6;border:1px solid #dfa84d;border-radius:8px;font:700 14px system-ui,sans-serif;box-shadow:0 8px 28px #001b20';
  window.__shotReady = true;
}

if (query.has('selftest')) {
  render();
  runSelfTest();
} else if (query.has('shot')) {
  const scene = stageScene(query.get('shot'));
  if (scene) Object.assign(state, scene);
  highScore = scene?.highScore ?? highScore;
  render();
  window.__shotReady = true;
} else {
  render();
  bindInput(root, context);
  window.__shotReady = true;
}
