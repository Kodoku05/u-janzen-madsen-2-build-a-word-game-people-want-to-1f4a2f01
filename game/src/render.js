import { LOCKS } from './locks.js';
import { currentLock, placedIds, gradeFor } from './state.js';

const lamp = (label, good, active = true) => `<div class="lamp ${active ? (good ? 'lamp-good' : 'lamp-bad') : 'lamp-idle'}"><span class="lamp-mark">${active ? (good ? '✓' : '×') : '·'}</span><span class="lamp-label">${label}</span></div>`;

function lockArt(open = false) {
  return `<svg class="padlock ${open ? 'padlock-open' : ''}" viewBox="0 0 110 120" role="img" aria-label="${open ? 'Open' : 'Closed'} brass padlock"><path class="shackle" d="${open ? 'M31 48V34a23 23 0 0 1 42-13' : 'M31 49V35a24 24 0 0 1 48 0v14'}"/><rect class="lock-body" x="18" y="43" width="75" height="64" rx="10"/><circle class="keyhole" cx="55" cy="69" r="7"/><path class="keyhole-stem" d="M52 75h6l4 17H48z"/><path class="lock-glint" d="M26 54v42"/></svg>`;
}

function header(state, highScore) {
  return `<header class="topbar"><div class="brand"><span class="brand-glyph">✳</span><span>RHYME<span class="brand-gold">LOCK</span></span><small>WORD VAULT · TEN LOCKS</small></div>
    ${state.screen === 'play' ? `<div class="hud-group">
      <div class="hud-stat score-stat"><span>SCORE</span><b>${state.score.toLocaleString()}</b></div>
      <div class="hud-stat"><span>LOCK</span><b>${String(state.lockIndex + 1).padStart(2, '0')}<i> / 10</i></b></div>
      <div class="hud-stat streak-stat"><span>STREAK</span><b><em>✦</em> ${state.streak}</b></div>
      <button class="mute-button" data-action="mute" aria-label="Toggle sound">${state.muted ? '♪̸' : '♫'} <small>${state.muted ? 'OFF' : 'ON'}</small></button>
    </div>` : `<div class="high-score-top">BEST VAULT RUN <b>${Number(highScore || 0).toLocaleString()}</b></div>`}
  </header>`;
}

function startScreen(state, highScore) {
  return `${header(state, highScore)}<main class="start-screen">
    <section class="start-copy"><div class="eyebrow"><span></span> TEN LOCKS. TWO CLUES. ONE WORD.</div>
      <h1>RHYME<span>LOCK</span></h1><p class="start-lede">Match the meaning.<br>Match the rhyme.<br><strong>Open the lock.</strong></p>
      <div class="start-cta"><button class="button button-gold button-large" data-action="start">ENTER THE VAULT <span>→</span></button><div class="personal-best">YOUR BEST <b>${Number(highScore || 0).toLocaleString()}</b></div></div>
      <div class="controls-line"><span>⌨ TYPE</span> letters &nbsp;·&nbsp; <span>↵ ENTER</span> submit &nbsp;·&nbsp; <span>⌫</span> undo &nbsp;·&nbsp; <span>M</span> sound</div>
    </section>
    <section class="example-card"><div class="example-top"><span>THE TWO-PART TEST</span><span class="seal">01 / 10</span></div>
      <div class="example-lock">${lockArt(false)}</div><div class="example-clue"><span>CLUE</span><b>Worn on the head</b></div>
      <div class="example-answer"><span>CAT</span><i>→</i><strong>HAT</strong></div>
      <div class="example-lamps">${lamp('RHYME', true)}${lamp('MEANING', true)}</div>
      <p class="example-caption">HAT rhymes with CAT <b>and</b> fits the clue.</p>
    </section>
  </main><footer class="start-footer"><span>A VAULT OF WORDS, BUILT FOR CURIOUS MINDS</span><span>10 RHYME-LOCKS <i>◆</i> 3 TRIES EACH <i>◆</i> HINTS COST 25</span></footer>`;
}

