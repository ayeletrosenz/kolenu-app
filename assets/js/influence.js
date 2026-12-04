const rows = [...document.querySelectorAll('.bars .bar')];
const labels = rows.map((row) => row.querySelector('.bar-name > span'));

function alignChevron(label) {
  const range = document.createRange();
  range.selectNodeContents(label);
  const lines = [...range.getClientRects()];
  if (!lines.length || !label.offsetWidth) return;

  // Flex reserves room for wrapping. Measure the visible text to close the unused gap.
  const box = label.getBoundingClientRect();
  const textLeft = Math.min(...lines.map(({ left }) => left));
  const scale = box.width / label.offsetWidth;
  label.nextElementSibling.style.translate = `${Math.max(0, (textLeft - box.left) / scale)}px 0`;
}

const labelObserver = new ResizeObserver((entries) => {
  entries.forEach(({ target }) => alignChevron(target));
});
labels.forEach((label) => labelObserver.observe(label));
document.fonts.ready.then(() => labels.forEach(alignChevron));

const n = rows.length;
const bars = document.querySelector('.bars');
const equal = () => rows.map(() => 100 / n);
/* Each topic keeps its split for the session, so returning to it shows what was set before. */
const KEY = `kolenu.influence:${location.pathname.split('/').pop()}`;
const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
/* The split is kept even while the topic has no votes, so it comes back with the first vote. */
let values = Array.isArray(saved) && saved.length === n ? saved : equal();
/* No votes: the list reads like the explanation's topic page and can't be edited. */
let locked = votes[topicIndex] === 0;

const round1 = (v) => Math.round(v * 10) / 10;
const num = (v) => {
  const r = round1(v);
  return Number.isInteger(r) ? `${r}` : r.toFixed(1);
};
const fmt = (v) => `${num(v)}%`;

function render() {
  sessionStorage.setItem(KEY, JSON.stringify(values));
  rows.forEach((row, i) => {
    row.style.setProperty('--pct', values[i]);
    const pct = row.querySelector('button.bar-pct');
    if (pct) pct.textContent = fmt(values[i]);
    const slider = row.querySelector('.bar-row');
    slider.setAttribute('aria-valuenow', values[i].toFixed(1));
    slider.setAttribute('aria-valuetext', fmt(values[i]));
  });
}

/* Others keep their relative proportions from `base`. If they were all at 0,
   the freed space is shared equally between them. */
function setValue(base, i, v) {
  if (locked) return;
  v = Math.min(100, Math.max(0, v));
  const rest = 100 - v;
  const othersSum = base.reduce((s, b, j) => (j === i ? s : s + b), 0);
  values = base.map((b, j) => {
    if (j === i) return v;
    return othersSum > 1e-9 ? (b * rest) / othersSum : rest / (n - 1);
  });
  render();
}

/* Movement beyond this many px turns a tap on the name or number into a drag. */
const TAP_SLOP = 6;

