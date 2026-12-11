// Install before first paint so Back and Forward can choose the correct cube face.
(() => {
  const sectionOrder = [
    'index.html', 'about.html', 'statistics.html', 'skills.html', 'experience.html',
    'roadmap.html', 'hire-me.html', 'projects.html', 'github.html', 'contact.html'
  ];
  function sectionIndex(href) {
    if (!href) return -1;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return -1;
    const name = url.pathname.split('/').pop() || 'index.html';
    return sectionOrder.indexOf(name === 'my.html' ? 'index.html' : name);
  }

  window.addEventListener('pagereveal', event => {
    if (!event.viewTransition) return;
    const root = document.documentElement;
    const previous = sectionIndex(window.navigation?.activation?.from?.url || document.referrer);
    const current = sectionIndex(location.href);
    if (previous < 0 || current < 0 || previous === current ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) {
      event.viewTransition.skipTransition();
      return;
    }
    root.dataset.cubeDirection = current < previous ? 'back' : 'forward';
    event.viewTransition.finished.finally(() => { delete root.dataset.cubeDirection; });
  });
})();
