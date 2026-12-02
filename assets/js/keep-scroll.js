/* The app scrolls inside .screen, not the window, so the browser can't restore the
   position on Back by itself. Save it when leaving and put it back when returning. */
(() => {
  const screen = document.querySelector('.screen');
  if (!screen) return;
  const key = `kolenu.scroll:${location.pathname}`;
  const save = () => sessionStorage.setItem(key, String(screen.scrollTop));
  const restore = () => {
    const y = Number(sessionStorage.getItem(key));
    if (y) screen.scrollTop = y;
  };

  const type = performance.getEntriesByType('navigation')[0]?.type;
  if (type === 'back_forward' || type === 'reload') {
    restore();
    addEventListener('load', restore, { once: true });
  }
  addEventListener('pageshow', (e) => { if (e.persisted) restore(); });
  addEventListener('pagehide', save);
  screen.addEventListener('click', (e) => { if (e.target.closest('a[href]')) save(); });
})();
