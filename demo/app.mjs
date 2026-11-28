import { predictShot } from './model.mjs';
import { displayGameClock, displayShotClock, isScoreAllowed, opponentsFor } from './scoreboard.mjs';
import { modelMakesShot, shotFrame, shotIllustration } from './shot-visual.mjs';
import { findShots } from './history.mjs';
import { court, hoop, snapShot } from './court.mjs';
import { strings, shotAction, shotArea, shotRange, shotZone } from './i18n.mjs';

const select = (selector) => document.querySelector(selector);
const form = select('.workbench form');
const periods = [...document.querySelectorAll('input[name="period"]')];
const overtime = select('#overtime');
const overtimeCurrent = select('#overtime-current');
const activePreset = select('#active-preset');
const getPeriod = () => Number(periods.find((input) => input.checked)?.value);
const minutes = select('#minutes');
const seconds = select('#seconds');
const output = select('output');
const error = select('#error');
const status = select('#history-status');
const matches = select('#matches');
const scorebook = select('#scorebook');
const svg = select('#shot-court');
const caption = select('#court-caption');
const languageControls = select('#language-controls');
const languageChoices = [...languageControls.querySelectorAll('[data-language]')];
const reset = select('#reset-location');
const presetList = select('#presets');
const possession = select('#possession-seconds');
const scoreInputs = [select('#lakers-points'), select('#opponent-points'), possession];
const previewBall = select('#preview-ball');
const previewPlayer = select('#preview-player');
const previewTrail = select('#preview-trail');
const opponentPicker = select('#opponent-picker');
const scoreFeedback = select('#score-feedback');
const acceptedScores = new Map();
let scoreMessage = '';
let animation = null;
const courtMap = select('#court-map');
const previewStage = select('#shot-preview');
const previewHome = previewStage.parentElement;
const previewOutcome = select('#preview-outcome');
const resultsReplay = select('#results-replay');
const results = select('#shot-results');
const calculate = select('#calculate-shot');
let language = 'en';
try {
  if (localStorage.getItem('shot-lab-language') === 'es') language = 'es';
} catch {}
const t = () => strings[language];
const formatProbability = (probability) => new Intl.NumberFormat(t().locale, {
  style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(probability);

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function translate() {
  document.documentElement.lang = language;
  document.title = t().title;
  document.querySelectorAll('[data-text]').forEach((element) => {
    element.textContent = t()[element.dataset.text];
  });
  const wholeNumber = new Intl.NumberFormat(t().locale);
  document.querySelectorAll('[data-report-number]').forEach((element) => {
    element.textContent = wholeNumber.format(Number(element.dataset.reportNumber));
  });
  document.querySelectorAll('[data-report-count]').forEach((element) => {
    element.textContent = t().reportCount(wholeNumber.format(Number(element.dataset.reportCount)));
  });
  document.querySelectorAll('[data-report-percent]').forEach((element) => {
    element.textContent = formatProbability(Number(element.dataset.reportPercent) / 100);
  });
  periods.forEach((input, index) => {
    input.setAttribute('aria-label', t().periods[index]);
    input.nextElementSibling.textContent = t().round(index + 1);
  });
  languageControls.setAttribute('aria-label', t().language);
  for (const choice of languageChoices) {
    choice.setAttribute('aria-pressed', String(choice.dataset.language === language));
  }
}

function updateScoreboard() {
  const period = getPeriod();
  const time = displayGameClock(period, minutes.valueAsNumber, seconds.valueAsNumber);
  const shotClock = displayShotClock(possession.valueAsNumber);
  select('#board-period').textContent = Number.isInteger(period) ? t().round(period) : '—';
  select('#board-time').textContent = time;
  select('#backboard-time').textContent = time;
  select('#backboard-possession').textContent = shotClock;
  scoreFeedback.textContent = scoreMessage ? t()[scoreMessage] : '';
}

function setPreviewFrame(player, ball) {
  previewPlayer.setAttribute('transform', `translate(${player.x} ${player.y})`);
  previewBall.setAttribute('cx', ball.x);
  previewBall.setAttribute('cy', ball.y);
}

function cancelShot() {
  if (animation !== null) {
    cancelAnimationFrame(animation);
    animation = null;
  }
  courtMap.hidden = false;
  previewStage.hidden = true;
  previewOutcome.hidden = true;
  if (previewStage.parentElement !== previewHome) previewHome.append(previewStage);
}

function renderShotPreview(shot, made) {
  const diagram = shotIllustration(shot, { made });
  select('#preview-pose').setAttribute('d', diagram.pose);
  previewTrail.setAttribute('d', diagram.trajectory);
  select('#preview-description').textContent = t().shotExamples[diagram.kind];
  const { player, heldBall } = shotFrame(diagram, 0);
  setPreviewFrame(player, heldBall);
  return diagram;
}

function moveMarker({ x, y }) {
  for (const id of ['marker', 'marker-halo', 'grab-handle']) {
    const marker = select(`#${id}`);
    marker.setAttribute('cx', hoop.x + x);
    marker.setAttribute('cy', hoop.y + y);
    marker.removeAttribute('hidden');
  }
}

function showShot(shot, original) {
  select('#context').textContent = t().seasonLine(shot);
  const values = [
    shotAction(language, shot.action_type), shotAction(language, shot.combined_shot_type),
    t().pointLabels[Number(shot.shot_type.startsWith('3'))], t().distance(shot.shot_distance),
    `${shot.loc_x}, ${shot.loc_y}`, shotArea(language, shot.shot_zone_area), shotZone(language, shot.shot_zone_basic), shotRange(language, shot.shot_zone_range),
  ];
  select('#fixed').replaceChildren(...t().labels.flatMap((label, i) => [
    node('dt', label), node('dd', values[i]),
  ]));
  moveMarker({ x: shot.loc_x, y: shot.loc_y });
  const actionChanged = shot.action_type !== original.action_type;
  caption.textContent = `${t().distance(shot.shot_distance)} · ${shotZone(language, shot.shot_zone_basic)}`;
  if (actionChanged) caption.textContent += t().cornerAction(shotAction(language, shot.action_type));
}

function clearHistory() {
  matches.replaceChildren();
  scorebook.hidden = true;
}

function showHistory(archive, shot) {
  if (!archive) {
    status.textContent = t().noArchive;
    return;
  }
  const { exactCount, records } = findShots(archive, shot);
  status.textContent = exactCount
    ? t().exact(exactCount) + (exactCount > records.length ? t().firstThree : '')
    : t().closest(records.length);
  scorebook.hidden = records.length === 0;
  matches.replaceChildren(...records.map((record) => {
    const item = node('li', undefined, 'match');
    const result = t().outcomeLabels[record.shot_made_flag ?? 2];
    const round = t().round(record.period);
    const clock = `${record.minutes_remaining}:${String(record.seconds_remaining).padStart(2, '0')}`;
    const zone = shotZone(language, record.shot_zone_basic);
    const points = t().pointLabels[Number(record.shot_type.startsWith('3'))];
    const game = node('div', undefined, 'match-game');
    const date = new Intl.DateTimeFormat(t().locale, {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    }).format(new Date(`${record.game_date}T00:00:00Z`));
    game.append(
      node('strong', record.matchup),
      node('p', date),
      node('p', t().clockLine(round, clock, record.playoffs ? t().playoffs : t().regular)),
    );
    const detail = node('div', undefined, 'match-detail');
    detail.append(
      node('h3', shotAction(language, record.action_type)),
      node('p', `${t().distance(record.shot_distance)} · ${zone} · ${points}`),
      node('small', t().shotId(record.shot_id)),
    );
    item.append(game, detail, node('span', result, `outcome outcome-${record.shot_made_flag}`));
    return item;
  }));
}

async function loadJson(name) {
  const response = await fetch(`./${name}`);
  if (!response.ok) throw new Error(`Could not load ${name}.`);
  return response.json();
}

function clampPoint({ x, y }) {
  return {
    x: Math.max(court.left, Math.min(x, court.right)),
    y: Math.max(court.top, Math.min(y, court.bottom)),
  };
}

function localPoint(event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return { x: point.x - hoop.x, y: point.y - hoop.y };
}

function bindCourt(onPlace, restore, getOrigin) {
  let pointer = null;
  svg.addEventListener('pointerdown', (event) => {
    if (pointer !== null || event.button !== 0) return;
    const target = localPoint(event);
    if (!target || target.x < court.left || target.x > court.right + 2 ||
        target.y < court.top || target.y > court.bottom) return;
    pointer = event.pointerId;
    svg.setPointerCapture(pointer);
    moveMarker(clampPoint(target));
  });
  svg.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer) return;
    const target = localPoint(event);
    if (target) moveMarker(clampPoint(target));
  });
  svg.addEventListener('pointerup', (event) => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    const target = localPoint(event);
    if (target) onPlace(clampPoint(target));
    else restore();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    svg.addEventListener(type, (event) => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      restore();
    });
  }
  const offsets = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
  svg.addEventListener('keydown', (event) => {
    const delta = offsets[event.key];
    if (!delta) return;
    event.preventDefault();
    const origin = getOrigin();
    onPlace(clampPoint({ x: origin.x + delta[0], y: origin.y + delta[1] }));
  });
}

