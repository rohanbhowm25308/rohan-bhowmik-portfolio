/* First-visit RB intro: a slightly faster reveal, synchronized to the full sound. */
(() => {
  const root = document.documentElement;
  const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  const internalVisit = document.referrer && new URL(document.referrer).origin === location.origin;
  if ((!reload && internalVisit) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.add('rb-intro-active');

  const duration = 3120; // Decoded length of selected sound 02, excluding MP3 padding.
  // The 3.12-second audio timeline completes in 2.08 seconds.
  // Animation time stays in the original soundtrack's timeline, so every cue aligns.
  const playbackRate = 1.5;
  const audio = new Audio('rb-startup.mp3');
  audio.preload = 'auto';
  audio.volume = 1.00;
  audio.loop = false;
  audio.defaultPlaybackRate = playbackRate;
  audio.playbackRate = playbackRate;
  audio.preservesPitch = true;
  let intro, animations = [], frame = 0, deadline = 0, fadeTimer = 0;
  let dismissed = true, playing = false, blocked = false;
  let start = 0, progress = 0, lastMedia = 0, lastAdvance = 0, attempt = 0;

  function draw(ms) {
    progress = Math.min(duration, Math.max(0, ms));
    for (const animation of animations) animation.currentTime = progress;
  }

  function finish() {
    if (dismissed) return;
    dismissed = true;
    attempt++;
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    audio.pause();
    playing = false;
    intro.classList.add('rb-intro-exit');
    intro.setAttribute('aria-hidden', 'true');
    fadeTimer = setTimeout(() => {
      root.classList.remove('rb-intro-active');
      window.dispatchEvent(new Event('rb:intro-ready'));
    }, 224);
  }

  function tick(now) {
    if (dismissed) return;
    if (playing) {
      const media = audio.currentTime * 1000;
      if (media > lastMedia) { lastMedia = media; lastAdvance = now; }
      draw(media);
      if (now - lastAdvance > 450) {
        playing = false;
        audio.pause();
        start = now - progress / playbackRate;

      }
    } else {
      draw((now - start) * playbackRate);
      if (progress >= duration) { finish(); return; }
    }
    frame = requestAnimationFrame(tick);
  }

  function begin() {
    intro = document.getElementById('rb-intro');
    if (!intro || document.hidden) return;
    const id = ++attempt;
    clearTimeout(deadline);
    clearTimeout(fadeTimer);
    cancelAnimationFrame(frame);
    dismissed = playing = false;
    root.classList.add('rb-intro-active');
    intro.classList.remove('rb-intro-exit');
    intro.setAttribute('aria-hidden', 'false');
    animations = (intro.getAnimations?.({subtree:true}) || [])
      .filter(animation => animation.animationName && animation.animationName !== 'rb-intro-failsafe');
    for (const animation of animations) animation.pause();
    draw(0);
    audio.pause();
    audio.currentTime = 0;
    start = performance.now();
    playSound(id);
    deadline = setTimeout(() => { finish(); }, Math.ceil(4400 / playbackRate));
    frame = requestAnimationFrame(tick);
  }

  function playSound(id) {
    blocked = false;
    audio.play().then(() => {
      if (id !== attempt || dismissed) return;
      playing = true;
      lastMedia = audio.currentTime * 1000;
      lastAdvance = performance.now();
    }).catch(error => {
      if (id !== attempt || dismissed || error.name !== 'NotAllowedError') return;
      blocked = true;
      intro.querySelector('.rb-intro-skip').textContent = 'Press Esc to skip';
    });
  }

  function enableSound() {
    audio.currentTime = progress / 1000;
    playSound(attempt);
  }
  audio.addEventListener('ended', () => { draw(duration); finish(); });
  function init() {
    const overlay = document.getElementById('rb-intro');
    if (!overlay) { root.classList.remove('rb-intro-active'); return; }
    overlay.addEventListener('click', () => { if (blocked) enableSound(); else finish(); });
    if (document.hidden) {
      const onVisible = () => {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', onVisible);
        begin();
      };
      document.addEventListener('visibilitychange', onVisible);
    } else begin();
  }
  document.addEventListener('keydown', event => { if (event.key === 'Escape') finish();
    else if (blocked && !dismissed && !event.repeat) enableSound(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !dismissed) finish(); });
  window.addEventListener('pagehide', () => {
    finish(); clearTimeout(fadeTimer); root.classList.remove('rb-intro-active');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
