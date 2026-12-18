import { useEffect, useRef, useState } from 'react';

/**
 * Lightweight IntersectionObserver reveal hook for staggered scroll choreography.
 */
export function useScrollReveal(options = {}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: options.threshold ?? 0.14,
        rootMargin: options.rootMargin ?? '0px 0px -48px 0px',
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [options.threshold, options.rootMargin]);

  return [ref, visible];
}

/**
 * Updates CSS `--hero-scroll` (0 -> 1) on the root element via rAF
 * for subtle kinetic parallax on hero rocks, orbits, and floating hardware.
 */
export function useKineticParallax() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const maxHero = Math.max(window.innerHeight, 700);
      const ratio = Math.min(1.5, Math.max(0, window.scrollY / maxHero));
      document.documentElement.style.setProperty('--hero-scroll', ratio.toFixed(4));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);
}

/**
 * Returns `true` once the user scrolls to or past the top of the target section ID
 * (defaults to `mockups`, i.e., the 2nd section right below the Hero stage).
 */
export function useSectionPinnedNav(targetSectionId = 'mockups') {
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    let rafId = 0;

    const check = () => {
      rafId = 0;
      const target = document.getElementById(targetSectionId);
      if (!target) {
        setPinned(window.scrollY > window.innerHeight * 0.72);
        return;
      }
      const rect = target.getBoundingClientRect();
      // Activate as soon as the 2nd section enters near the upper viewport (top <= 140px)
      setPinned(rect.top <= 140);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(check);
      }
    };

    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [targetSectionId]);

  return pinned;
}
