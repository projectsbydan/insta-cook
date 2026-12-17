let selectedRecipe = 0;
const checked = new Set();
const app = document.querySelector('#app');
const timer = document.querySelector('#timer');
const toolbar = document.querySelector('#toolbar');
const fullscreen = document.querySelector('#fullscreen');
const root = document.documentElement;
const requestFullscreen = root.requestFullscreen ?? root.webkitRequestFullscreen;

const timers = new Map();
const timerStorageKey = 'instacook.timers.v1';
let nextTimerId = 1;
let timerInterval;
const TimerAudioContext = window.AudioContext || window.webkitAudioContext;
const timerSoundControl = document.querySelector('.timer-sound');
let timerAudio;
let view = 'library';
let step = 0;
let swipeStart = null;

function syncFullscreenButton() {
  const active = (document.fullscreenElement ?? document.webkitFullscreenElement) === root;
  fullscreen.hidden = active;
  document.body.classList.toggle('is-fullscreen', active);
}

if (requestFullscreen && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled)) {
  fullscreen.hidden = false;
  document.addEventListener('fullscreenchange', syncFullscreenButton);
  document.addEventListener('webkitfullscreenchange', syncFullscreenButton);
  fullscreen.addEventListener('click', async () => {
    try {
      await requestFullscreen.call(root);
    } catch {
      window.alert('Vollbild ist in diesem Fenster nicht verfügbar.');
    }
  });
}

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function recipeCover({cover, title, symbol}) {
  if (cover) {
    const [src, alt] = cover;
    return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="360" height="640">`;
  }
  return `<div class="placeholder" role="img" aria-label="Platzhalterbild: ${escapeHtml(title)}">
    <span class="placeholder-symbol" aria-hidden="true">${escapeHtml(symbol)}</span>
    <span aria-hidden="true">Platzhalterbild</span>
  </div>`;
}

function photoRow(photos, label) {
  return `<ol class="step-photos" role="list" aria-label="${label}" tabindex="0">
    ${photos.map(([src, alt]) => `<li><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="360" height="640"></li>`).join('')}
  </ol>`;
}

const todayLabel = 'Heute kochen';
const todayKey = 'instacook.today';
const today = new Set();
try {
  const ids = JSON.parse(localStorage.getItem(todayKey));
  if (Array.isArray(ids)) ids.forEach(id => today.add(id));
} catch {
  // Keep the selection in memory if storage is unavailable.
}

function setToday(id, selected) {
  if (selected) today.add(id);
  else today.delete(id);
  try {
    localStorage.setItem(todayKey, JSON.stringify([...today]));
  } catch {
    // The selection still works for this session.
  }
}

const filters = [todayLabel, 'Rind', 'Schwein', 'Hähnchen', 'Eier', 'Vegetarisch', 'Desserts'];
let activeFilter = null;

function matchesFilter(item) {
  if (activeFilter === todayLabel) return today.has(item.id);
  return !activeFilter || item.categories?.includes(activeFilter);
}

function libraryView() {
  return `<div class="stack"><h1 tabindex="-1">Rezeptbuch</h1>
    <div class="recipe-filters" role="group" aria-label="Rezepte filtern">
      ${filters.map(label => `<button data-filter="${label}" aria-pressed="${label === activeFilter}">${label}</button>`).join('')}
    </div>
    ${activeFilter === todayLabel && !recipes.some(matchesFilter)
      ? '<p>Noch keine Rezepte für heute. Tippe bei den Zutaten auf „Heute kochen“.</p>' : ''}
    <div class="recipe-list">
      ${recipes.map((item, index) => `<article class="recipe"${matchesFilter(item) ? '' : ' hidden'}>
        ${recipeCover(item)}
        <div class="stack">
          <h2>${escapeHtml(item.title)}</h2>
          ${today.has(item.id) ? '<strong class="today-mark">✓ Heute kochen</strong>' : ''}
          <p>${escapeHtml(item.description)}${item.sourceUrl ? '' : ' · Beispielrezept'}</p>
          <button class="primary" data-view="detail" data-recipe="${index}" aria-label="Rezept öffnen: ${escapeHtml(item.title)}">Rezept öffnen</button>
        </div>
      </article>`).join('')}
    </div></div>`;
}

function ingredientGroup([group, items], groupIndex) {
  const list = items.map((name, index) => {
    const key = `${selectedRecipe}-${groupIndex}-${index}`;
    return `<li><label>
      <input type="checkbox" data-ingredient="${key}" ${checked.has(key) ? 'checked' : ''}>
      <span>${escapeHtml(name)}</span>
    </label></li>`;
  }).join('');
  return `<section class="ingredient-group">
    <h3>${escapeHtml(group)}</h3>
    <ul class="list">${list}</ul>
  </section>`;
}

function detailView(recipe) {
  const title = escapeHtml(recipe.title);
  const poster = recipe.poster ? `poster="${escapeHtml(recipe.poster)}"` : '';
  const media = recipe.video
    ? `<video controls playsinline preload="none" src="${escapeHtml(recipe.video)}" ${poster} aria-label="Rezeptvideo: ${title}"></video>`
    : recipeCover(recipe);
  return `<div class="stack">
    <h1 tabindex="-1">${title}</h1>
    <div class="actions">
      <button data-view="library">Rezeptbuch</button>
      <button class="primary" data-view="cook">Kochen starten</button>
    </div>
    <div class="detail-layout">
      <section class="ingredients" aria-labelledby="ingredients-title">
        <div class="ingredient-heading">
          <h2 id="ingredients-title">Zutaten</h2>
          <button id="today" aria-pressed="${today.has(recipe.id)}">Heute kochen</button>
        </div>
        <div class="ingredient-groups">${recipe.ingredients.map(ingredientGroup).join('')}</div>
        ${recipe.nutrition ? `<p>${escapeHtml(recipe.nutrition)}</p>` : ''}
      </section>
      <div class="detail-art">${media}</div>
    </div>
  </div>`;
}

function cookView(recipe) {
  const {steps} = recipe;
  const current = steps[step];
  const hasTimer = timers.has(timerKey(recipe.id, step));
  const photos = current.photos ?? (current.photo ? [[current.photo, current.photoAlt]] : []);
  return `<article class="cook">
    <div class="stack">
      <header class="stack"><p>Schritt ${step + 1} von ${steps.length}</p><h1 tabindex="-1">${escapeHtml(current.title)}</h1></header>
      <p class="instruction">${escapeHtml(current.text)}</p>
      ${photos.length ? photoRow(photos, 'Bilder zum Kochschritt') : ''}
    </div>
    <div class="actions">
      ${current.seconds ? `<button id="start" type="button">${timerButtonLabel(current, hasTimer)}</button>` : ''}
      <button data-view="library">Rezeptbuch</button>
      ${step ? '<button id="previous">Zurück</button>' : '<button data-view="detail">Zutaten</button>'}
      <button id="next" class="primary">${step + 1 === steps.length ? 'Fertig' : 'Weiter'}</button>
    </div>
  </article>`;
}

function doneView(recipe) {
  return `<div class="stack"><h1 tabindex="-1">Fertig gekocht!</h1>
    ${recipe.highlights?.length ? photoRow(recipe.highlights, 'Höhepunkte und fertiges Gericht')
      : recipe.finishedPhoto ? `<img class="finished-photo" src="${escapeHtml(recipe.finishedPhoto)}" alt="Fertiges Gericht: ${escapeHtml(recipe.title)}">` : ''}
    <div class="actions">
      ${today.has(recipe.id) ? '<button id="clear-today">Aus „Heute kochen“ entfernen</button>' : ''}
      <button class="primary" data-view="library">Zum Rezeptbuch</button></div></div>`;
}

const views = {library: libraryView, detail: detailView, cook: cookView, done: doneView};

function render(focus = true, direction = 1) {
  const recipe = recipes[selectedRecipe];
  document.body.dataset.view = view;
  app.innerHTML = views[view](recipe);
  const actions = app.querySelector('.actions');
  toolbar.replaceChildren();
  toolbar.hidden = !actions;
  if (actions) toolbar.append(actions);
  app.scrollTop = 0;
  if (focus) {
    app.querySelector('h1').focus({preventScroll:true});
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      app.firstElementChild.animate(
        [{opacity: 0, transform: `translateX(${direction * 16}px)`}, {opacity: 1, transform: 'none'}],
        {duration: 220, easing: 'ease-out'}
      );
    }
  }
}

function timerKey(recipeId, stepIndex) {
  return `${recipeId}:${stepIndex}`;
}

function timerButtonLabel(current, hasTimer) {
  if (hasTimer) return 'Timer zurücksetzen';
  const duration = current.seconds < 60 ? `${current.seconds} Sek.` : `${current.seconds / 60} Min.`;
  return `${duration} Timer starten`;
}

function updateTimerButton() {
  const button = toolbar.querySelector('#start');
  if (button) {
    const recipe = recipes[selectedRecipe];
    button.textContent = timerButtonLabel(recipe.steps[step], timers.has(timerKey(recipe.id, step)));
  }
}

function saveTimers() {
  const entries = Array.from(timers, ([key, {id, remaining, end, alerted}]) => ({
    key, id, remaining, end, alerted,
  }));
  try {
    localStorage.setItem(timerStorageKey, JSON.stringify(entries));
  } catch {
    // Timers still work in memory when the browser blocks storage.
  }
}

function restoreTimers() {
  let entries;
  try {
    entries = JSON.parse(localStorage.getItem(timerStorageKey));
  } catch {
    return;
  }
  if (!Array.isArray(entries)) return;
  for (const saved of entries) {
    if (typeof saved?.key !== 'string' || !/^[a-z0-9-]+:(0|[1-9]\d*)$/.test(saved.key) || timers.has(saved.key)) continue;
    const [recipeId, stepIndex] = saved.key.split(':');
    const current = recipes.find(recipe => recipe.id === recipeId)?.steps[stepIndex];
    if (!current?.seconds || !Number.isSafeInteger(saved.id) || saved.id < 1 ||
        !Number.isFinite(saved.remaining) || (saved.end !== null && !Number.isFinite(saved.end))) continue;
    mountTimer(saved.key, saved.id, current.title, saved.remaining, saved.end, saved.alerted === true);
    nextTimerId = Math.max(nextTimerId, saved.id + 1);
  }
  updateTimers();
}

function mountTimer(key, id, title, remaining, end, alerted) {
  const row = document.createElement('div');
  row.dataset.timer = key;
  row.className = 'timer-inner';
  row.innerHTML = `<strong role="status"></strong>
    <output aria-label="Verbleibende Zeit" aria-live="off"></output>
    <div class="timer-controls">
      <button data-action="pause">Pause</button>
      <button data-action="clear">Beenden</button>
    </div>`;
  const entry = {
    id, title, remaining, end, alerted, row,
    label: row.querySelector('strong'),
    clock: row.querySelector('output'),
    pause: row.querySelector('[data-action="pause"]'),
  };
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', `Timer ${id}: ${title}`);
  if (!timers.size) timerInterval = setInterval(updateTimers, 250);
  timers.set(key, entry);
  timer.hidden = false;
  timer.append(row);
  return entry;
}

function startTimer() {
  const recipe = recipes[selectedRecipe];
  const current = recipe.steps[step];
  const key = timerKey(recipe.id, step);
  const existing = timers.get(key);
  if (existing && !window.confirm(`Timer „${current.title}“ zurücksetzen?`)) return;

  const now = Date.now();
  const remaining = current.seconds * 1000;
  const entry = existing || mountTimer(key, nextTimerId++, current.title, remaining, now + remaining, false);
  entry.remaining = remaining;
  entry.end = now + remaining;
  entry.alerted = false;
  unlockTimerAudio();
  updateTimer(entry, now);
  saveTimers();
  updateTimerButton();
  entry.pause.focus();
}

function unlockTimerAudio() {
  if (!TimerAudioContext) return;
  if (!timerAudio || timerAudio.state === 'closed') {
    timerAudio = new TimerAudioContext();
    timerAudio.addEventListener('statechange', updateTimers);
  }
  if (timerAudio.state !== 'running') timerAudio.resume().then(updateTimers).catch(() => {});
}

function playTimerSound() {
  if (timerAudio?.state !== 'running') return false;
  const start = timerAudio.currentTime + 0.02;
  for (const [offset, frequency] of [[0, 660], [0.24, 880], [0.48, 1047], [0.95, 660], [1.19, 880], [1.43, 1047]]) {
    const note = timerAudio.createOscillator();
    const volume = timerAudio.createGain();
    const onset = start + offset;
    note.type = 'triangle';
    note.frequency.value = frequency;
    volume.gain.setValueAtTime(0.001, onset);
    volume.gain.exponentialRampToValueAtTime(0.38, onset + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, onset + 0.22);
    note.connect(volume);
    volume.connect(timerAudio.destination);
    note.addEventListener('ended', () => {
      note.disconnect();
      volume.disconnect();
    }, {once: true});
    note.start(onset);
    note.stop(onset + 0.23);
  }
  return true;
}

function updateTimer(entry, now) {
  if (entry.end !== null) entry.remaining = entry.end - now;
  const overdue = entry.remaining <= 0;
  const seconds = Math.abs(Math.ceil(entry.remaining / 1000));
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(seconds % 60).padStart(2, '0');
  const sign = overdue && seconds > 0 ? '−' : '';
  const time = `${sign}${minutes}:${remainder}`;
  if (entry.clock.value !== time) entry.clock.value = time;
  entry.row.classList.toggle('is-overdue', overdue);
  const title = overdue
    ? `${entry.id}. ${entry.title} · Timer abgelaufen`
    : `${entry.id}. ${entry.title}`;
  if (entry.label.textContent !== title) {
    entry.label.textContent = title;
    entry.clock.setAttribute('aria-label', overdue ? 'Zeit seit Ablauf' : 'Verbleibende Zeit');
  }
  const action = entry.end === null ? 'Fortsetzen' : 'Pause';
  if (entry.pause.textContent !== action) entry.pause.textContent = action;
}

function updateTimers() {
  timerSoundControl.hidden = !TimerAudioContext || timerAudio?.state === 'running';
  const now = Date.now();
  const ringing = [];
  for (const entry of timers.values()) {
    updateTimer(entry, now);
    if (entry.remaining <= 0 && !entry.alerted) ringing.push(entry);
  }
  if (ringing.length && playTimerSound()) {
    for (const entry of ringing) entry.alerted = true;
    saveTimers();
  }
}

function readRoute(focus = false) {
  const oldView = view;
  const oldStep = step;
  const match = /^#(rezept|kochen|fertig)\/([a-z0-9-]+)(?:\/([1-9]\d*))?$/.exec(location.hash);
  const recipeIndex = match ? recipes.findIndex(recipe => recipe.id === match[2]) : -1;
  view = 'library';
  selectedRecipe = 0;
  step = 0;
  if (recipeIndex !== -1) {
    const [, route, , stepNumber] = match;
    const requestedStep = Number(stepNumber) - 1;
    if (route === 'kochen' && requestedStep >= 0 && requestedStep < recipes[recipeIndex].steps.length) {
      view = 'cook';
      step = requestedStep;
    } else if (route === 'rezept' && !stepNumber) {
      view = 'detail';
    } else if (route === 'fertig' && !stepNumber) {
      view = 'done';
    }
    if (view !== 'library') selectedRecipe = recipeIndex;
  }
  const goingBack = view === 'library' || (view === 'detail' && oldView === 'cook') ||
    (view === 'cook' && (oldView === 'done' || (oldView === 'cook' && step < oldStep)));
  render(focus, goingBack ? -1 : 1);
}

function navigate(nextView, recipeIndex = selectedRecipe, nextStep = 0) {
  const id = recipes[recipeIndex].id;
  const routes = {
    library: '#rezeptbuch',
    detail: `#rezept/${id}`,
    cook: `#kochen/${id}/${nextStep + 1}`,
    done: `#fertig/${id}`,
  };
  const hash = routes[nextView];
  if (location.hash === hash) return;
  location.hash = hash;
}

