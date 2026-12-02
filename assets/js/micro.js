/* PILOT micro-animations (styles in assets/css/micro.css). Self-contained: removing this
   file and micro.css takes them out without touching anything else. */
(() => {
  const restart = (el, cls) => {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
  };

  /* Voting screen: a disabled + gets a shake, with the "not enough tokens" line. */
  document.addEventListener('pointerdown', (e) => {
    const hit = document.elementsFromPoint(e.clientX, e.clientY);
    const add = hit.find((el) => el.matches?.('button[data-add]'));
    if (!add || !add.disabled) return;
    restart(add, 'nudge');
    const reason = add.closest('.w-content, .o-spot')?.querySelector('.price--short');
    if (reason) restart(reason, 'nudge');
  }, true);

  /* Influence pages: bars slide when the reset is confirmed. */
  const bars = document.querySelector('.bars');
  document.querySelector('[data-action="confirm"]')?.addEventListener('click', () => {
    if (!bars) return;
    bars.classList.add('bars--resetting');
    setTimeout(() => bars.classList.remove('bars--resetting'), 400);
  }, true);
})();
