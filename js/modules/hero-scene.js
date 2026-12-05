/**
 * js/modules/hero-scene.js
 * Lightweight GPU-composited motion & performance controller:
 * 1. Desktop-only cursor parallax (--hx, --hy) with self-stopping rAF loop (zero idle CPU).
 * 2. Off-screen & background tab Hero Animation Pause (IntersectionObserver + visibilitychange).
 * 3. One-shot progressive-enhancement Section Reveal (never hides content if JS fails).
 * 4. Passive Horizontal Carousel Indicator for Mobile Quick Reference.
 */

(function () {
  function initHero3dParallax() {
    const heroCard = document.getElementById('heroWorkspaceCard');
    const scene = document.getElementById('hero3dScene');
    if (!heroCard || !scene) return;

    // 1. Pause hero floating animations when off-screen or tab is in background
    if (scene.dataset.visibilityBound !== '1') {
      scene.dataset.visibilityBound = '1';
      let isInViewport = true;

      function syncHeroPlayState() {
        const shouldPause = !isInViewport || document.hidden;
        scene.classList.toggle('hero-paused', shouldPause);
      }

      if ('IntersectionObserver' in window) {
        const heroObs = new IntersectionObserver((entries) => {
          for (let i = 0; i < entries.length; i++) {
            isInViewport = entries[i].isIntersecting;
          }
          syncHeroPlayState();
        }, { threshold: 0.05 });
        heroObs.observe(heroCard);
      }

      document.addEventListener('visibilitychange', syncHeroPlayState, { passive: true });
    }

    // 2. Desktop fine-pointer subtle parallax (disabled on touch & reduced motion)
    if (scene.dataset.parallaxBound === '1') return;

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

  /**
   * One-shot Section Reveal via IntersectionObserver
   * Progressive enhancement: content is visible by default if JS fails or reduced-motion is on.
   */
  function initSectionReveals() {
    if (!('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const scrollRoot = document.getElementById('workspaceScrollContainer') || null;
    const targets = document.querySelectorAll('[data-reveal]:not([data-revealed="1"])');
    if (!targets.length) return;

    const rootRect = scrollRoot ? scrollRoot.getBoundingClientRect() : { bottom: window.innerHeight };

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add('is-revealed');
        el.classList.remove('reveal-pending');
        el.dataset.revealed = '1';
        obs.unobserve(el);
      });
    }, {
      root: scrollRoot,
      rootMargin: '0px 0px -12px 0px',
      threshold: 0.04
    });

    targets.forEach((el, idx) => {
      const rect = el.getBoundingClientRect();
      // Only animate sections below initial fold so above-the-fold LCP stays instant
      if (rect.top > rootRect.bottom - 20) {
        el.style.transitionDelay = `${Math.min(idx * 45, 180)}ms`;
        el.classList.add('reveal-pending');
        observer.observe(el);
      } else {
        el.dataset.revealed = '1';
      }
    });
  }

  /**
   * Passive Horizontal Swipe Carousel Indicator for Mobile Quick Reference
   */
  function initQuickRefCarousel() {
    const track = document.getElementById('quickReferenceGrid');
    const dotsWrap = document.getElementById('quickRefCarouselDots');
    if (!track || !dotsWrap) return;

    const cards = Array.from(track.querySelectorAll('.qr-carousel-card'));
    if (cards.length <= 2) {
      dotsWrap.innerHTML = '';
      return;
    }

    const pageCount = Math.max(2, Math.ceil(cards.length / 2));
    dotsWrap.innerHTML = Array.from({ length: pageCount }, (_, i) => `
      <button
        type="button"
        data-dot-idx="${i}"
        aria-label="Halaman akses cepat ${i + 1}"
        class="h-1.5 rounded-full transition-all duration-200 ${i === 0 ? 'w-4 bg-blue-500' : 'w-1.5 bg-slate-400/40 dark:bg-slate-600'}"
      ></button>
    `).join('');

    const dots = Array.from(dotsWrap.querySelectorAll('button'));
    dots.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        const targetLeft = pageCount > 1 ? (idx / (pageCount - 1)) * maxScroll : 0;
        track.scrollTo({ left: targetLeft, behavior: 'smooth' });
      }, { passive: true });
    });

    if (track.dataset.carouselBound === '1') return;
    track.dataset.carouselBound = '1';

    let scrollRaf = null;
    function syncActiveDot() {
      scrollRaf = null;
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (maxScroll <= 4) return;
      const ratio = Math.max(0, Math.min(1, track.scrollLeft / maxScroll));
      const activeIdx = Math.round(ratio * (dots.length - 1));
      const currentDots = dotsWrap.querySelectorAll('button');
      currentDots.forEach((d, i) => {
        if (i === activeIdx) {
          d.className = 'h-1.5 w-4 rounded-full transition-all duration-200 bg-blue-500';
        } else {
          d.className = 'h-1.5 w-1.5 rounded-full transition-all duration-200 bg-slate-400/40 dark:bg-slate-600';
        }
      });
    }

    track.addEventListener('scroll', () => {
      if (scrollRaf === null) {
        scrollRaf = window.requestAnimationFrame(syncActiveDot);
      }
    }, { passive: true });
  }

  window.initHero3dParallax = initHero3dParallax;
  window.initSectionReveals = initSectionReveals;
  window.initQuickRefCarousel = initQuickRefCarousel;
})();
