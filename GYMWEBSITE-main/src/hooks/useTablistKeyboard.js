import { useRef } from 'react';

/**
 * Shared ARIA APG horizontal/vertical tablist keyboard handler (ArrowLeft/Right/Home/End)
 * so all tab groups follow roving tabindex without duplicating keydown logic.
 */
export function useTablistKeyboard(items, onSelect) {
  const tabRefs = useRef([]);

  const setTabRef = (index) => (el) => {
    tabRefs.current[index] = el;
  };

  const handleKeyDown = (index) => (event) => {
    const count = items.length;
    if (!count) return;

    let nextIndex = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % count;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = count - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const targetItem = items[nextIndex];
    if (targetItem) {
      onSelect(targetItem.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return { setTabRef, handleKeyDown };
}
