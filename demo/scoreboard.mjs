const between = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
export const maxScore = 186;
export const isScoreAllowed = (points) => between(points, 0, maxScore);

export function opponentsFor(archive, model, shot) {
  if (!archive) return [shot.opponent];
  const [season, phase, opponent] = ['season', 'playoffs', 'opponent'].map((field) => archive.fields.indexOf(field));
  const opponents = new Set([shot.opponent]);
  for (const row of archive.rows) {
    if (row[season] === shot.season && row[phase] === shot.playoffs &&
        Object.hasOwn(model.categories.opponent, row[opponent])) {
      opponents.add(row[opponent]);
    }
  }
  return [...opponents].sort();
}

export function displayGameClock(period, minutes, seconds) {
  if (!between(period, 1, 7) || !between(minutes, 0, 11) || !between(seconds, 0, 59) ||
      (period > 4 && minutes * 60 + seconds > 300)) return '—:—';
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function displayShotClock(seconds) {
  return between(seconds, 0, 24) ? String(seconds).padStart(2, '0') : '—';
}
