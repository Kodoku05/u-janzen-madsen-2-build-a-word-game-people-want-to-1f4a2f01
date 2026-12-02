export function judgeGuess(lock, guess) {
  const word = String(guess).trim().toUpperCase();
  const anchor = lock.anchor.toUpperCase();
  const ending = lock.ending.toUpperCase();
  const isAnchor = word === anchor;
  const rhyme = !isAnchor && word.length > ending.length && word.endsWith(ending);
  const meaning = word === lock.answer.toUpperCase() || (lock.alternates || []).some((answer) => word === answer.toUpperCase());
  let message;
  if (isAnchor) message = `That is the anchor word itself — find its rhyming partner (${anchor}).`;
  else if (rhyme && meaning) message = `Perfect rhyme and meaning. ${anchor} unlocks.`;
  else if (rhyme) message = `It rhymes with ${anchor}, but the clue wants something else.`;
  else if (meaning) message = `The clue fits, but it needs to rhyme with ${anchor}.`;
  else message = 'No rhyme, no match — try again.';
  return { rhyme, meaning, isAnchor, message, word };
}
