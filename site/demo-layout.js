/* Fit the actual media rectangle, not an object-fit letterbox, so pointer
 * coordinates continue to map correctly to graph and canvas positions. */
(() => {
  const $ = id => document.getElementById(id);
  const compact = () => matchMedia('(max-width: 760px), (max-height: 560px)').matches;
  function settings(open, restore = false) {
    $('playground').classList.toggle('settings-open', open);
    $('settings-toggle').setAttribute('aria-expanded', String(open));
    $('demo-settings').inert = compact() && !open;
    if (open) $('settings-close').focus();
    else if (restore) $('settings-toggle').focus();
  }
  function activity(open) {
    $('activity-panel').hidden = !open;
    $('activity-toggle').setAttribute('aria-expanded', String(open));
    if (open) $('activity-close').focus();
    else $('activity-toggle').focus();
  }
  $('settings-toggle').addEventListener('click', () => settings(!$('playground').classList.contains('settings-open'), true));
  $('settings-close').addEventListener('click', () => settings(false, true));
  $('activity-toggle').addEventListener('click', () => activity($('activity-panel').hidden));
  $('activity-close').addEventListener('click', () => activity(false));
  $('run').addEventListener('click', () => settings(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!$('activity-panel').hidden) activity(false);
      else if ($('playground').classList.contains('settings-open')) settings(false, true);
    }
  });
  function size(element, availableWidth, availableHeight, ratio) {
    const width = Math.max(0, Math.min(availableWidth, availableHeight * ratio));
    element.style.width = `${width}px`;
    element.style.height = `${width / ratio}px`;
  }
  function fit() {
    const stage = $('plot-stage');
    if (!stage.hidden) {
      const mode = $('playground').dataset.mode, width = stage.clientWidth, height = stage.clientHeight;
      if (mode === 'monte') {
        const scale = Math.max(0, Math.min(width / 640, height / 500));
        size($('monte'), scale * 640, scale * 370, 640 / 370);
        size($('convergence'), scale * 640, scale * 130, 640 / 130);
      } else size($(mode), width, height, mode === 'gradient' ? 640 / 410 : 640 / 370);
    }
    document.querySelectorAll('.robot-map').forEach(map => size(map.firstElementChild, map.clientWidth, map.clientHeight, 20 / 15));
    $('demo-settings').inert = compact() && !$('playground').classList.contains('settings-open');
  }
  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; fit(); });
  }
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(schedule);
    observer.observe($('plot-stage'));
    let maps = [];
    const watchMaps = () => {
      maps.forEach(map => observer.unobserve(map));
      maps = [...document.querySelectorAll('.robot-map')];
      maps.forEach(map => observer.observe(map)); schedule();
    };
    new MutationObserver(watchMaps).observe($('robot-grids'), {childList: true});
    watchMaps();
  }
  window.addEventListener('resize', schedule);
  new MutationObserver(schedule).observe($('playground'), {attributes: true, attributeFilter: ['data-mode']});
  settings(false); schedule();
})();
