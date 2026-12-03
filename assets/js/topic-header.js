const topicHeader = document.querySelector('.influence-header');
const topicIndex = TOPICS.findIndex(({ slug }) => slug === topicHeader.dataset.topic);
const topicColor = TOPICS[topicIndex].c;
const isTopicReading = topicHeader.hasAttribute('data-vote-reading');
const fromBallot = new URLSearchParams(location.search).get('from') === 'vote';

topicHeader.closest('.device-bezel').style.setProperty('--topic-accent', topicColor);

/* Card ↔ header animation with the voting wheel: hold the top strip plain while it runs
   (styles in topic-transition.css). */
const isWheel = (url) => /\/drafts\/4-wheel\.html/.test(url || '');
const holdStrip = (transition) => {
  document.documentElement.classList.add('vt-card');
  transition.finished.finally(() => document.documentElement.classList.remove('vt-card'));
};
/* Arriving: the strip fills just as the card reaches the top (the card takes 200ms). */
addEventListener('pagereveal', (e) => {
  if (!e.viewTransition || !isWheel(window.navigation?.activation?.from?.url)) return;
  holdStrip(e.viewTransition);
  e.viewTransition.ready.then(() => {
    setTimeout(() => document.documentElement.classList.remove('vt-card'), 140);
  }, () => {});
});
addEventListener('pageswap', (e) => {
  if (e.viewTransition && isWheel(e.activation?.entry?.url)) holdStrip(e.viewTransition);
});

if (!isTopicReading || fromBallot) {
  topicHeader.querySelector('.topic-count-row').insertAdjacentHTML('beforeend', countHTML(topicIndex, 'xl'));
}

if (isTopicReading && fromBallot) {
  const back = topicHeader.querySelector('.back');
  back.href = 'drafts/4-wheel.html';
  back.querySelector('span').textContent = 'חזרה להצבעה';
}

// Colours that read as one family. Neighbouring subtopics never get two of these,
// and the first subtopic never matches the family of the header above it.
const NEAR = {
  red: ['orange', 'magenta', 'pink', 'brown'],
  orange: ['red', 'yellow', 'brown'],
  yellow: ['orange', 'lime'],
  lime: ['yellow', 'green'],
  green: ['lime', 'teal'],
  teal: ['green', 'sky'],
  sky: ['teal', 'blue'],
  blue: ['sky', 'purple'],
  purple: ['blue', 'magenta', 'pink'],
  magenta: ['purple', 'pink', 'red'],
  pink: ['magenta', 'purple', 'red'],
  brown: ['orange', 'red'],
};
const hue = (color) => /--([a-z]+)/.exec(color)[1];
const clash = (a, b) => a === b || NEAR[hue(a)].includes(hue(b));
const rowCount = document.querySelectorAll('.subtopics > li, .bars > .bar').length;
const fits = (list) => list.every((c, i) => !clash(c, i ? list[i - 1] : topicColor));

// One random order per topic for the session, shared by the reading page and the influence page.
const paletteKey = `kolenu.subtopic-colors.v2:${TOPICS[topicIndex].slug}`;
const pool = TOPICS.map(({ c }) => c)
  .filter((color) => ![topicColor, 'var(--blue)', 'var(--brown)'].includes(color));

function pickColors() {
  for (let attempt = 0; attempt < 500; attempt++) {
    const left = [...pool];
    const picked = [];
    while (picked.length < rowCount) {
      const prev = picked.length ? picked[picked.length - 1] : topicColor;
      const options = left.filter((c) => !clash(c, prev));
      if (!options.length) break;
      const choice = options[Math.floor(Math.random() * options.length)];
      picked.push(choice);
      left.splice(left.indexOf(choice), 1);
    }
    if (picked.length === rowCount) return picked;
  }
  return pool.slice(0, rowCount);
}

let subtopicColors = JSON.parse(sessionStorage.getItem(paletteKey) || 'null');
if (!Array.isArray(subtopicColors) || subtopicColors.length !== rowCount ||
    !subtopicColors.every((c) => pool.includes(c)) || !fits(subtopicColors)) {
  subtopicColors = pickColors();
  sessionStorage.setItem(paletteKey, JSON.stringify(subtopicColors));
}

document.querySelectorAll('.subtopics > li, .bars > .bar').forEach((row, i) => {
  row.style.setProperty('--color', subtopicColors[i]);
});
