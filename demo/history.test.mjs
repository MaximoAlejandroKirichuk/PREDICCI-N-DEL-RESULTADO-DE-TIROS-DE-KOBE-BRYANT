import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { findShots } from './history.mjs';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)));

const hasArchive = existsSync(new URL('./history.json', import.meta.url));

test('finds the real held-out shot and preserves the observed result', { skip: hasArchive ? false : 'Generate the local history index to run this integration test.' }, () => {
  const model = read('./model.json');
  const archive = read('./history.json');
  const preset = model.presets.find(({ id }) => id === 3744);
  assert.equal(archive.rows.length, 30697);
  const result = findShots(archive, preset.shot);
  assert.ok(result.exactCount >= 1);
  const actual = result.records.find(({ shot_id }) => shot_id === 3744);
  assert.equal(actual.shot_made_flag, 0);
  assert.match(actual.game_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(actual.matchup, /^LAL /);
});

test('rechecks the full clock and ranks the nearest shots without using outcomes', () => {
  const shot = read('./model.json').presets[0].shot;
  const fields = [...Object.keys(shot), 'shot_id', 'shot_made_flag'];
  const entry = (changes) => fields.map((key) => ({ ...shot, ...changes })[key]);
  const archive = { fields, rows: [
    entry({ shot_id: 1, shot_made_flag: 1 }),
    entry({ shot_id: 2, loc_x: shot.loc_x + 5, shot_made_flag: null }),
    entry({ shot_id: 3, action_type: 'Jump Shot', shot_made_flag: 0 }),
  ] };
  const result = findShots(archive, { ...shot, seconds_remaining: 1 });
  assert.equal(result.exactCount, 0);
  assert.deepEqual(result.records.map((record) => record.shot_id), [1, 2, 3]);
  assert.equal(result.records[1].shot_made_flag, null);
});
