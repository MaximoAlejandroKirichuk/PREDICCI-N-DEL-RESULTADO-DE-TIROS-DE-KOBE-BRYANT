export const hoop = { x: 260, y: 53 };
export const court = { left: -250, right: 248, top: -43, bottom: 294 };
// Match the straight corner lines in the SVG (x = 40 / 480, ending at y = 142).
const cornerLine = { x: 220, endY: 142 - hoop.y };
const locationFields = [
  'loc_x', 'loc_y', 'shot_distance', 'shot_type', 'shot_zone_area',
  'shot_zone_basic', 'shot_zone_range', 'combined_shot_type',
];

export function snapShot(archive, model, shot, target) {
  if (!archive || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return null;
  const columns = new Map(archive.fields.map((field, index) => [field, index]));
  const indexX = columns.get('loc_x');
  const indexY = columns.get('loc_y');
  const indexAction = columns.get('action_type');
  const indexId = columns.get('shot_id');
  const corner = target.y <= cornerLine.endY && Math.abs(target.x) >= cornerLine.x
    ? (target.x > 0 ? 'Right Corner 3' : 'Left Corner 3')
    : null;
  const fields = ['action_type', ...locationFields];
  const categoryFields = fields.filter((field) => model.categories[field]);
  const indexZone = columns.get('shot_zone_basic');
  const indexType = columns.get('shot_type');
  let best = null;
  let bestDistance = Infinity;
  let bestActionPenalty = Infinity;
  for (const row of archive.rows) {
    const actionPenalty = Number(row[indexAction] !== shot.action_type);
    if (!corner && actionPenalty) continue;
    if (corner && (row[indexZone] !== corner || row[indexType] !== '3PT Field Goal')) continue;
    if (actionPenalty > bestActionPenalty) continue;
    const x = row[indexX];
    const y = row[indexY];
    if (x < court.left || x > court.right || y < court.top || y > court.bottom) continue;
    if (!categoryFields.every((field) => Object.hasOwn(model.categories[field], row[columns.get(field)]))) continue;
    const distance = (x - target.x) ** 2 + (y - target.y) ** 2;
    if (actionPenalty < bestActionPenalty || distance < bestDistance ||
        (distance === bestDistance && row[indexId] < best[indexId])) {
      best = row;
      bestDistance = distance;
      bestActionPenalty = actionPenalty;
    }
  }
  if (!best) return null;
  const originIsOnCourt = shot.loc_x >= court.left && shot.loc_x <= court.right &&
    shot.loc_y >= court.top && shot.loc_y <= court.bottom;
  const originMatchesCorner = !corner || (shot.shot_zone_basic === corner && shot.shot_type === '3PT Field Goal');
  if (originIsOnCourt && originMatchesCorner && (shot.loc_x - target.x) ** 2 + (shot.loc_y - target.y) ** 2 === bestDistance) {
    return shot;
  }
  return { ...shot, ...Object.fromEntries(fields.map((field) => [field, best[columns.get(field)]])) };
}