function moveStep(direction) {
  const next = step + direction;
  if (next < 0 || next >= recipes[selectedRecipe].steps.length) return;
  navigate('cook', selectedRecipe, next);
}

window.addEventListener('hashchange', () => readRoute(true));
document.addEventListener('visibilitychange', updateTimers);
for (const eventType of ['click', 'keydown']) {
  document.addEventListener(eventType, () => {
    if (timers.size) unlockTimerAudio();
  });
}

app.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch') return;
  swipeStart = null;
  if (view !== 'cook' || !event.isPrimary || event.target.closest('button, a, input, .step-photos')) return;
  swipeStart = {id: event.pointerId, x: event.clientX, y: event.clientY};
});

app.addEventListener('pointercancel', () => { swipeStart = null; });

app.addEventListener('pointerup', (event) => {
  if (!swipeStart || event.pointerId !== swipeStart.id) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = null;
  if (view === 'cook' && Math.abs(dx) >= 55 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
    moveStep(dx < 0 ? 1 : -1);
  }
});

document.addEventListener('change', (event) => {
  if (!event.target.matches('[data-ingredient]')) return;
  const index = event.target.dataset.ingredient;
  if (event.target.checked) checked.add(index);
  else checked.delete(index);
});
document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  if (button.id === 'today') {
    const id = recipes[selectedRecipe].id;
    setToday(id, !today.has(id));
    button.setAttribute('aria-pressed', today.has(id));
  } else if (button.id === 'clear-today') {
    setToday(recipes[selectedRecipe].id, false);
    button.nextElementSibling.focus();
    button.remove();
  } else if (button.dataset.filter) {
    const filter = button.dataset.filter;
    activeFilter = activeFilter === filter ? null : filter;
    app.innerHTML = libraryView();
    app.querySelector(`[data-filter="${filter}"]`).focus({ preventScroll: true });
  } else if (button.dataset.view) {
    navigate(button.dataset.view, Number(button.dataset.recipe ?? selectedRecipe));
  } else if (button.id === 'next' || button.id === 'previous') {
    if (button.id === 'next' && step === recipes[selectedRecipe].steps.length - 1) {
      navigate('done');
    } else {
      moveStep(button.id === 'next' ? 1 : -1);
    }
  } else if (button.id === 'start') {
    startTimer();
  } else if (button.dataset.action) {
    const key = button.closest('[data-timer]').dataset.timer;
    const entry = timers.get(key);
    if (!entry) return;
    if (button.dataset.action === 'pause') {
      const now = Date.now();
      if (entry.end === null) {
        entry.end = now + entry.remaining;
      } else {
        entry.remaining = entry.end - now;
        entry.end = null;
      }
      updateTimer(entry, now);
    } else {
      timers.delete(key);
      entry.row.remove();
      timer.hidden = timers.size === 0;
      if (!timers.size) clearInterval(timerInterval);
      updateTimerButton();
      const nextControl = timer.querySelector('.timer-inner button');
      (nextControl || toolbar.querySelector('#start') || app.querySelector('h1')).focus();
    }
    saveTimers();
  }
});
restoreTimers();
readRoute();
