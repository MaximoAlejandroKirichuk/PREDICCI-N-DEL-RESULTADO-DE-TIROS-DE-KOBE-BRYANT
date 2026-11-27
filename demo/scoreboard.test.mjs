import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { displayGameClock, displayShotClock } from './scoreboard.mjs';

test('formats the same game clock for the broadcast and backboard displays', () => {
  assert.equal(displayGameClock(1, 4, 43), '4:43');
  assert.equal(displayGameClock(4, 1, 2), '1:02');
  assert.equal(displayGameClock(5, 5, 0), '5:00');
  assert.equal(displayGameClock(5, 5, 1), '—:—');
  assert.equal(displayGameClock(4, 1, NaN), '—:—');
});

test('does not invent a shot clock and distinguishes zero from missing', () => {
  assert.equal(displayShotClock(NaN), '—');
  assert.equal(displayShotClock(0), '00');
  assert.equal(displayShotClock(24), '24');
  assert.equal(displayShotClock(25), '—');
});

const hasArchive = existsSync(new URL('./history.json', import.meta.url));

test('offers recorded opponents in the same season and phase, not just the preset opponent', { skip: hasArchive ? false : 'Generate the local history index to run this integration test.' }, async () => {
  const { opponentsFor } = await import('./scoreboard.mjs');
  const { readFileSync } = await import('node:fs');
  const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url)));
  const model = read('./model.json');
  const archive = read('./history.json');
  const shot = model.presets[0].shot;
  const opponents = opponentsFor(archive, model, shot);
  assert.ok(opponents.includes('TOR'));
  assert.ok(opponents.length > 1);
  const [season, playoffs, opponent] = ['season', 'playoffs', 'opponent'].map((field) => archive.fields.indexOf(field));
  for (const team of opponents) {
    assert.ok(archive.rows.some((row) => row[season] === shot.season && row[playoffs] === shot.playoffs && row[opponent] === team));
  }
});

test('rejects 300 points without treating zero or the NBA record as invalid', async () => {
  const { isScoreAllowed, maxScore } = await import('./scoreboard.mjs');
  assert.equal(maxScore, 186);
  for (const score of [0, 20, 186]) assert.equal(isScoreAllowed(score), true);
  for (const score of [-1, 20.5, 187, 300, NaN]) assert.equal(isScoreAllowed(score), false);
});
