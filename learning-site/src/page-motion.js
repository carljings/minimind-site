// 首页微交互与滚动显现：鼠标高光倾斜 + 一次性入场动效，尊重 prefers-reduced-motion。
import { animate } from 'motion/mini';

export function mountPageMotion(root) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover)');
  let active = null, frame = 0, pending = null;
  const anims = [];

  root.querySelectorAll('.feature-matrix > i').forEach((cell, i) => cell.style.setProperty('--cell', String(i)));

  // 一次性平滑滚动显现（不遮挡首屏，离开即释放）
  let revealObs = null;
  const reveals = [...root.querySelectorAll('.pipeline-ribbon, .course-card, .spotlight-lab, .colab-banner')];
  if (!reduced.matches && 'IntersectionObserver' in window) {
    revealObs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        revealObs.unobserve(el);
        const delay = Math.min(Number(el.dataset.stagger || 0) * 0.045, 0.24);
        anims.push(animate(el, { opacity: [0.25, 1], transform: ['translateY(14px)', 'translateY(0px)'] }, { duration: 0.48, delay, ease: [0.22, 1, 0.36, 1] }));
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    reveals.forEach((el, idx) => {
      el.dataset.stagger = String(idx % 6);
      revealObs.observe(el);
    });
  }

  function reset() {
    if (active) {
      active.classList.remove('pointer-active');
      active.style.removeProperty('--tilt-x');
      active.style.removeProperty('--tilt-y');
      active = null;
    }
  }
  function paint() {
    frame = 0;
    if (!pending || !hover.matches || reduced.matches) return;
    const { element, x, y } = pending;
    if (!element.isConnected) return;
    if (active !== element) { reset(); active = element; }
    const rect = element.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (y - rect.top) / rect.height));
    element.classList.add('pointer-active');
    element.style.setProperty('--pointer-x', `${px * 100}%`);
    element.style.setProperty('--pointer-y', `${py * 100}%`);
    element.style.setProperty('--tilt-x', `${(0.5 - py) * 5.5}deg`);
    element.style.setProperty('--tilt-y', `${(px - 0.5) * 5.5}deg`);
  }
  function move(event) {
    const element = event.target.closest('.course-card,.feature-lab,.spotlight-lab,.colab-banner');
    if (!element || !root.contains(element)) { reset(); return; }
    pending = { element, x: event.clientX, y: event.clientY };
    if (!frame) frame = requestAnimationFrame(paint);
  }
  const preference = () => { if (reduced.matches) reset(); };
  root.addEventListener('pointermove', move, { passive: true });
  root.addEventListener('pointerleave', reset);
  reduced.addEventListener('change', preference);

  return () => {
    cancelAnimationFrame(frame);
    revealObs?.disconnect();
    anims.forEach(a => a.cancel());
    reset();
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerleave', reset);
    reduced.removeEventListener('change', preference);
  };
}
