const poses = {
  jump: 'M0 0L2 31M0 3L10 -9L18 -18M1 8L12 1L18 -18M2 31L-11 52L-4 59M2 31L14 51L19 57',
  running: 'M0 0L-5 29M-1 4L10 -7L18 -14M-2 8L11 3L18 -14M-5 29L-20 45L-29 48M-5 29L12 37L16 54',
  layup: 'M0 0L-3 28M0 4L12 -9L20 -18M-1 9L-12 16L-16 8M-3 28L-20 46L-29 49M-3 28L15 30L16 49',
  dunk: 'M0 0L-2 28M0 4L11 -16L18 -24M-1 8L-12 18L-15 29M-2 28L-12 50L-5 58M-2 28L10 45L19 52',
};

export const modelMakesShot = (probability) => probability >= 0.5;

export function shotIllustration({ action_type: action, shot_distance: feet }, { made = true } = {}) {
  const kind = action.includes('Dunk') ? 'dunk'
    : action.includes('Layup') ? 'layup'
    : action.startsWith('Running') ? 'running' : 'jump';
  const player = {
    x: kind === 'dunk' ? 190 : kind === 'layup' ? 170 : Math.max(42, 207 - feet * 4.8),
    y: 150 - ({ jump: 59, running: 54, layup: 49, dunk: 58 }[kind]),
  };
  const rise = { jump: 19, running: 17, layup: 19, dunk: 27 }[kind];
  const advance = { jump: 1, running: 13, layup: 33, dunk: 37 }[kind];
  const hand = {
    x: kind === 'layup' ? 20 : 18,
    y: -({ jump: 18, running: 14, layup: 18, dunk: 24 }[kind]),
  };
  const release = {
    x: player.x + advance + hand.x,
    y: player.y - rise + hand.y,
  };
  const start = `M${release.x} ${release.y}`;
  const approach = kind === 'dunk'
    ? start
    : kind === 'layup'
      ? `${start} Q235 35 257 46`
      : `${start} Q${(release.x + 245) / 2} ${kind === 'running' ? 9 : 0} ${made ? '246 60' : '233 57'}`;
  const end = { x: made ? 246 : 172, y: 145 };
  const trajectory = made
    ? `${approach} L246 ${kind === 'dunk' ? 82 : 78} L${end.x} ${end.y}`
    : `${approach} L233 58 Q216 37 211 99 L194 145 Q182 125 ${end.x} ${end.y}`;
  const releaseAt = kind === 'dunk' ? 440 : 350;
  const flightTime = (kind === 'dunk' ? 300 : kind === 'layup' ? 540 : 700) + (made ? 0 : 220);
  const landingTime = kind === 'dunk' ? 430 : 320;
  return {
    kind, player, hand, rise, advance, release, end, pose: poses[kind], trajectory,
    releaseAt, flightTime, landingTime, duration: releaseAt + Math.max(flightTime, landingTime),
  };
}

export function shotFrame(diagram, elapsed) {
  const lift = Math.min(1, Math.max(0, elapsed / diagram.releaseAt));
  const drop = Math.min(1, Math.max(0, (elapsed - diagram.releaseAt) / diagram.landingTime));
  const airborne = Math.sin(lift * Math.PI / 2) * (1 - drop ** 2);
  const player = {
    x: diagram.player.x + diagram.advance * (lift + drop * 0.18),
    y: diagram.player.y - diagram.rise * airborne,
  };
  return {
    player,
    heldBall: { x: player.x + diagram.hand.x, y: player.y + diagram.hand.y },
    flight: elapsed < diagram.releaseAt ? null : Math.min(1, (elapsed - diagram.releaseAt) / diagram.flightTime),
  };
}
