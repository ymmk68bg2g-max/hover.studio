import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { SiteLocale } from "../site-chrome";
import { field, letters, lightKnot } from "./draw";
import s from "./lab.module.css";

export type SceneProps = {
  locale: SiteLocale;
  preview?: boolean;
  suspended?: boolean;
  paused?: boolean;
  value?: string | number;
  onChange?: (value: number) => void;
};

const clamp = (n: number, max = 1) => Math.max(0, Math.min(n, max));
const labels = {
  ua: {
    knot: "Вузол із помаранчевих кілець. Обертайте перетягуванням або стрілками.",
    type: "Літери змінюють пропорції за рухом вказівника або натисканням стрілок.",
    grid: "Помаранчева точка викривляє сітку. Рухайте її вказівником або стрілками.",
    static: "Статичне зображення. Інтерактивний режим недоступний.",
    split: "Аудіоконтролер HOVER. Рухайте межу стрілками або перетягуванням.",
    model: "Модель", drawing: "Креслення",
  },
  en: {
    knot: "A knot of orange rings. Drag or use the arrow keys to rotate.",
    type: "Letters change shape in response to your pointer or the arrow keys.",
    grid: "An orange point bends the grid. Move it with the pointer or the arrow keys.",
    static: "Static preview. Interactive mode is unavailable.",
    split: "HOVER audio controller. Drag or use the arrow keys to move the split.",
    model: "Model", drawing: "Drawing",
  },
};

function Surface({ kind, locale, preview, value, suspended, paused }: SceneProps & { kind: "knot" | "type" | "grid" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const settings = useRef({ value, paused, suspended });
  const invalidate = useRef<() => void>(null);

  // Input changes and pauses should never reset the camera or the current point.
  useEffect(() => {
    settings.current = { value, paused, suspended };
    invalidate.current?.();
  }, [value, paused, suspended]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || failed) return;
    let frame = 0, visible = false, disposed = false, last = 0;
    let w = 0, h = 0, time = 0;
    const knot = kind === "knot";
    const origin = knot ? 0 : kind === "type" ? .32 : .59;
    let x = origin, y = knot ? 0 : .5, targetX = x, targetY = y;
    let drag: { id: number; left: number; top: number } | undefined;
    let manual = false, idle = 0;
    const interact = () => {
      if (preview || knot) return;
      manual = true;
      window.clearTimeout(idle);
      idle = window.setTimeout(() => { manual = false; schedule(); }, 3000);
    };
    const fail = () => {
      if (!disposed) setFailed(true);
    };
    const ctx = (() => {
      try { return canvas.getContext("2d", { alpha: false }); } catch { return null; }
    })();
    if (!ctx) {
      const failure = requestAnimationFrame(fail);
      return () => cancelAnimationFrame(failure);
    }

    // Some embedded browsers only expose the new DPR on the next paint.
    // Keep paused and offscreen scenes free of polling timers.
    const syncPixels = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2, 2600 / w, 1800 / h);
      const width = Math.round(w * dpr), height = Math.round(h * dpr);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
    };
    function schedule() {
      if (disposed) return;
      if (!visible || document.hidden || settings.current.suspended || !w || !h) {
        cancelAnimationFrame(frame);
        frame = last = 0;
      } else if (!frame) {
        frame = requestAnimationFrame(draw);
      }
    }
    function draw(now: number) {
      frame = 0;
      const { paused, value } = settings.current;
      const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
      const animate = !paused && !drag && (knot || (!preview && !manual));
      if (animate) {
        time += dt;
        if (!knot) {
          targetX = .5 + .28 * Math.sin(time * .76 + (kind === "type" ? -.7 : .35));
          targetY = .5 + .18 * Math.sin(time * 1.07);
        }
      }
      const blend = paused ? 1 : 1 - Math.exp(-dt * (drag ? 23 : 13));
      x += (targetX - x) * blend;
      y += (targetY - y) * blend;
      try {
        syncPixels();
        if (knot) lightKnot(ctx!, w, h, time, x, y);
        else if (kind === "grid") field(ctx!, w, h, x, y, Number(value ?? 72));
        else letters(ctx!, w, h, x, y, String(value ?? "TYPE"));
      } catch { fail(); return; }
      if (animate || Math.abs(x - targetX) + Math.abs(y - targetY) > .0002) {
        last = now;
        schedule();
      } else last = 0;
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      // Cover the first frame of a fast scroll with a still preview.
      if (w && h && preview && !visible && !settings.current.suspended) draw(performance.now());
      schedule();
    };
    const move = (e: globalThis.PointerEvent) => {
      if (!e.isPrimary || (preview && e.pointerType === "touch")) return;
      if (drag && drag.id === e.pointerId && knot) {
        targetX += (e.clientX - drag.left) * 5 / w;
        targetY += (drag.top - e.clientY) * 4 / h;
        drag.left = e.clientX;
        drag.top = e.clientY;
      } else if (!knot && (drag || e.pointerType !== "touch")) {
        const box = canvas.getBoundingClientRect();
        targetX = clamp((e.clientX - box.left) / w);
        targetY = clamp((e.clientY - box.top) / h);
        interact();
      }
      schedule();
    };
    const down = (e: globalThis.PointerEvent) => {
      if (preview || !e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, left: e.clientX, top: e.clientY };
      move(e);
    };
    const release = () => { drag = undefined; schedule(); };
    const leave = () => {
      if (!preview) return;
      targetX = origin;
      targetY = .5;
      schedule();
    };
    const key = (e: KeyboardEvent) => {
      if (preview || !e.key.startsWith("Arrow") || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      const dx = +(e.key === "ArrowRight") - +(e.key === "ArrowLeft");
      const dy = +(e.key === "ArrowDown") - +(e.key === "ArrowUp");
      targetX = knot ? targetX + dx * .18 : clamp(targetX + dx * .06);
      targetY = knot ? targetY - dy * .18 : clamp(targetY + dy * .06);
      interact();
      schedule();
    };
    // Moving a window to another display can change DPR without a resize.
    let density: MediaQueryList;
    function observeDensity() {
      density = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      density.addEventListener("change", changeDensity, { once: true });
    }
    function changeDensity() {
      observeDensity();
      resize();
    }
    observeDensity();
    const size = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    size.observe(canvas);
    visibility.observe(canvas);
    invalidate.current = schedule;
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("resize", resize);
    canvas.addEventListener("contextlost", fail);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("lostpointercapture", release);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("keydown", key);
    if (kind === "type") {
      document.fonts.load('600 184px "Inter Tight"', "HOVER ЇЄ").then(schedule, schedule);
      document.fonts.ready.then(schedule);
    }
    return () => {
      disposed = true;
      invalidate.current = null;
      window.clearTimeout(idle);
      cancelAnimationFrame(frame);
      visibility.disconnect();
      size.disconnect();
      density.removeEventListener("change", changeDensity);
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("contextlost", fail);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("lostpointercapture", release);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("keydown", key);
    };
  }, [kind, preview, failed]);

  const t = labels[locale];
  if (failed) return <span className={s.fallback} style={{ backgroundImage: `url(/lab/${kind}.svg)` }}>
    {!preview && <span>{t.static}</span>}
  </span>;
  return <canvas className={s.canvas} ref={ref} role="img" data-scene={kind}
    aria-label={preview ? undefined : t[kind]} tabIndex={preview ? undefined : 0} />;
}