function howToPanel() {
  return `<aside class="howto-panel"><div class="howto-heading"><span class="mini-seal">✳</span><div><small>FIELD NOTES</small><h2>HOW TO PLAY</h2></div></div>
    <div class="howto-step"><b>01</b><p>Read the <strong>clue</strong>.<br>What word fits?</p></div>
    <div class="howto-step"><b>02</b><p>Make it rhyme<br>with the <strong>anchor</strong>.</p></div>
    <div class="howto-step"><b>03</b><p>Fill the tiles.<br><strong>Both lamps green</strong><br>opens the lock.</p></div>
    <div class="mini-example"><div class="mini-example-title">THE TWO-PART TEST</div><div class="mini-clue">Worn on the head</div><div class="mini-word"><span>CAT</span><i>→</i><b>HAT</b></div><div class="mini-lamps">${lamp('RHYME', true)}${lamp('MEANING', true)}</div></div>
    <div class="scoring-note"><span>✦</span><p><b>100</b> + time bonus<br><small>Streaks add up to +50</small></p></div>
    <div class="hint-note">HINTS COST 25 <span>·</span> THREE TRIES</div>
  </aside>`;
}

function playScreen(state) {
  const lock = currentLock(state);
  const placed = placedIds(state);
  const showFeedback = Boolean(state.feedback);
  const rhyme = state.feedback?.rhyme;
  const meaning = state.feedback?.meaning;
  const pct = Math.max(0, state.timeLeft / lock.seconds * 100);
  const tileBank = state.tiles.map((tile) => `<button class="letter-tile ${placed.has(tile.id) ? 'tile-used' : ''} ${tile.decoy ? 'tile-decoy' : ''}" data-tile="${tile.id}" ${placed.has(tile.id) || state.phase !== 'play' ? 'disabled' : ''} aria-label="Place ${tile.letter}">${tile.letter}</button>`).join('');
  const slots = state.slots.map((tileId, index) => {
    const tile = tileId && state.tiles.find((item) => item.id === tileId);
    const hintClass = state.highlighted.includes(index) ? 'slot-highlight' : '';
    return `<button class="answer-slot ${tile ? 'slot-filled' : ''} ${state.lockedSlots.includes(index) ? 'slot-locked' : ''} ${hintClass} ${state.phase === 'unlock' ? 'slot-solved' : ''}" data-slot="${index}" ${state.lockedSlots.includes(index) || state.phase !== 'play' ? 'disabled' : ''} aria-label="${tile ? `Return ${tile.letter}` : `Empty letter slot ${index + 1}`}">${tile ? tile.letter : ''}</button>`;
  }).join('');
  const pips = Array.from({ length: 3 }, (_, index) => `<span class="attempt-pip ${index < state.attemptsLeft ? 'pip-live' : 'pip-gone'}"></span>`).join('');
  const lamps = showFeedback ? `${lamp('RHYME', rhyme)}${lamp('MEANING', meaning)}` : `${lamp('RHYME', false, false)}${lamp('MEANING', false, false)}`;
  const feedbackWord = state.lastGuess ? `<span class="guess-chip">${state.lastGuess}</span>` : '';
  const failureReveal = state.phase === 'failed' ? `<span class="answer-reveal">THE LOCK WANTED <b>${state.reveal}</b></span>` : '';
  const continueButton = state.phase === 'unlock' || state.phase === 'failed' ? `<button class="button button-gold button-continue" data-action="continue">${state.lockIndex === 9 ? 'SEE YOUR SCORE' : 'NEXT LOCK'} <span>→</span></button>` : '';
  return `${header(state)}<main class="vault-layout">
    <section class="game-board ${state.phase === 'unlock' ? 'board-open' : ''} ${state.phase === 'failed' ? 'board-failed' : ''}">
      <div class="board-topline"><div><span class="eyebrow-small">VAULT LOCK</span><b>${String(state.lockIndex + 1).padStart(2, '0')} <i>/ 10</i></b></div><div class="attempts"><span>TRIES</span>${pips}</div></div>
      <div class="timer-wrap"><div class="timer-track"><span class="timer-fill ${state.timeLeft <= 5 ? 'timer-urgent' : ''}" style="width:${pct}%"></span></div><b class="timer-number">${Math.ceil(state.timeLeft)}<small>s</small></b></div>
      <div class="clue-anchor-row"><article class="clue-card"><span class="card-label">DEFINITION CLUE <i>✦</i></span><p>${lock.clue}</p><small>WHAT WORD FITS?</small></article>
        <article class="anchor-card"><div><span class="card-label">RHYMES WITH</span><b class="anchor-word">${lock.anchor}</b><small>FIND ITS PARTNER</small></div>${lockArt(state.phase === 'unlock')}</article>
      </div>
      <div class="answer-area"><div class="answer-heading"><span>BUILD YOUR ANSWER</span><small>CLICK OR TYPE</small></div><div class="slots-row">${slots}</div></div>
      <div class="tilebank-label"><span>LETTER BANK</span><small>DECOYS INCLUDED</small></div>
      <div class="tilebank">${tileBank}</div>
      <div class="actions-row"><button class="button button-gold" data-action="submit" ${state.phase !== 'play' || state.slots.some((id) => !id) ? 'disabled' : ''}>TEST THE LOCK <span>↗</span></button><button class="button button-quiet" data-action="hint" ${state.phase !== 'play' || state.hints >= 2 ? 'disabled' : ''}>✦ HINT <small>−25</small></button>${continueButton}
        <div class="verdict-area"><div class="lamp-pair">${lamps}</div></div>
      </div>
      <div class="message-row ${showFeedback ? 'message-visible' : ''}">${feedbackWord}<span class="message-text">${state.message || 'Two green lamps open the lock.'}</span>${failureReveal}${state.pointsPop ? `<b class="points-pop">${state.pointsPop}</b>` : ''}</div>
    </section>${howToPanel()}
  </main><footer class="play-footer"><span>RHYMELOCK <i>◆</i> A GAME OF MEANING & SOUND</span><span>R FOR A FRESH RUN <i>◆</i> M TO MUTE</span></footer>`;
}

