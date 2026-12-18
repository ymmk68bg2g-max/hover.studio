"use client";
import { useEffect, useRef } from "react";
export function Progress({ slug }: { slug: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = ref.current;
    const cta = document.querySelector("#main .hvi-action");
    const header = document.querySelector("[data-site-header]");
    if (!bar || !cta || !header) return;
    let end = 1;
    const draw = () => {
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, window.scrollY) / end)})`;
    };
    const measure = () => {
      bar.style.top = header.getBoundingClientRect().bottom + "px";
      end = Math.max(1, cta.getBoundingClientRect().bottom + window.scrollY - window.innerHeight);
      draw();
    };
    measure();
    window.addEventListener("scroll", draw, { passive: true });
    window.addEventListener("resize", measure);
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    observer.observe(cta.closest("article") ?? document.body);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", draw);
      window.removeEventListener("resize", measure);
    };
  }, [slug]);
  return <div ref={ref} aria-hidden className="hvi-readerBar" />;
}
