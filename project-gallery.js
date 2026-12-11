/* Keep long descriptions available without making every card a wall of text. */
(() => {
  'use strict';
  const section = document.getElementById('projects');
  if (!section) return;
  section.classList.add('gallery-enhanced');
  const cards = Array.from(section.querySelectorAll('.project-card'));
  let frame = 0;
  function updateDescriptions() {
    frame = 0;
    cards.forEach(card => {
      if (card.style.display === 'none') return;
      const paragraph = card.querySelector('.project-description');
      const button = card.querySelector('.project-read-more');
      if (!paragraph || !button) return;
      const expanded = card.classList.contains('is-description-expanded');
      button.hidden = !expanded && paragraph.scrollHeight <= paragraph.clientHeight + 2;
    });
  }
  function scheduleUpdate() {
    if (!frame) frame = requestAnimationFrame(updateDescriptions);
  }
  section.addEventListener('click', event => {
    const button = event.target.closest('.project-read-more');
    if (button) {
      const card = button.closest('.project-card');
      const expanded = !card.classList.contains('is-description-expanded');
      card.classList.toggle('is-description-expanded', expanded);
      button.setAttribute('aria-expanded', String(expanded));
      button.innerHTML = expanded ? 'Read less <span aria-hidden="true">−</span>' : 'Read more <span aria-hidden="true">+</span>';
      scheduleUpdate();
    }
    if (event.target.closest('.project-reset-filters')) {
      document.getElementById('projectSearch').value = '';
      window.filterProjects('all');
      document.getElementById('projectSearch').focus({ preventScroll: true });
    }
  });
  document.addEventListener('rb:projects-filtered', scheduleUpdate);
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  if (document.fonts?.ready) document.fonts.ready.then(scheduleUpdate);
  scheduleUpdate();
})();
