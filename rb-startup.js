/* First-visit RB intro: a slightly faster reveal, synchronized to the full sound. */
(() => {
  const root = document.documentElement;
  const key = 'rb-intro-seen-v2';
  let show = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    if (sessionStorage.getItem(key)) show = false;
    else sessionStorage.setItem(key, '1');
  } catch (_) {
    if (document.referrer) try {
      if (new URL(document.referrer).origin === location.origin) show = false;
    } catch (_) {}
  }
  if (!show) return;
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
  let button, controls, dismissed = true, playing = false;
  let start = 0, progress = 0, lastMedia = 0, lastAdvance = 0, attempt = 0;

  function draw(ms) {
    progress = Math.min(duration, Math.max(0, ms));
    for (const animation of animations) animation.currentTime = progress;
  }

  function removeControls() {
    controls?.remove();
    controls = button = null;
  }

  function finish(keepOffer = false) {
    if (dismissed) return;
    dismissed = true;
    attempt++;
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    audio.pause();
    playing = false;
    if (!keepOffer) removeControls();
    intro.classList.add('rb-intro-exit');
    intro.setAttribute('aria-hidden', 'true');
    fadeTimer = setTimeout(() => {
      root.classList.remove('rb-intro-active');
      window.dispatchEvent(new Event('rb:intro-ready'));
    }, 224);
  }

  function offerSound() {
    if (controls || document.hidden) return;
    controls = document.createElement('div');
    controls.className = 'rb-sound-choice';
    button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Play RB intro with sound';
    button.addEventListener('click', begin);
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Dismiss sound option');
    close.addEventListener('click', () => { removeControls(); finish(); });
    controls.append(button, close);
    document.body.append(controls);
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
        offerSound();
      }
    } else {
      draw((now - start) * playbackRate);
      if (progress >= duration) { offerSound(); finish(true); return; }
    }
    frame = requestAnimationFrame(tick);
  }

  function begin() {
    intro = document.getElementById('rb-intro');
    if (!intro || document.hidden) return;
    const id = ++attempt;
    if (controls) window.dispatchEvent(new Event('rb:intro-replay'));
    removeControls();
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
    // On a retry this runs directly in the button's click handler.
    audio.play().then(() => {
      if (id !== attempt || dismissed) return;
      playing = true;
      lastMedia = audio.currentTime * 1000;
      lastAdvance = performance.now();
      removeControls();
    }).catch(() => { if (id === attempt && !dismissed) offerSound(); });
    deadline = setTimeout(() => { offerSound(); finish(true); }, Math.ceil(4400 / playbackRate));
    frame = requestAnimationFrame(tick);
  }

  audio.addEventListener('ended', () => { draw(duration); finish(); });
  function init() {
    const overlay = document.getElementById('rb-intro');
    if (!overlay) { root.classList.remove('rb-intro-active'); return; }
    overlay.addEventListener('click', () => finish());
    if (document.hidden) {
      const onVisible = () => {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', onVisible);
        begin();
      };
      document.addEventListener('visibilitychange', onVisible);
    } else begin();
  }
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { removeControls(); finish(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !dismissed) finish(); });
  window.addEventListener('pagehide', () => {
    finish(); removeControls(); clearTimeout(fadeTimer); root.classList.remove('rb-intro-active');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
