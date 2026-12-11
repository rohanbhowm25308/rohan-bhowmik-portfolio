(() => {
  const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  if ((!reload && document.referrer && new URL(document.referrer).origin === location.origin)
      || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const root = document.documentElement;
  root.classList.add('rb-intro-active');
  function init() {
    const intro = document.getElementById('rb-intro');
    if (!intro) { root.classList.remove('rb-intro-active'); return; }
    const hero = document.querySelector('iframe[src*="hero=1"]');
    const audio = new Audio(hero ? 'rb-opening.mp3' : 'rb-startup.mp3');
    if (!hero) audio.playbackRate = 1.5;
    const hint = intro.querySelector('.rb-intro-skip');
    const animations = (intro.getAnimations?.({subtree:true}) || [])
      .filter(a => a.animationName && a.animationName !== 'rb-intro-failsafe');
    for (const animation of animations) animation.pause();
    let closed = false, frame, timer, waiting = false;
    function finish(continueAudio = false) {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      if (!continueAudio) audio.pause();
      intro.style.removeProperty('animation');
      intro.classList.add('rb-intro-exit');
      intro.setAttribute('aria-hidden', 'true');
      setTimeout(() => {
        root.classList.remove('rb-intro-active');
        window.dispatchEvent(new CustomEvent('rb:intro-ready', {
          detail: continueAudio && hero ? {audio, voiceStart: 2.32} : null
        }));
      }, 224);
    }
    function animate() {
      if (closed) return;
      const ms = audio.currentTime * (hero ? 1500 : 1000);
      for (const animation of animations) animation.currentTime = Math.min(ms, 3120);
      if (ms >= 3120) finish(Boolean(hero));
      else frame = requestAnimationFrame(animate);
    }
    function play() {
      waiting = false;
      hint.textContent = 'Press Esc to skip';
      clearTimeout(timer);
      timer = setTimeout(() => finish(), 12000);
      audio.play().then(() => {
        if (!closed) animate();
      }).catch(error => {
        if (closed) return;
        if (error.name !== 'NotAllowedError') { finish(); return; }
        clearTimeout(timer);
        waiting = true;
        for (const animation of animations) animation.currentTime = 1800;
        hint.textContent = 'Tap the RB logo or press Enter to start with sound';
        const skip = document.createElement('button');
        skip.type = 'button';
        skip.textContent = 'Skip intro';
        skip.onclick = event => { event.stopPropagation(); finish(); };
        hint.append(' · ', skip);
      });
    }
    intro.style.animation = 'none';
    intro.setAttribute('aria-hidden','false');
    intro.onclick = () => { if (waiting) play(); else finish(); };
    document.addEventListener('keydown', event => {
      if (closed || event.repeat) return;
      if (event.key === 'Escape') finish();
      else if (waiting && event.target.tagName !== 'BUTTON' && ['Enter',' '].includes(event.key)) {
        event.preventDefault(); play();
      }
    });
    audio.addEventListener('ended', () => finish());
    window.addEventListener('pagehide', () => { audio.pause(); finish(); });
    play();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
