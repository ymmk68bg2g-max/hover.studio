import { useLayoutEffect, useRef } from "react";

// Keep the control under the finger between pointerdown and the native click.
// A swipe still belongs to the browser. No synthetic clicks or scroll locks.
function holdForPress(area: HTMLElement, signal: AbortSignal, pause: () => void, resume: () => void) {
  let held = false;
  const release = () => {
    if (held) resume();
    held = false;
  };
  area.addEventListener("pointerdown", event => {
    if (event.isPrimary && event.button === 0 && event.target instanceof Element && event.target.closest("button")) {
      held = true;
      pause();
    }
  }, { signal });
  for (const event of ["pointerup", "pointercancel", "blur"]) {
    window.addEventListener(event, release, { signal });
  }
}

export function useEditVisibility(editing: boolean) {
  const list = useRef<HTMLDivElement>(null);
  const openHeight = useRef(0);

  useLayoutEffect(() => {
    const panel = list.current;
    if (!panel?.parentElement) {
      openHeight.current = 0;
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!editing) {
      // The hidden list leaves the tab order immediately. Release its space
      // gradually so the browser doesn't clamp scrollY by a whole list at once.
      const height = openHeight.current;
      openHeight.current = 0;
      if (!height || reduced) return;
      const collapse = panel.parentElement.animate(
        { paddingBottom: [height + "px", "0px"] },
        { duration: 300, easing: "ease-in-out" },
      );
      const events = new AbortController();
      holdForPress(panel.parentElement, events.signal, () => collapse.pause(), () => collapse.play());
      collapse.onfinish = () => events.abort();
      return () => { events.abort(); collapse.cancel(); };
    }

    const box = panel.getBoundingClientRect();
    openHeight.current = box.height;
    const viewport = window.visualViewport;
    const scroller = document.scrollingElement;
    const trigger = panel.previousElementSibling?.querySelector("[aria-controls]");
    if (!scroller || !trigger) return;
    // The shell already reserves the larger of 1.5rem and the iOS safe area.
    const shell = panel.closest("[data-builder-step]");
    const styles = shell && getComputedStyle(shell);
    const safeBottom = styles ? parseFloat(styles.getPropertyValue("--safe-bottom")) || 0 : 0;
    const gap = styles ? parseFloat(styles.paddingBottom) : 24;
    const visibleBottom = () => (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight);
    if (box.bottom <= visibleBottom() - safeBottom) return;
    const from = scroller.scrollTop;
    const top = trigger.getBoundingClientRect().top;
    const delta = () => Math.min(box.bottom - visibleBottom() + gap, top - (viewport?.offsetTop ?? 0) - 4);
    const distance = delta();
    if (distance <= 1) return;
    if (reduced) {
      scroller.scrollBy({ top: distance, behavior: "instant" });
      return;
    }

    const events = new AbortController();
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      events.abort();
    };
    for (const event of ["touchmove", "wheel", "keydown"]) {
      window.addEventListener(event, stop, { passive: true, signal: events.signal });
    }
    let start = performance.now();
    let pressedAt = 0;
    holdForPress(panel.parentElement, events.signal, () => {
      pressedAt = performance.now();
      cancelAnimationFrame(frame);
    }, () => {
      start += performance.now() - pressedAt;
      frame = requestAnimationFrame(tick);
    });
    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / 320));
      // Follow collapsing browser bars without starting another scroll.
      const target = from + delta() * progress ** 2 * (3 - 2 * progress);
      if (target > scroller.scrollTop) scroller.scrollTo({ top: target, behavior: "instant" });
      if (progress < 1) frame = requestAnimationFrame(tick);
      else stop();
    };
    frame = requestAnimationFrame(tick);
    return stop;
  }, [editing]);

  return list;
}
