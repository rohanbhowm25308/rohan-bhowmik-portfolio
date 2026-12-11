(() => {
  'use strict';
  const pages={ 'index.html':'Home','my.html':'Home','about.html':'About Me','statistics.html':'Portfolio Statistics','skills.html':'Skills & Technologies','experience.html':'Work Experience','roadmap.html':'Tech Roadmap','hire-me.html':'Why Hire Me','projects.html':'Featured Projects','github.html':'GitHub Statistics','contact.html':"Let's Connect" };
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const menu=document.getElementById('page-menu'), toggle=document.querySelector('.page-menu-toggle');
  const setMenu=open=>{if(!menu||!toggle)return;menu.classList.toggle('menu-open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close navigation menu':'Open navigation menu');};
  toggle?.addEventListener('click',()=>setMenu(!menu.classList.contains('menu-open')));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu?.classList.contains('menu-open')){setMenu(false);toggle.focus();}});
  document.addEventListener('click',e=>{if(menu?.classList.contains('menu-open')&&!e.target.closest('.portfolio-nav'))setMenu(false);});
  let leaving=false;
  function route(href){
    let url;try{url=new URL(href,location.href);}catch(_){return;}
    const filename=url.pathname.split('/').pop()||'index.html';
    if(!Object.prototype.hasOwnProperty.call(pages,filename)||url.origin!==location.origin)return;
    if(url.href===location.href){setMenu(false);window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});return;}
    if(leaving)return;
    setMenu(false);
    leaving=true;
    location.assign(url.href);
  }
  window.portfolioNavigate=route;
  document.addEventListener('click',e=>{
    const a=e.target.closest?.('a[href]');if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
    let url;try{url=new URL(a.href,location.href);}catch(_){return;}
    const file=url.pathname.split('/').pop()||'index.html';
    if(url.origin!==location.origin||!Object.prototype.hasOwnProperty.call(pages,file))return;
    if(!a.closest('.portfolio-nav,.page-sequence,.hero-buttons,.connect-footer'))return;
    e.preventDefault();route(url.href);
  });
  addEventListener('pageshow',()=>{leaving=false;setMenu(false);});
  if(!reduced.matches && !('onpagereveal' in window)){
    document.body.classList.add('page-enter');
    const panels=document.querySelectorAll('.page-content .glass,.page-content .stat-box,.page-content .skill,.page-content .timeline-content,.page-content .learning-card,.page-content .hire-card,.page-content .project-card,.page-content .gh-panel,.page-content .connect-panel');
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(entries=>{
        let order=0;
        for(const entry of entries){if(!entry.isIntersecting)continue;
          const el=entry.target;el.style.setProperty('--pop-delay',Math.min(order++,5)*55+'ms');el.classList.add('page-pop');
          observer.unobserve(el);el.addEventListener('animationend',()=>{el.classList.remove('page-pop');el.style.removeProperty('--pop-delay');},{once:true});
        }
      },{threshold:.08});panels.forEach(el=>observer.observe(el));
    }
  }
})();

/* Blue cursor aura, shared by all portfolio pages. */
(() => {
  'use strict';
  if (document.querySelector('.portfolio-cursor-aura')) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const aura = document.createElement('div');
  aura.className = 'portfolio-cursor-aura';
  aura.setAttribute('aria-hidden', 'true');
  document.body.appendChild(aura);

  let x = 0, y = 0, targetX = 0, targetY = 0;
  let visible = false, frame = 0, lastTime = 0;
  const draw = () => {
    aura.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%)`;
  };
  function animate(now) {
    frame = 0;
    if (!visible || reducedMotion.matches) return;
    const dt = lastTime ? Math.min(now - lastTime, 50) : 16.67;
    lastTime = now;
    const ease = 1 - Math.exp(-dt / 25);
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    if (Math.hypot(targetX - x, targetY - y) < 0.4) {
      x = targetX; y = targetY; draw(); lastTime = 0;
      return;
    }
    draw();
    frame = requestAnimationFrame(animate);
  }
  function hide() {
    visible = false;
    aura.classList.remove('is-visible');
    if (frame) cancelAnimationFrame(frame);
    frame = 0; lastTime = 0;
  }
  function move(event) {
    if (event.pointerType !== 'mouse' || reducedMotion.matches) {
      hide(); return;
    }
    targetX = event.clientX; targetY = event.clientY;
    if (!visible) {
      x = targetX; y = targetY; draw();
      visible = true;
      aura.classList.add('is-visible');
    }
    if (!frame) frame = requestAnimationFrame(animate);
  }
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse') hide();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', hide);
  window.addEventListener('blur', hide);
  window.addEventListener('pagehide', hide);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', hide);
})();
