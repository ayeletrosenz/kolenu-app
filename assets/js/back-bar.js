/* Back stays one gesture away on long pages: a slim bar with the page's back (or close)
   button slides in when you scroll up, and slides away when you scroll down or reach
   the top, where the page's own button is visible again. */
(() => {
  const screen = document.querySelector('.screen');
  const source = document.querySelector('.screen .back, .screen .close');
  if (!screen || !source) return;

  const holder = document.createElement('div');
  holder.className = 'back-bar-holder';
  const bar = document.createElement('div');
  bar.className = 'back-bar';
  bar.setAttribute('aria-hidden', 'true');
  const button = source.cloneNode(true);
  button.removeAttribute('id');
  button.removeAttribute('onclick');
  button.tabIndex = -1;
  button.addEventListener('click', (e) => { e.preventDefault(); source.click(); });
  bar.append(button);
  holder.append(bar);
  screen.prepend(holder);

  /* Scroll position at which the page's own icon starts leaving the screen. */
  const icon = source.querySelector('svg') || source;
  const hiddenFrom = () =>
    icon.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop;

  const show = (on) => bar.classList.toggle('is-shown', on);
  let last = screen.scrollTop;
  let height = screen.scrollHeight;
  screen.addEventListener('scroll', () => {
    const y = screen.scrollTop;
    const dy = y - last;
    /* The page got shorter or taller (a description opened or closed) and the browser moved
       the scroll to fit: that isn't the person scrolling, so the bar stays as it is. */
    if (screen.scrollHeight !== height) {
      height = screen.scrollHeight;
      last = y;
      return;
    }
    if (y <= hiddenFrom()) show(false);
    else if (dy < -2) show(true);
    else if (dy > 2) show(false);
    last = y;
  }, { passive: true });
})();