rows.forEach((row, i) => {
  const slider = row.querySelector('.bar-row');
  const nameBtn = row.querySelector('.bar-name');
  const desc = row.querySelector('.bar-desc');

  slider.setAttribute('role', 'slider');
  slider.setAttribute('aria-valuemin', '0');
  slider.setAttribute('aria-valuemax', '100');
  slider.setAttribute('aria-label', nameBtn.querySelector('span').textContent);

  let startX = 0;
  let base = null;
  let dragged = false;

  slider.addEventListener('pointerdown', (e) => {
    if (locked || e.target.closest('input')) return;
    startX = e.clientX;
    base = values.slice();
    dragged = false;
    slider.setPointerCapture(e.pointerId);
  });

  slider.addEventListener('pointermove', (e) => {
    if (!base) return;
    if (!dragged && Math.abs(e.clientX - startX) < TAP_SLOP) return;
    dragged = true;
    bars.classList.add('is-dragging');
    /* RTL: bars grow leftwards, so moving left increases the value. */
    const delta = ((startX - e.clientX) / slider.clientWidth) * 100;
    setValue(base, i, base[i] + delta);
  });

  const end = () => { base = null; bars.classList.remove('is-dragging'); };
  slider.addEventListener('pointerup', end);
  slider.addEventListener('pointercancel', () => { end(); dragged = true; });

  /* Pointer capture retargets the click to the row, so route taps by position. */
  slider.addEventListener('click', (e) => {
    if (locked) return;
    if (dragged) { dragged = false; return; }
    const hit = document.elementsFromPoint(e.clientX, e.clientY);
    if (hit.some((el) => el.classList?.contains('bar-pct'))) startEdit(row, i);
    else if (hit.some((el) => el === nameBtn || nameBtn.contains(el))) toggle();
  });

  function toggle() {
    if (locked) return;
    const open = nameBtn.getAttribute('aria-expanded') !== 'true';
    nameBtn.setAttribute('aria-expanded', String(open));
    desc.hidden = !open;
  }

  /* Tapping the open description folds it back up. */
  desc.addEventListener('click', toggle);

  nameBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(); }
  });

  row.querySelector('button.bar-pct').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); startEdit(row, i, true); }
  });

  slider.addEventListener('keydown', (e) => {
    if (e.target !== slider) return;
    const step = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      setValue(values.slice(), i, values[i] + step);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setValue(values.slice(), i, e.key === 'End' ? 100 : 0);
    }
  });
});

/* fromKeys: opened with Enter/Space on the % button. Only then does focus go back to it when the edit
   closes; after typing on a phone keyboard that would show the orange focus ring on the number. */
function startEdit(row, i, fromKeys = false) {
  const btn = row.querySelector('button.bar-pct');
  if (!btn || locked) return;

  const wrap = document.createElement('label');
  wrap.className = 'bar-pct-edit';
  const input = document.createElement('input');
  input.type = 'text';
  input.inputMode = 'decimal';
  input.enterKeyHint = 'done';
  input.autocomplete = 'off';
  input.value = num(values[i]);
  input.setAttribute('aria-label', row.querySelector('.bar-name span').textContent);
  wrap.append(input, '%');
  btn.replaceWith(wrap);

  input.focus();
  input.select();
  row.scrollIntoView({ block: 'center', behavior: 'smooth' });

  let done = false;
  const finish = (commit, refocus = false) => {
    if (done) return;
    done = true;
    if (commit) {
      const v = parseFloat(input.value.replace(',', '.'));
      if (Number.isFinite(v)) setValue(values.slice(), i, v);
    }
    wrap.replaceWith(btn);
    render();
    if (refocus && fromKeys) btn.focus({ preventScroll: true });
  };

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true, true); }
    else if (e.key === 'Escape') { e.preventDefault(); finish(false, true); }
  });
  input.addEventListener('blur', () => finish(true));
}

const sheet = document.querySelector('.sheet-scrim');
const resetBtn = document.querySelector('.reset');

function openSheet() {
  sheet.hidden = false;
  sheet.querySelector('.primary').focus();
}

function closeSheet() {
  sheet.hidden = true;
  resetBtn.focus();
}

resetBtn.addEventListener('click', () => { if (!locked) openSheet(); });
sheet.querySelector('[data-action="confirm"]').addEventListener('click', () => {
  values = equal();
  render();
  closeSheet();
});
sheet.querySelector('[data-action="cancel"]').addEventListener('click', closeSheet);
sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });

/* ---------- Mode: no votes (reading list) or votes (bars) ---------- */
const note = document.querySelector('.vote-note');
const screenEl = document.querySelector('.screen');

