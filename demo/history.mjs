const features = [
  'action_type', 'combined_shot_type', 'loc_x', 'loc_y', 'minutes_remaining',
  'period', 'playoffs', 'season', 'seconds_remaining', 'shot_distance',
  'shot_type', 'shot_zone_area', 'shot_zone_basic', 'shot_zone_range', 'opponent',
];

const clock = (shot) => shot.minutes_remaining * 60 + shot.seconds_remaining;

export function findShots(archive, shot) {
  const columns = new Map(archive.fields.map((field, i) => [field, i]));
  const fieldIndexes = features.map((field) => {
    if (!columns.has(field)) throw new Error(`Archive is missing ${field}.`);
    return [columns.get(field), shot[field]];
  });
  const exact = [];
  const nearest = [];
  const targetClock = clock(shot);

  for (const row of archive.rows) {
    if (fieldIndexes.every(([index, target]) => row[index] === target)) {
      exact.push(row);
      continue;
    }
    const read = (key) => row[columns.get(key)];
    const feet = Math.hypot(read('loc_x') - shot.loc_x, read('loc_y') - shot.loc_y) / 10;
    const seconds = Math.abs(read('minutes_remaining') * 60 + read('seconds_remaining') - targetClock);
    const context = ['period', 'playoffs', 'season', 'opponent']
      .filter((key) => read(key) !== shot[key]).length;
    const tier = Number(read('action_type') !== shot.action_type) + Number(read('shot_type') !== shot.shot_type);
    const candidate = {
      row, tier, score: feet + seconds / 30 + 2 * context, id: read('shot_id'),
    };
    nearest.push(candidate);
    nearest.sort((a, b) => a.tier - b.tier || a.score - b.score || a.id - b.id);
    if (nearest.length > 3) nearest.pop();
  }

  const selected = exact.length ? exact.slice(0, 3) : nearest.map(({ row }) => row);
  return {
    exactCount: exact.length,
    records: selected.map((row) => Object.fromEntries(archive.fields.map((field, i) => [field, row[i]]))),
  };
}
