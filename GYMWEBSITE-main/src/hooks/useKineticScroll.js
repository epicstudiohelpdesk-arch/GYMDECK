import { useEffect, useState } from 'react';

/**
 * Returns `true` once the user scrolls to or past the target section ID
 * (defaults to `mockups`, right below the Hero Field Simulator).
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
      setPinned(rect.top <= 120);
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
