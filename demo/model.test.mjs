import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { encodeShot, predictShot } from './model.mjs';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)));
const model = read('./model.json');
const { examples } = read('./parity.json');

test('matches notebook preprocessing and probabilities on held-out rows', () => {
  assert.equal(model.columns.length, 141);
  assert.ok(examples.length >= 1);
  for (const { id, shot, vector, notebookProbability } of examples) {
    assert.deepEqual([...encodeShot(model, shot)], vector, `Features for shot ${id}`);
    assert.ok(
      Math.abs(predictShot(model, shot) - notebookProbability) < 1e-6,
      `Probability for shot ${id}`,
    );
  }
});

test('rejects missing or unknown input instead of substituting a baseline', () => {
  const shot = examples[0].shot;
  assert.throws(() => encodeShot(model, { ...shot, opponent: 'unknown' }), /opponent/);
  const incomplete = { ...shot };
  delete incomplete.shot_distance;
  assert.throws(() => predictShot(model, incomplete), /shot_distance/);
});

test('marks 2:00 as late in the period without scaling the indicator', () => {
  const shot = examples[0].shot;
  const late = model.columns.indexOf('es_final_periodo');
  assert.equal(encodeShot(model, { ...shot, minutes_remaining: 2, seconds_remaining: 0 })[late], 1);
  assert.equal(encodeShot(model, { ...shot, minutes_remaining: 2, seconds_remaining: 1 })[late], 0);
});

test('reproduces the notebook’s checked-in output to its displayed precision', () => {
  for (const { id, shot, recordedProbability } of examples) {
    assert.equal(typeof recordedProbability, 'number');
    assert.equal(Number(predictShot(model, shot).toFixed(4)), recordedProbability, `Shot ${id}`);
  }
});
