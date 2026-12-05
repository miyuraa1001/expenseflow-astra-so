/**
 * js/modules/hero-scene.js
 * Lightweight, GPU-composited cursor parallax controller for the modular 3D Hero Scene.
 * Uses CSS custom properties (--hx, --hy) and self-stopping requestAnimationFrame damping
 * so there is zero idle CPU/GPU cost when the pointer rests or on touch/reduced-motion devices.
 */

(function () {
  function initHero3dParallax() {
    const heroCard = document.getElementById('heroWorkspaceCard');
    const scene = document.getElementById('hero3dScene');
    if (!heroCard || !scene || scene.dataset.parallaxBound === '1') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const supportsHoverPointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    if (prefersReducedMotion.matches || !supportsHoverPointer.matches) {
      scene.style.setProperty('--hx', '0');
      scene.style.setProperty('--hy', '0');
      return;
    }

    scene.dataset.parallaxBound = '1';

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId = null;

    const DAMPING = 0.085;
    const EPSILON = 0.0015;

    function clamp(val, min, max) {
      return Math.max(min, Math.min(max, val));
    }

    function step() {
      const dx = targetX - currentX;
      const dy = targetY - currentY;

      currentX += dx * DAMPING;
      currentY += dy * DAMPING;

      if (Math.abs(dx) < EPSILON && Math.abs(dy) < EPSILON) {
        currentX = targetX;
        currentY = targetY;
        scene.style.setProperty('--hx', currentX.toFixed(4));
        scene.style.setProperty('--hy', currentY.toFixed(4));
        rafId = null;
        return;
      }

      scene.style.setProperty('--hx', currentX.toFixed(4));
      scene.style.setProperty('--hy', currentY.toFixed(4));
      rafId = window.requestAnimationFrame(step);
    }

    function schedule() {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(step);
      }
    }

    function handlePointerMove(event) {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      if (prefersReducedMotion.matches) return;

      const rect = heroCard.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;

      targetX = clamp(nx, -1, 1);
      targetY = clamp(ny, -1, 1);
      schedule();
    }

    function resetParallax() {
      targetX = 0;
      targetY = 0;
      schedule();
    }

    heroCard.addEventListener('pointermove', handlePointerMove, { passive: true });
    heroCard.addEventListener('pointerleave', resetParallax, { passive: true });
    window.addEventListener('blur', resetParallax, { passive: true });
  }

  window.initHero3dParallax = initHero3dParallax;
})();
