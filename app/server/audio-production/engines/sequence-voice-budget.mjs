/** Allow CPU model startup and longer lines while keeping a finite limit for stalled workers. */
export function sequenceVoiceBudget(engine, lines) {
  const minute = 60_000;
  const startup = 5 * minute;
  const perLine = lines.map(line => engine === 'voxcpm2'
    ? Math.min(60 * minute, 20 * minute + String(line.text ?? '').length * 3_000)
    : Math.min(30 * minute, 10 * minute + String(line.text ?? '').length * 1_000));
  return startup + perLine.reduce((sum, duration) => sum + duration, 0);
}
