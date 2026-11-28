import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');

test('keeps the court before configuration and keeps selection controls in the page', () => {
  assert.ok(html.indexOf('class="court"') < html.indexOf('id="controls"'));
  const workbench = html.slice(html.indexOf('class="workbench"'), html.indexOf('id="shot-results"'));
  assert.doesNotMatch(workbench, /<select\b/);
  assert.match(html, /<dialog[^>]+id="shot-results"/);
  assert.deepEqual(
    Array.from(html.matchAll(/name="period" value="([1-7])"/g), ([, value]) => Number(value)),
    [1, 2, 3, 4, 5, 6, 7],
  );
  assert.match(html, /<details[^>]*id="preset-picker"/);
  assert.match(html, /id="report-depth"/);
});

test('keeps the scoreboard clock informational and the replay inside the result', () => {
  const scoreboard = html.slice(html.indexOf('class="broadcast"'), html.indexOf('class="workbench"'));
  assert.match(scoreboard, /<span class="score-time">[\s\S]*?id="board-time"/);
  assert.doesNotMatch(scoreboard, /href="#minutes"/);

  const workbench = html.slice(html.indexOf('class="workbench"'), html.indexOf('<dialog'));
  assert.match(workbench, /id="estimate-help" data-text="estimateHelp"/);
  assert.match(workbench, /id="calculate-shot"[^>]+aria-describedby="estimate-help"/);
  assert.doesNotMatch(workbench, /id="shot-preview"/);

  const results = html.slice(html.indexOf('<dialog'), html.indexOf('</dialog>'));
  assert.match(results, /id="result-probability"[\s\S]*?id="shot-preview"/);
});

test('keeps historical results in one responsive scorebook, not separate card columns', () => {
  const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
  const lists = [...css.matchAll(/^\.matches\s*\{([^}]*)\}/gm)];
  assert.equal(lists.length, 1, 'older .matches rules must not override the scorebook');
  assert.doesNotMatch(lists[0][1], /\bgrid-template-columns\s*:/);
  assert.match(css, /\.scorebook-head, \.match\s*\{[^}]*grid-template-columns:\s*var\(--columns\)/);
});

test('shows public aggregate charts without exposing the group PDF', () => {
  assert.doesNotMatch(html, /informe-kobe\.pdf/);
  assert.match(html, /id="report-accuracy"/);
  assert.match(html, /id="report-errors"/);
  assert.match(html, /id="report-zones"/);
  assert.match(html, /value="67\.61"/);
  assert.match(html, /value="55\.39"/);
});

test('localizes the report and its chart labels when the site language changes', () => {
  const report = html.slice(html.indexOf('id="report-depth"'));
  assert.doesNotMatch(report, /id="report-depth"[^>]+lang="es"/);
  for (const key of ['reportTitle', 'reportScope', 'reportAccuracy', 'reportErrors', 'reportZones', 'reportActual']) {
    assert.ok(report.includes(`data-text="${key}"`), key);
  }
  assert.match(report, /data-report-number="2433"/);
  assert.match(report, /data-report-count="1211"/);
});