let onTranslate = () => {
  select('#context').textContent = t().loading;
  output.value = t().loading;
  status.textContent = t().archiveLoading;
  select('#court-help').textContent = t().courtHelp;
};
translate();
onTranslate();
for (const choice of languageChoices) {
  choice.addEventListener('click', () => {
    language = choice.dataset.language;
    try { localStorage.setItem('shot-lab-language', language); } catch {}
    translate();
    onTranslate();
  });
}

async function init() {
  const localArchive = document.documentElement.hasAttribute('data-local-archive');
  const [model, archive] = await Promise.all([
    loadJson('model.json'), localArchive ? loadJson('history.json').catch(() => null) : null,
  ]);
  let selected = model.presets[0].shot;
  let original = selected;
  let opponent = original.opponent;
  let aim = { x: selected.loc_x, y: selected.loc_y };
  function showEnding(made) {
    previewOutcome.textContent = made ? t().previewMade : t().previewMissed;
    previewOutcome.dataset.outcome = made ? 'made' : 'missed';
    previewOutcome.hidden = false;
  }

  function finishShot(shot, probability, made) {
    const formatted = formatProbability(probability);
    courtMap.hidden = false;
    resultsReplay.append(previewStage);
    previewStage.hidden = false;
    output.value = formatted;
    select('#result-classification').textContent = made ? t().predictionMade : t().predictionMissed;
    select('#result-probability').textContent = t().modelChance(formatted);
    try {
      showHistory(archive, shot);
    } catch {
      status.textContent = t().searchError;
      clearHistory();
    }
    if (!results.open) results.showModal();
  }

  function runShot() {
    cancelShot();
    const shot = {
      ...selected,
      opponent,
      period: getPeriod(),
      minutes_remaining: minutes.valueAsNumber,
      seconds_remaining: seconds.valueAsNumber,
    };
    let probability;
    try {
      probability = predictShot(model, shot);
    } catch {
      output.value = t().noEstimate;
      error.textContent = t().invalidClock;
      return;
    }
    error.textContent = '';
    clearHistory();
    const made = modelMakesShot(probability);
    const diagram = renderShotPreview(shot, made);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPreviewFrame(shotFrame(diagram, diagram.duration).player, diagram.end);
      showEnding(made);
      finishShot(shot, probability, made);
      return;
    }
    courtMap.hidden = true;
    previewStage.hidden = false;
    output.value = t().shooting;
    previewStage.scrollIntoView({ block: 'nearest' });
    const length = previewTrail.getTotalLength();
    let started;
    const tick = (timestamp) => {
      started ??= timestamp;
      const time = timestamp - started;
      const { player, heldBall, flight } = shotFrame(diagram, Math.min(time, diagram.duration));
      const ball = flight === null ? heldBall : previewTrail.getPointAtLength(flight * length);
      setPreviewFrame(player, ball);
      if (time >= diagram.duration && previewOutcome.hidden) showEnding(made);
      if (time < diagram.duration + 900) {
        animation = requestAnimationFrame(tick);
      } else {
        animation = null;
        finishShot(shot, probability, made);
      }
    };
    animation = requestAnimationFrame(tick);
  }

  results.addEventListener('close', () => {
    cancelShot();
    calculate.focus();
  });

  function applyLocation(shot) {
    selected = shot;
    reset.disabled = !archive || selected === original;
    showShot({ ...shot, opponent }, original);
    markDirty();
  }

  function updatePeriodLabel() {
    const value = getPeriod();
    overtimeCurrent.textContent = value > 4 ? t().round(value) : '';
  }

  function updatePresetLabel() {
    activePreset.textContent = `${shotAction(language, original.action_type)} · ${t().distance(original.shot_distance)}`;
  }

  function clearScore() {
    for (const input of scoreInputs) {
      input.value = '';
      acceptedScores.set(input, '');
    }
    scoreMessage = '';
    updateScoreboard();
  }

  function chooseOpponent(value) {
    if (value === opponent) return;
    opponent = value;
    select('#score-opponent').textContent = opponent;
    clearScore();
    showShot({ ...selected, opponent }, original);
    markDirty();
  }

  function updateOpponentOptions(shot) {
    const choices = opponentsFor(archive, model, shot);
    opponentPicker.hidden = choices.length < 2;
    opponentPicker.open = false;
    select('#opponents').replaceChildren(...choices.map((name) => {
      const label = node('label', undefined, 'opponent-option');
      const input = node('input');
      input.type = 'radio';
      input.name = 'opponent';
      input.value = name;
      input.checked = name === opponent;
      input.addEventListener('change', () => chooseOpponent(name));
      label.append(input, node('span', name));
      return label;
    }));
  }

  function loadPreset(shot) {
    original = shot;
    opponent = shot.opponent;
    select('#score-opponent').textContent = opponent;
    clearScore();
    updateOpponentOptions(shot);
    aim = { x: shot.loc_x, y: shot.loc_y };
    for (const input of periods) input.checked = Number(input.value) === shot.period;
    overtime.open = shot.period > 4;
    updatePeriodLabel();
    updatePresetLabel();
    minutes.value = shot.minutes_remaining;
    seconds.value = shot.seconds_remaining;
    updateScoreboard();
    applyLocation(shot);
  }

  function markDirty() {
    cancelShot();
    updateScoreboard();
    updatePeriodLabel();
    output.value = t().ready;
    clearHistory();
    error.textContent = '';
  }

  const missExample = model.presets
    .map(({ id, shot }) => ({ id, distance: shot.shot_distance, probability: predictShot(model, shot) }))
    .filter(({ probability }) => !modelMakesShot(probability))
    .sort((a, b) => b.distance - a.distance)[0];

  const presetNames = model.presets.map(({ id, shot }, index) => {
    const choice = node('label', undefined, 'preset');
    const control = node('input');
    control.type = 'radio';
    control.name = 'preset';
    control.value = id;
    control.checked = index === 0;
    control.addEventListener('change', () => loadPreset(shot));
    const name = node('span', undefined, 'preset-name');
    const label = node('strong');
    const meta = node('small');
    name.append(label, meta);
    choice.append(control, name);
    presetList.append(choice);
    return { label, meta, shot, id };
  });

  onTranslate = () => {
    updateScoreboard();
    updatePresetLabel();
    updatePeriodLabel();
    select('#court-help').textContent = archive ? t().courtHelp : t().courtUnavailable;
    for (const { label, meta, shot, id } of presetNames) {
      label.textContent = shotAction(language, shot.action_type);
      meta.textContent = `${t().distance(shot.shot_distance)} · #${id}`;
      if (id === missExample?.id) meta.textContent += ` · ${t().missExample(formatProbability(missExample.probability))}`;
    }
    showShot({ ...selected, opponent }, original);
    markDirty();
  };
  if (archive) {
    svg.removeAttribute('aria-disabled');
    bindCourt((target) => {
      aim = target;
      const shot = snapShot(archive, model, original, aim);
      if (shot) applyLocation(shot);
      else {
        showShot({ ...selected, opponent }, original);
        caption.textContent = t().noSpot;
      }
    }, () => showShot({ ...selected, opponent }, original), () => aim);
  } else {
    svg.tabIndex = -1;
  }
  reset.addEventListener('click', () => {
    aim = { x: original.loc_x, y: original.loc_y };
    applyLocation(original);
  });
  select('.game-clock').addEventListener('input', markDirty);
  for (const input of scoreInputs) {
    acceptedScores.set(input, '');
    input.addEventListener('input', () => {
      const validValue = input === possession
        ? displayShotClock(input.valueAsNumber) !== '—'
        : isScoreAllowed(input.valueAsNumber);
      if ((input.value === '' && !input.validity.badInput) || validValue) {
        if (validValue) input.value = String(input.valueAsNumber);
        acceptedScores.set(input, input.value);
        scoreMessage = '';
      } else {
        input.value = acceptedScores.get(input);
        scoreMessage = input === possession ? 'shotClockRange' : 'scoreRange';
      }
      updateScoreboard();
    });
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    runShot();
  });
  loadPreset(original);
  onTranslate();
  select('#controls').disabled = false;
}

init().catch(() => {
  onTranslate = () => {
    output.value = t().noModel;
    status.textContent = t().noSearch;
    select('#court-help').textContent = t().courtUnavailable;
    error.textContent = t().loadError;
  };
  onTranslate();
});
