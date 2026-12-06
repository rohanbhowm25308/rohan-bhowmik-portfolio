/* 3D workspace motion - framework-free, runs after dashboard app.js.
   Every view rebuild causes a fresh, staggered pop-in. Includes scroll reveal,
   subtle pointer tilt, dialog entrances, and a motion accessibility toggle. */
(function () {
  'use strict';
  const root = document.documentElement;
  const workspace = document.getElementById('page-content');
  const toggle = document.getElementById('motion-toggle');
  if (!workspace) return;
  const systemReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canTilt = window.matchMedia('(hover: hover) and (pointer: fine)');
  let stored = null;
  try { stored = window.localStorage.getItem('sef-spatial-motion'); } catch (_) {}
  let enabled = stored === null ? !systemReduced.matches : stored === 'on';
  let observer = null;
  let scheduled = false;

  function syncToggle() {
    root.classList.toggle('motion-disabled', !enabled);
    root.classList.toggle('motion-force-on', enabled && systemReduced.matches && stored === 'on');
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = enabled ? 'Turn off 3D transitions' : 'Turn on 3D transitions';
    toggle.innerHTML = '<span class="motion-star" aria-hidden="true">✦</span>' + (enabled ? ' 3D motion on' : ' Motion off');
  }
  function reveal(element) {
    if (!element.isConnected || element.classList.contains('pop-in') || element.classList.contains('depth-ready')) return;
    element.classList.remove('pop-pending');
    if (!enabled) { element.style.opacity = ''; return; }
    element.classList.add('pop-in');
    element.addEventListener('animationend', function done(event) {
      if (event.target !== element || event.animationName !== 'sef-panel-arrive') return;
      element.removeEventListener('animationend', done);
      element.classList.remove('pop-in');
      element.classList.add('depth-ready');
      element.style.willChange = 'auto';
    });
  }
  function prepareObserver() {
    if (observer) observer.disconnect();
    if (!enabled || !('IntersectionObserver' in window)) { observer = null; return; }
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          reveal(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '35px 0px 25px 0px' });
  }
  function addTilt(card) {
    if (card.dataset.tiltReady) return;
    card.dataset.tiltReady = '1';
    let raf = 0;
    card.addEventListener('pointermove', event => {
      if (!enabled || !canTilt.matches || !card.classList.contains('depth-ready')) return;
      if (event.pointerType === 'touch') return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const box = card.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) return;
        const x = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
        const y = Math.max(0, Math.min(1, (event.clientY - box.top) / box.height));
        const tilt = card.classList.contains('panel') ? 1.2 : 3.4;
        card.style.setProperty('--ry', ((x - .5) * tilt * 2).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((.5 - y) * tilt * 2).toFixed(2) + 'deg');
        card.style.setProperty('--pointer-x', (x * 100).toFixed(1) + '%');
        card.style.setProperty('--pointer-y', (y * 100).toFixed(1) + '%');
        card.classList.add('is-tilting');
      });
    }, { passive: true });
    card.addEventListener('pointerleave', () => {
      cancelAnimationFrame(raf);
      card.classList.remove('is-tilting');
      card.style.removeProperty('--rx');
      card.style.removeProperty('--ry');
      card.style.removeProperty('--pointer-x');
      card.style.removeProperty('--pointer-y');
    });
  }
  function scan() {
    scheduled = false;
    const elements = Array.from(workspace.querySelectorAll('.page-heading, .stat-card, .panel, .agent-card, .module-card, .callout'));
    elements.forEach((element, index) => {
      if (element.dataset.popPrepared) return;
      element.dataset.popPrepared = '1';
      element.style.setProperty('--pop-delay', Math.min(425, (index % 7) * 69) + 'ms');
      if (element.classList.contains('page-heading')) element.classList.add('pop-heading');
      if (element.matches('.stat-card, .panel, .agent-card, .module-card')) addTilt(element);
      if (!enabled) return;
      element.classList.add('pop-pending');
      if (observer) observer.observe(element);
      else reveal(element);
    });
  }
  function queueScan() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(scan);
  }
  if (toggle) {
    toggle.addEventListener('click', () => {
      enabled = !enabled;
      stored = enabled ? 'on' : 'off';
      try { window.localStorage.setItem('sef-spatial-motion', stored); } catch (_) {}
      syncToggle();
      prepareObserver();
      // If motion was disabled, clear any waiting elements; if reenabled,
      // animation will run the next time a section is opened.
      workspace.querySelectorAll('.pop-pending,.pop-in').forEach(el => {
        el.classList.remove('pop-pending','pop-in');
        el.classList.add('depth-ready');
      });
    });
  }
  if (systemReduced.addEventListener) systemReduced.addEventListener('change', event => {
    let override = null;
    try { override = window.localStorage.getItem('sef-spatial-motion'); } catch (_) {}
    if (override === null) { enabled = !event.matches; syncToggle(); prepareObserver(); queueScan(); }
  });
  syncToggle();
  prepareObserver();
  const changes = new MutationObserver(mutations => {
    if (mutations.some(item => item.type === 'childList')) queueScan();
  });
  changes.observe(workspace, { childList: true });
  queueScan();
  window.addEventListener('sef:signed-out', () => { if (observer) observer.disconnect(); });
  window.addEventListener('sef:authenticated', () => { prepareObserver(); queueScan(); });
})();
