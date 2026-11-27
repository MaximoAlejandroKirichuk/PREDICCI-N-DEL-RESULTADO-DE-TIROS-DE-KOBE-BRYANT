import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { strings, shotAction } from './i18n.mjs';

test('provides both languages for every template label and every model action', () => {
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  const model = JSON.parse(readFileSync(new URL('./model.json', import.meta.url)));
  assert.deepEqual(Object.keys(strings.es), Object.keys(strings.en));
  for (const [, key] of html.matchAll(/data-text="([^"]+)"/g)) {
    assert.ok(strings.en[key] && strings.es[key], key);
  }
  for (const action of Object.keys(model.categories.action_type)) {
    assert.notEqual(shotAction('es', action), action);
  }
});

test('uses Argentine basketball vocabulary without renaming the English dataset labels', () => {
  assert.deepEqual(strings.es.pointLabels, ['Doble', 'Triple']);
  assert.deepEqual(strings.es.outcomeLabels.slice(0, 2), ['No entró', 'Entró']);
  assert.equal(shotAction('es', 'Running Jump Shot'), 'Tiro en carrera');
  assert.equal(shotAction('es', 'Driving Reverse Layup Shot'), 'Bandeja pasada');
  assert.equal(shotAction('en', 'Running Jump Shot'), 'Running Jump Shot');
  assert.deepEqual(strings.en.pointLabels, ['2-pointer', '3-pointer']);
});