export const Knot = (props: SceneProps) => <Surface {...props} kind="knot" />;
export const Type = (props: SceneProps) => <Surface {...props} kind="type" />;
export const Grid = (props: SceneProps) => <Surface {...props} kind="grid" />;

export function Reveal({ locale, value, preview, onChange }: SceneProps) {
  const [hover, setHover] = useState(52);
  const [missing, setMissing] = useState<string[]>([]);
  const split = preview ? hover : Number(value);
  const t = labels[locale];
  const move = (e: PointerEvent<HTMLSpanElement>) => {
    if (!e.isPrimary || (preview ? e.pointerType === "touch" : !e.currentTarget.hasPointerCapture(e.pointerId))) return;
    const box = e.currentTarget.getBoundingClientRect();
    const next = Math.round(100 * clamp((e.clientX - box.left) / box.width));
    if (preview) setHover(next);
    else onChange?.(next);
  };
  return (
    <span className={s.reveal} data-scene="reveal" style={{ "--split": split + "%" } as CSSProperties}
      role={preview ? undefined : "slider"} tabIndex={preview ? undefined : 0}
      aria-label={preview ? undefined : t.split} aria-valuenow={preview ? undefined : split}
      aria-valuetext={preview ? undefined : split + "%"}
      onPointerDown={e => {
        if (preview || !e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }} onPointerMove={move} onPointerLeave={() => { if (preview) setHover(52); }}
      onKeyDown={e => {
        if (preview || e.altKey || e.metaKey || e.ctrlKey) return;
        const keys: Record<string, number> = { ArrowRight: split + 5, ArrowUp: split + 5, ArrowLeft: split - 5, ArrowDown: split - 5, Home: 0, End: 100 };
        if (!Object.hasOwn(keys, e.key)) return;
        e.preventDefault();
        onChange?.(clamp(keys[e.key], 100));
      }}>
      {["wire", "control"].map(layer => (
        <span key={layer} className={layer === "wire" ? s.wire : s.model}>
          {!missing.includes(layer) &&
            <Image src={`/lab/${layer}.webp`} fill unoptimized alt="" draggable={false}
              loading={preview ? "lazy" : "eager"} onError={() => setMissing(prev => [...prev, layer])} />}
        </span>
      ))}
      {missing.length ? <span className={s.problem}>{t.static}</span> : <>
        <span className={s.left}><span>{t.model}</span></span>
        <span className={s.right}><span>{t.drawing}</span></span>
        <span className={s.seam} />
        <span className={s.handle}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 7-5 5 5 5m8-10 5 5-5 5" /></svg>
        </span>
      </>}
    </span>
  );
}