function resultsScreen(state, highScore) {
  const grade = gradeFor(state.opened);
  return `${header(state, highScore)}<main class="results-screen"><div class="results-ornament">${lockArt(true)}<span>VAULT COMPLETE</span></div>
    <section class="results-card"><small>YOUR RHYMELOCK RUN</small><h1>FINAL SCORE</h1><div class="final-score">${state.score.toLocaleString()}</div><div class="results-rule"></div>
      <div class="results-stats"><div><b>${state.opened}<i>/10</i></b><span>LOCKS OPENED</span></div><div><b>✦ ${state.bestStreak}</b><span>BEST STREAK</span></div></div>
      <div class="grade-line"><span>VAULT RANK</span><strong>${grade}</strong></div><button class="button button-gold button-large" data-action="start">PLAY AGAIN <span>↻</span></button><p class="result-note">A new shuffle. Ten fresh chances to rhyme.</p>
    </section><div class="results-side-note">WORDS ARE KEYS<br><i>KEEP TURNING THEM</i></div></main><footer class="start-footer"><span>RHYMELOCK · THE WORD VAULT</span><span>YOUR NEXT RUN STARTS WITH ONE GOOD WORD</span></footer>`;
}

export function renderApp(root, state, highScore = 0) {
  root.innerHTML = `<div class="app-shell screen-${state.screen}">${state.screen === 'start' ? startScreen(state, highScore) : state.screen === 'results' ? resultsScreen(state, highScore) : playScreen(state)}</div>`;
}

export function stagedLockCount() { return LOCKS.length; }
