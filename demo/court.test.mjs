import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { snapShot } from './court.mjs';
import { predictShot } from './model.mjs';

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url)));
const model = read('./model.json');
const hasArchive = existsSync(new URL('./history.json', import.meta.url));
const archive = hasArchive ? read('./history.json') : null;
const archiveOnly = { skip: hasArchive ? false : 'Generate the local history index to run this integration test.' };

test('snaps to a recorded position for the same action, preserving the game context', archiveOnly, () => {
  const shot = model.presets[1].shot;
  const moved = snapShot(archive, model, shot, { x: 0, y: 20 });
  assert.ok(moved);
  assert.equal(moved.action_type, shot.action_type);
  assert.ok(moved.shot_distance < shot.shot_distance);
  for (const key of ['minutes_remaining', 'seconds_remaining', 'period', 'season', 'playoffs', 'opponent']) {
    assert.equal(moved[key], shot[key], key);
  }
  const actual = archive.rows.find(row => {
    const record = Object.fromEntries(archive.fields.map((key, index) => [key, row[index]]));
    return ['loc_x', 'loc_y', 'shot_distance', 'shot_type', 'shot_zone_area', 'shot_zone_basic', 'shot_zone_range', 'action_type', 'combined_shot_type']
      .every(key => moved[key] === record[key]);
  });
  assert.ok(actual);
  assert.ok(Number.isFinite(predictShot(model, moved)));
});

test('does not synthesize a position when the archive is missing or has no match', () => {
  const shot = { action_type: 'Missing' };
  assert.equal(snapShot(null, model, shot, { x: 0, y: 0 }), null);
  assert.equal(snapShot({ fields: [], rows: [] }, model, shot, { x: 0, y: 0 }), null);
});

test('keeps the original model inputs when the marker stays at the original coordinates', archiveOnly, () => {
  const { shot } = model.presets[1];
  assert.equal(snapShot(archive, model, shot, { x: shot.loc_x, y: shot.loc_y }), shot);
});

test('reaches the right corner three from every starting shot without changing the clock or opponent', archiveOnly, () => {
  for (const { shot } of model.presets) {
    const moved = snapShot(archive, model, shot, { x: 231, y: 36 });
    assert.equal(moved.shot_zone_basic, 'Right Corner 3', shot.action_type);
    assert.equal(moved.shot_type, '3PT Field Goal');
    assert.equal(moved.opponent, shot.opponent);
    assert.equal(moved.period, shot.period);
    assert.equal(moved.minutes_remaining, shot.minutes_remaining);
    assert.equal(moved.seconds_remaining, shot.seconds_remaining);
    assert.ok(Number.isFinite(predictShot(model, moved)));
  }
});
