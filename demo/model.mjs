const numericBounds = {
  loc_x: [-250, 248],
  loc_y: [-44, 791],
  shot_distance: [0, 79],
  minutes_remaining: [0, 11],
  seconds_remaining: [0, 59],
  period: [1, 7],
  playoffs: [0, 1],
};

export function encodeShot(model, shot) {
  const values = new Map();
  for (const [key, [min, max]] of Object.entries(numericBounds)) {
    const value = shot[key];
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(`Invalid or missing ${key}: expected an integer from ${min} to ${max}.`);
    }
    values.set(key, value);
  }
  const timeLeft = shot.minutes_remaining * 60 + shot.seconds_remaining;
  if (shot.period > 4 && timeLeft > 300) {
    throw new Error('Overtime has at most 5:00 left on the game clock.');
  }
  values.set('tiempo_restante_seg', timeLeft);
  values.set('es_final_periodo', Number(timeLeft <= 120));

  for (const [field, levels] of Object.entries(model.categories)) {
    if (!Object.hasOwn(levels, shot[field])) {
      throw new Error(`Missing or unrecognized ${field}.`);
    }
    for (const [level, column] of Object.entries(levels)) {
      values.set(column, Number(level === shot[field]));
    }
  }

  for (const [field, [mean, scale]] of Object.entries(model.scaler)) {
    values.set(field, (values.get(field) - mean) / scale);
  }
  return Float32Array.from(model.columns, (column) => {
    const value = values.get(column);
    if (!Number.isFinite(value)) throw new Error(`Missing model feature: ${column}.`);
    return value;
  });
}

export function predictShot(model, shot) {
  let input = encodeShot(model, shot);
  for (const { activation, weights, bias } of model.layers) {
    const next = bias.map((offset, unit) => {
      const score = input.reduce((sum, value, i) => sum + value * weights[i][unit], offset);
      if (activation === 'relu') return Math.max(0, score);
      if (activation === 'sigmoid') return 1 / (1 + Math.exp(-score));
      throw new Error(`Unsupported model activation: ${activation}.`);
    });
    input = Float32Array.from(next);
  }
  return input[0];
}
