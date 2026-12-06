/* Student Education Flow — portal-style education hero interactions. */
(() => {
  'use strict';
  const showcase = document.getElementById('sef-showcase');
  const scene = document.getElementById('sef-symbol-scene');
  if (!showcase || !scene) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const layers = [
    ...scene.querySelectorAll('.sef-portal'),
    ...scene.querySelectorAll('.sef-diamond'),
    ...scene.querySelectorAll('.sef-energy-line'),
    scene.querySelector('.sef-edu-glyph'),
    ...scene.querySelectorAll('.sef-glyph-node')
  ].filter(Boolean);

  let tx = 0, ty = 0, cx = 0, cy = 0;

  function animate() {
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    const t = performance.now() * 0.001;
    const floatY = Math.sin(t * 1.35) * 6;
    const rx = (-cy * 11).toFixed(2);
    const ry = (cx * 13).toFixed(2);
    const sx = (cx * 12).toFixed(2);
    const sy = (cy * 10 + floatY).toFixed(2);

    if (!reduceMotion) {
      scene.style.transform = `translate(-50%, -50%) translate(${sx}px, ${sy}px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      layers.forEach((item, index) => {
        const depth = 1 + index * 0.05;
        item.style.translate = `${(cx * 11 * depth).toFixed(2)}px ${(cy * 8 * depth).toFixed(2)}px`;
      });
    }
    requestAnimationFrame(animate);
  }

  if (!reduceMotion) requestAnimationFrame(animate);

  showcase.addEventListener('pointermove', (event) => {
    const rect = showcase.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    tx = (x - 0.5) * 1.18;
    ty = (y - 0.5) * 1.08;
  });

  showcase.addEventListener('pointerleave', () => { tx = 0; ty = 0; });
  window.addEventListener('sef:signed-out', () => { tx = 0; ty = 0; });
})();