let shownLocked = null;
function applyMode() {
  locked = votes[topicIndex] === 0;
  const changed = locked !== shownLocked;
  shownLocked = locked;
  bars.classList.toggle('bars--locked', locked);
  screenEl.classList.toggle('is-reading', locked);
  note.classList.toggle('is-gone', !locked);
  note.setAttribute('aria-hidden', String(!locked));
  resetBtn.disabled = locked;
  rows.forEach((row) => {
    const slider = row.querySelector('.bar-row');
    const nameBtn = row.querySelector('.bar-name');
    slider.tabIndex = locked ? -1 : 0;
    slider.toggleAttribute('aria-disabled', locked);
    row.querySelector('button.bar-pct').disabled = locked;
    /* Reading: every description shows. Bars: they open one by one. */
    if (!changed) return;
    row.querySelector('.bar-desc').hidden = !locked;
    if (locked) nameBtn.removeAttribute('aria-expanded');
    else nameBtn.setAttribute('aria-expanded', 'false');
  });
}

/* Names for the 0 ↔ 1 morph (styles.css), set only while it runs so they stay out of
   the card ↔ header animation: each stripe grows into its bar. */
function nameForMorph(on) {
  const set = (el, id, cls) => {
    el.style.viewTransitionName = on ? id : '';
    el.style.viewTransitionClass = on && cls ? cls : '';
  };
  rows.forEach((row, i) => {
    set(row, `sub-${i}`);
    set(row.querySelector('.bar-fill'), `fill-${i}`);
    set(row.querySelector('.bar-name > span'), `name-${i}`, 'name');
    set(row.querySelector('.bar-desc'), `desc-${i}`, 'desc');
    set(row.querySelector('.bar-pct'), `pct-${i}`, 'pct');
    set(row.querySelector('.chev'), `chev-${i}`, 'pct');
  });
  set(note, 'vote-note');
}

/* ---------- Votes for this topic, right in the header ---------- */
const count = document.querySelector('.influence-header .count');
const stepper = document.createElement('div');
stepper.className = 'topic-vote';
stepper.setAttribute('role', 'group');
stepper.setAttribute('aria-label', 'קולות לתחום');
stepper.innerHTML = '<button type="button" data-add aria-label="הוספת קול">+</button>';
count.replaceWith(stepper);
stepper.append(count);
stepper.insertAdjacentHTML('beforeend', '<button type="button" data-remove aria-label="הסרת קול">−</button>');
const addBtn = stepper.querySelector('[data-add]');
const removeBtn = stepper.querySelector('[data-remove]');

function renderVotes() {
  const v = votes[topicIndex];
  count.querySelector('b').textContent = v;
  count.setAttribute('aria-label', `${v} קולות`);
  addBtn.disabled = 2 * v + 1 > left();
  removeBtn.disabled = v === 0;
}

function changeVotes(step) {
  const wasLocked = votes[topicIndex] === 0;
  votes[topicIndex] = Math.max(0, votes[topicIndex] + step);
  saveVotes();
  const update = () => { renderVotes(); applyMode(); render(); };
  const morph = wasLocked !== (votes[topicIndex] === 0);
  if (!morph || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  const root = document.documentElement;
  root.classList.add('vt-morph');
  nameForMorph(true);
  document.startViewTransition(update).finished.finally(() => {
    root.classList.remove('vt-morph');
    nameForMorph(false);
  });
}

addBtn.addEventListener('click', () => { if (!addBtn.disabled) changeVotes(1); });
removeBtn.addEventListener('click', () => { if (!removeBtn.disabled) changeVotes(-1); });

/* First paint: no opening animations for descriptions or the note. */
document.documentElement.classList.add('vt-morph');
renderVotes();
applyMode();
render();
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('vt-morph')));

/* Back to this page from the browser's cache: votes may have changed on the voting screen. */
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  const fresh = JSON.parse(sessionStorage.getItem(VOTES_KEY) || 'null');
  if (Array.isArray(fresh) && fresh.length === N) votes = fresh;
  renderVotes();
  applyMode();
  render();
});
