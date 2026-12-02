(() => {
  const viewport = window.visualViewport;
  if (!viewport) return;

  function fitViewport() {
    // Pinch zoom should magnify the app without resizing its layout.
    if (viewport.scale !== 1 || viewport.height <= 0) return;
    document.documentElement.style.setProperty('--visible-viewport-height', `${viewport.height}px`);
  }

  function restoreViewport() {
    fitViewport();
    requestAnimationFrame(fitViewport);
  }

  viewport.addEventListener('resize', fitViewport);
  window.addEventListener('resize', fitViewport);
  window.addEventListener('pageshow', restoreViewport);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) restoreViewport();
  });
  fitViewport();
})();
