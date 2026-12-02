import { advance, buyHint, makeState, putTile, returnTile, startGame, submitGuess, tick, typeLetter } from './state.js';
import { playSound, toggleMute, wakeAudio } from './audio.js';

function afterPhase(ctx, effect) {
  if (!effect) return;
  playSound(effect.type);
  if (effect.type === 'lock-open' || effect.type === 'lock-failed') ctx.onTransition?.();
}

export function performAction(action, ctx) {
  const { state } = ctx;
  if (action.type === 'start') {
    wakeAudio();
    startGame(state);
    ctx.onStart?.();
  } else if (action.type === 'tile') {
    if (putTile(state, action.id)) playSound('place');
  } else if (action.type === 'letter') {
    if (typeLetter(state, action.letter)) playSound('place');
  } else if (action.type === 'slot') {
    if (returnTile(state, action.index)) playSound('return');
  } else if (action.type === 'backspace') {
    const index = state.slots.findLastIndex((id, slot) => id && !state.lockedSlots.includes(slot));
    if (index >= 0 && returnTile(state, index)) playSound('return');
  } else if (action.type === 'submit') {
    if (state.slots.every(Boolean)) afterPhase(ctx, submitGuess(state));
    else state.message = 'Fill every letter slot before testing the lock.';
  } else if (action.type === 'hint') {
    if (buyHint(state)) playSound('place');
  } else if (action.type === 'tick') {
    const previous = Math.ceil(state.timeLeft);
    afterPhase(ctx, tick(state, action.seconds ?? 0.25));
    if (previous > 0 && previous <= 5 && Math.ceil(state.timeLeft) < previous) playSound('tick');
  } else if (action.type === 'continue') {
    const finished = advance(state);
    if (finished && state.screen === 'results') playSound('fanfare');
    ctx.onContinue?.();
  } else if (action.type === 'mute') {
    state.muted = toggleMute();
  } else if (action.type === 'restart') {
    state.seed += 1;
    state.screen = 'start';
  }
  ctx.render();
}

export function bindInput(root, ctx) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action], [data-tile], [data-slot]');
    if (!target) return;
    if (target.dataset.action) performAction({ type: target.dataset.action }, ctx);
    else if (target.dataset.tile) performAction({ type: 'tile', id: target.dataset.tile }, ctx);
    else if (target.dataset.slot !== undefined) performAction({ type: 'slot', index: Number(target.dataset.slot) }, ctx);
  });
  window.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    const key = event.key.toUpperCase();
    if (key === 'M') { performAction({ type: 'mute' }, ctx); return; }
    if (stateIsPlaying(ctx.state) && key === 'ENTER') { event.preventDefault(); performAction({ type: 'submit' }, ctx); return; }
    if (stateIsPlaying(ctx.state) && key === 'BACKSPACE') { event.preventDefault(); performAction({ type: 'backspace' }, ctx); return; }
    if (ctx.state.screen === 'results' && key === 'R') { performAction({ type: 'start' }, ctx); return; }
    if (stateIsPlaying(ctx.state) && /^[A-Z]$/.test(key)) performAction({ type: 'letter', letter: key }, ctx);
  });
}

function stateIsPlaying(state) { return state.screen === 'play' && state.phase === 'play'; }

export function selfTestInputAction(state, type, payload = {}) {
  if (type === 'tile') return putTile(state, payload.id);
  if (type === 'letter') return typeLetter(state, payload.letter);
  if (type === 'slot') return returnTile(state, payload.index);
  if (type === 'backspace') {
    const index = state.slots.findLastIndex((id, slot) => id && !state.lockedSlots.includes(slot));
    return index >= 0 ? returnTile(state, index) : false;
  }
  if (type === 'submit') return submitGuess(state);
  if (type === 'hint') return buyHint(state);
  if (type === 'continue') return advance(state);
  return null;
}
