import assert from 'node:assert/strict';
import test from 'node:test';
import { shotIllustration } from './shot-visual.mjs';

test('gives each starting shot style a distinct pose and trajectory', () => {
  const actions = ['Running Jump Shot', 'Jump Shot', 'Driving Layup Shot', 'Dunk Shot'];
  const diagrams = actions.map((action_type) => shotIllustration({ action_type, shot_distance: 7 }));
  assert.deepEqual(diagrams.map(({ kind }) => kind), ['running', 'jump', 'layup', 'dunk']);
  assert.equal(new Set(diagrams.map(({ pose }) => pose)).size, 4);
  assert.equal(new Set(diagrams.map(({ trajectory }) => trajectory)).size, 4);
  for (const { trajectory, release } of diagrams) {
    assert.ok(trajectory.startsWith(`M${release.x} ${release.y}`));
  }
});

test('illustrates a longer jump shot farther from the basket', () => {
  const short = shotIllustration({ action_type: 'Jump Shot', shot_distance: 8 });
  const long = shotIllustration({ action_type: 'Jump Shot', shot_distance: 27 });
  assert.ok(long.player.x < short.player.x);
});

test('jump shots release in the air and land; dunks release above the rim after moving toward it', async () => {
  const { shotFrame } = await import('./shot-visual.mjs');
  for (const action_type of ['Jump Shot', 'Running Jump Shot', 'Dunk Shot']) {
    const diagram = shotIllustration({ action_type, shot_distance: 10 });
    const start = shotFrame(diagram, 0);
    const release = shotFrame(diagram, diagram.releaseAt);
    const finish = shotFrame(diagram, diagram.duration);
    assert.ok(release.player.y < start.player.y);
    assert.equal(finish.player.y, start.player.y);
    assert.equal(start.flight, null);
    assert.equal(release.flight, 0);
    assert.equal(finish.flight, 1);
    if (action_type === 'Dunk Shot') {
      assert.ok(release.player.x > start.player.x);
      assert.ok(diagram.release.y < 60);
      assert.match(diagram.trajectory, /246 82 L246 145$/);
    }
  }
});

test('chooses made or missed at the notebook cutoff and draws distinct endings', async () => {
  const { modelMakesShot } = await import('./shot-visual.mjs');
  const shot = { action_type: 'Jump Shot', shot_distance: 27 };
  assert.equal(modelMakesShot(0.499), false);
  assert.equal(modelMakesShot(0.50), true);
  assert.match(shotIllustration(shot, { made: true }).trajectory, /246 78 L246 145$/);
  assert.match(shotIllustration(shot, { made: false }).trajectory, /172 145$/);
  assert.match(shotIllustration({ ...shot, action_type: 'Dunk Shot' }, { made: false }).trajectory, /172 145$/);
});

test('finishes made and missed shots at floor level on opposite sides of the rim', () => {
  for (const action_type of ['Jump Shot', 'Dunk Shot']) {
    const shot = { action_type, shot_distance: 20 };
    assert.match(shotIllustration(shot, { made: true }).trajectory, /246 145$/);
    assert.match(shotIllustration(shot, { made: false }).trajectory, /172 145$/);
  }
});
