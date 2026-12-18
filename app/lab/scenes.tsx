import Image from "next/image";
import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { SiteLocale } from "../site-chrome";
import { field, letters, lightKnot } from "./draw";
import { FrameBudget } from "./quality";
import type { KnotView } from "./knot.worker";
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
const canHover = () => matchMedia("(any-hover: hover), (any-pointer: fine)").matches;
const labels = {
  ua: {
    knot: "Вузол із помаранчевих кілець. Торкніться, потягніть або скористайтеся стрілками, щоб обертати.",
    type: "Літери змінюють пропорції за рухом вказівника або натисканням стрілок.",
    grid: "Помаранчева точка викривляє сітку. Рухайте її вказівником або стрілками.",
    static: "Статичне зображення. Інтерактивний режим недоступний.",
    split: "Аудіоконтролер HOVER. Рухайте межу стрілками або перетягуванням.",
    model: "Модель", drawing: "Креслення",
  },
  en: {
    knot: "A knot of orange rings. Tap, drag or use the arrow keys to rotate.",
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
  const [interrupted, setInterrupted] = useState(false);
  const settings = useRef({ value, paused, suspended });
  const invalidate = useRef<() => void>(null);

  // Input changes and pauses should never reset the camera or the current point.
  useEffect(() => {
    settings.current = { value, paused, suspended: suspended || interrupted };
    invalidate.current?.();
  }, [value, paused, suspended, interrupted]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || failed) return;
    let frame = 0, visible = false, disposed = false, last = 0;
    let w = 0, h = 0, time = 0;
    const knot = kind === "knot";
    // Keep the entire gesture on one surface, including taps below the drawing.
    const dragSurface = knot ? canvas.parentElement ?? canvas : canvas;
    const budget = new FrameBudget();
    const touch = matchMedia("(any-pointer: coarse)").matches;
    const origin = knot ? 0 : kind === "type" ? .32 : .59;
    let x = origin, y = knot ? 0 : .5, targetX = x, targetY = y;
    let drag: {
      id: number; left: number; top: number; started: number;
      gesture: "tap" | "drag" | "scroll";
    } | undefined;
    let turn: { from: number; elapsed: number } | undefined;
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
      // The grid consists of many short strokes. Prefer the CPU-backed path
      // for these alone, avoiding repeated GPU tessellation of thin lines.
      try { return canvas.getContext("2d", { alpha: false, willReadFrequently: kind === "grid" }); } catch { return null; }
    })();
    if (!ctx) {
      const failure = requestAnimationFrame(fail);
      return () => cancelAnimationFrame(failure);
    }

    // Keep one camera and one renderer through orientation and pointer changes.
    // A touch screen can use the same accelerated path as a desktop.
    let worker: Worker | undefined;
    let pendingSince: number | undefined;
    let triedWorker = false, nextDraw = 0;
    const fallback = () => {
      worker?.terminate();
      worker = undefined;
      pendingSince = undefined;
      budget.reset();
      schedule();
    };
    function startWorker() {
      triedWorker = true;
      if (typeof OffscreenCanvas === "undefined" || typeof Worker === "undefined") return;
      try {
        worker = new Worker(new URL("./knot.worker.ts", import.meta.url), { type: "module" });
        worker.onerror = event => { event.preventDefault(); fallback(); };
        worker.onmessageerror = fallback;
        worker.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => {
          pendingSince = undefined;
          if (!data) { fallback(); return; }
          try {
            if (disposed || !visible || document.hidden || settings.current.suspended || !w || !h) return;
            const { width, height } = pixelSize();
            if (data.width !== width || data.height !== height) { schedule(); return; }
            // Resizing clears the canvas. Keep the old frame until its replacement
            // is ready, including when a tablet rotates while paused.
            syncPixels(width, height);
            // Same-sized worker frame. Copy in device pixels to avoid a second
            // fractional resize during composition on high-density displays.
            ctx!.resetTransform();
            ctx!.drawImage(data, 0, 0);
          } catch { fallback(); } finally { data.close(); }
        };
      } catch { fallback(); }
    }

    // Some embedded browsers only expose the new DPR on the next paint.
    // Keep paused and offscreen scenes free of polling timers.
    const pixelSize = () => {
      // Keep the camera, line width and ring density in CSS pixels. On touch
      // hardware, limit moving frames to roughly the cost of portrait mode
      // even after rotating to landscape. Paused views retain full detail.
      let limit = 2;
      if (knot) {
        const still = settings.current.paused;
        const pixels = still ? 1_350_000 : triedWorker && !worker ? 450_000 : touch ? 580_000 : 1_350_000;
        limit = Math.sqrt(pixels / (w * h)) * (still ? 1 : budget.scale);
      } else if (kind === "grid") {
        const still = settings.current.paused;
        const pixels = preview ? 320_000 : still ? 1_350_000 : touch ? 410_000 : 850_000;
        limit = Math.sqrt(pixels / (w * h)) * (preview || still ? 1 : budget.scale);
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2, limit, 2600 / w, 1800 / h);
      return { width: Math.round(w * dpr), height: Math.round(h * dpr) };
    };
    const syncPixels = (width: number, height: number) => {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
    };
    function schedule() {
      if (disposed) return;
      if (!visible || document.hidden || settings.current.suspended || !w || !h) {
        cancelAnimationFrame(frame);
        frame = last = nextDraw = 0;
        budget.reset();
      } else if (!frame) {
        frame = requestAnimationFrame(draw);
      }
    }
    function draw(now: number) {
      frame = 0;
      const { paused, value } = settings.current;
      // Never queue stale camera positions. Pace automatic motion on high-refresh
      // displays, retaining direct input and a final still frame on pause.
      const auto = knot && !paused && !drag && !turn && Math.abs(x - targetX) + Math.abs(y - targetY) < .0002;
      if (pendingSince !== undefined && now - pendingSince > 2000) fallback();
      if (pendingSince !== undefined || (auto && now < nextDraw - 1)) { schedule(); return; }
      // Only measure frames we actually submit. A busy worker may skip
      // multiple animation callbacks before returning the previous frame.
      if (knot && worker && !paused) budget.sample(now);
      if (auto) {
        const interval = 1000 / (worker ? 60 : 30);
        if (!nextDraw || now - nextDraw >= interval) nextDraw = now;
        nextDraw += interval;
      } else nextDraw = 0;
      const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
      if (kind === "grid" && !preview && !paused) budget.sample(now);
      const animate = !paused && !drag && (knot || (!preview && !manual));
      if (animate) {
        time += dt;
        if (!knot) {
          targetX = .5 + .28 * Math.sin(time * .76 + (kind === "type" ? -.7 : .35));
          targetY = .5 + .18 * Math.sin(time * 1.07);
        }
      }
      const blend = paused ? 1 : 1 - Math.exp(-dt * (drag ? 23 : 13));
      if (turn) {
        turn.elapsed += dt;
        const t = paused ? 1 : clamp(turn.elapsed / .52);
        x = turn.from + (targetX - turn.from) * t * t * (3 - 2 * t);
        if (t === 1) turn = undefined;
      } else x += (targetX - x) * blend;
      y += (targetY - y) * blend;
      try {
        const { width, height } = pixelSize();
        if (knot && worker) {
          pendingSince = now;
          const view: KnotView = { width, height, w, h, time, angle: x, tilt: y };
          try { worker.postMessage(view); } catch { fallback(); }
        } else {
          syncPixels(width, height);
          if (knot) {
            // First paint and browsers without accelerated WebGL use the same 2D path.
            lightKnot(ctx!, w, h, time, x, y);
            if (!triedWorker && !paused) startWorker();
          } else if (kind === "grid") field(ctx!, w, h, x, y, Number(value ?? 72));
          else letters(ctx!, w, h, x, y, String(value ?? "TYPE"));
        }
      } catch { fail(); return; }
      if (animate || turn || Math.abs(x - targetX) + Math.abs(y - targetY) > .0002) {
        last = now;
        schedule();
      } else {
        last = 0;
        budget.reset();
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (w !== rect.width || h !== rect.height) budget.restart();
      w = rect.width;
      h = rect.height;
      // Changing the backing size clears the last frame. Only sync pixels
      // when drawing, including the first frame after an offscreen resize.
      schedule();
    };
    // Keep the canvas and its angles alive while the browser restores its drawing buffer.
    const lost = () => {
      drag = undefined;
      setInterrupted(true);
    };
    const restored = () => {
      setInterrupted(false);
      resize();
    };
    const tapSlop = 8;
    const move = (e: globalThis.PointerEvent) => {
      if (!w || !h || !e.isPrimary || (preview && (e.pointerType === "touch" || !canHover()))) return;
      if (knot && !drag) return;
      if (drag && drag.id === e.pointerId && knot) {
        const dx = e.clientX - drag.left, dy = e.clientY - drag.top;
        if (drag.gesture === "tap") {
          if (Math.hypot(dx, dy) < tapSlop) return;
          // Leave vertical gestures to the page, including the frames before pointercancel.
          drag.gesture = Math.abs(dy) > Math.abs(dx) ? "scroll" : "drag";
        }
        if (drag.gesture === "scroll") return;
        targetX += dx * (e.pointerType === "touch" ? 2 * Math.PI : 5) / w;
        targetY -= dy * 4 / h;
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
      if (preview || e.button !== 0) return;
      if (!e.isPrimary) {
        if (knot && drag) drag.gesture = "scroll";
        return;
      }
      dragSurface.setPointerCapture(e.pointerId);
      if (turn) {
        turn = undefined;
        targetX = x;
      }
      drag = {
        id: e.pointerId, left: e.clientX, top: e.clientY, started: e.timeStamp,
        gesture: knot && e.pointerType === "touch" ? "tap" : "drag",
      };
      move(e);
    };
    const release = (e: globalThis.PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      if (e.type === "pointerup" && drag.gesture === "tap" && e.timeStamp - drag.started < 450
        && Math.hypot(e.clientX - drag.left, e.clientY - drag.top) < tapSlop) {
        targetX = x + Math.PI / 2;
        turn = { from: x, elapsed: 0 };
      }
      drag = undefined;
      schedule();
    };
    const leave = (e: globalThis.PointerEvent) => {
      if (!preview || e.pointerType === "touch" || !canHover()) return;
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
      budget.restart();
      resize();
    }
    observeDensity();
    const size = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(entries => {
      // This observer tracks one canvas. Exit and re-entry can arrive together.
      const entry = entries.at(-1);
      if (!entry) return;
      visible = entry.isIntersecting;
      schedule();
    }, { rootMargin: preview ? "180px 0px" : knot ? "-60px 0px 0px" : "0px" });
    size.observe(canvas);
    visibility.observe(canvas);
    invalidate.current = schedule;
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("resize", resize);
    canvas.addEventListener("contextlost", lost);
    canvas.addEventListener("contextrestored", restored);
    dragSurface.addEventListener("pointerdown", down);
    dragSurface.addEventListener("pointermove", move);
    dragSurface.addEventListener("pointerup", release);
    dragSurface.addEventListener("pointercancel", release);
    dragSurface.addEventListener("lostpointercapture", release);
    dragSurface.addEventListener("pointerleave", leave);
    canvas.addEventListener("keydown", key);
    if (kind === "type") {
      document.fonts.load('600 184px "Inter Tight"', "HOVER ЇЄ").then(schedule, schedule);
      document.fonts.ready.then(schedule);
    }
    return () => {
      disposed = true;
      worker?.terminate();
      invalidate.current = null;
      window.clearTimeout(idle);
      cancelAnimationFrame(frame);
      visibility.disconnect();
      size.disconnect();
      density.removeEventListener("change", changeDensity);
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("contextlost", lost);
      canvas.removeEventListener("contextrestored", restored);
      dragSurface.removeEventListener("pointerdown", down);
      dragSurface.removeEventListener("pointermove", move);
      dragSurface.removeEventListener("pointerup", release);
      dragSurface.removeEventListener("pointercancel", release);
      dragSurface.removeEventListener("lostpointercapture", release);
      dragSurface.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("keydown", key);
    };
  }, [kind, preview, failed]);

  const t = labels[locale];
  return <>
    {!failed && <canvas className={s.canvas} ref={ref} role="img" data-scene={kind}
      style={interrupted ? { visibility: "hidden" } : undefined}
      aria-label={preview ? undefined : t[kind]} tabIndex={preview ? undefined : 0} />}
    {(failed || interrupted) && <span className={s.fallback} style={{ backgroundImage: `url(/lab/${kind}.svg)` }}>
      {!preview && <span>{t.static}</span>}
    </span>}
  </>;
}

export const Knot = (props: SceneProps) => <Surface {...props} kind="knot" />;
export const Type = (props: SceneProps) => <Surface {...props} kind="type" />;
export const Grid = (props: SceneProps) => <Surface {...props} kind="grid" />;

// The original render has a solid black wedge between the two legs of the R.
// Match the panel's coordinate system so the lettering follows the moving split.
function PanelLettering() {
  return (
    <svg aria-hidden="true" className={s.panelLettering} viewBox="0 0 1800 1220">
      <path fill="#4c4e50" d="M695 279.5l5.6 1.7-1.6 2.3 15 4.65-2.35 14.65-25-7.7Z" />
      <path fill="#bdbfbe" stroke="#bdbfbe" strokeOpacity=".5" strokeWidth=".85"
        d="M696.9 287.5l6.1 1.9.65 13.3-14.8-4.6Z" />
    </svg>
  );
}

type RevealLayer = "wire" | "control";
type LayerStatus = Partial<Record<RevealLayer, "ready" | "failed">>;

// The split is driven by CSS. Keep the images and the lettering out of the drag updates.
const RevealArtwork = memo(function RevealArtwork({ preview, locale }: Pick<SceneProps, "preview" | "locale">) {
  const wire = useRef<HTMLSpanElement>(null);
  const held = useRef<number | null>(null);
  const [thumbs, setThumbs] = useState<LayerStatus>({});
  const [originals, setOriginals] = useState<LayerStatus>({});
  const [detailed, setDetailed] = useState(false);
  const t = labels[locale];
  const settled = !!(originals.wire && originals.control);

  // Next Image calls onLoad after decoding. Upgrade the pair together in a
  // quiet frame, including when the user operates the separate range input.
  useEffect(() => {
    if (preview || detailed) return;
    const dialog = wire.current?.closest("dialog");
    if (!dialog) return;
    let timer = 0;
    const schedule = () => {
      window.clearTimeout(timer);
      if (settled && held.current === null) timer = window.setTimeout(() => setDetailed(true), 100);
    };
    // Touch browsers can clear :active as soon as the finger starts moving.
    const hold = (e: globalThis.PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      held.current = e.pointerId;
      window.clearTimeout(timer);
    };
    const release = (e: Event) => {
      if ("pointerId" in e && e.pointerId !== held.current) return;
      held.current = null;
      schedule();
    };
    schedule();
    dialog.addEventListener("pointerdown", hold, true);
    dialog.addEventListener("input", schedule);
    dialog.addEventListener("keydown", schedule);
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    window.addEventListener("blur", release);
    return () => {
      window.clearTimeout(timer);
      dialog.removeEventListener("pointerdown", hold, true);
      dialog.removeEventListener("input", schedule);
      dialog.removeEventListener("keydown", schedule);
      window.removeEventListener("pointerup", release, true);
      window.removeEventListener("pointercancel", release, true);
      window.removeEventListener("blur", release);
    };
  }, [preview, settled, detailed]);

  const layers = ["wire", "control"] as const;
  const missing = layers.some(layer => thumbs[layer] === "failed" && (preview || originals[layer] === "failed"));
  return <>
    {layers.map(layer => {
      const full = originals[layer] === "ready" && (detailed || thumbs[layer] === "failed");
      return (
        <span key={layer} ref={layer === "wire" ? wire : undefined} className={layer === "wire" ? s.wire : s.model}>
          {!full && thumbs[layer] !== "failed" &&
            <Image key="thumb" src={`/lab/thumb/${layer}.webp`} fill unoptimized alt="" draggable={false}
              loading={preview ? "lazy" : "eager"}
              onLoad={() => setThumbs(prev => ({ ...prev, [layer]: "ready" }))}
              onError={() => setThumbs(prev => ({ ...prev, [layer]: "failed" }))} />}
          {!preview && originals[layer] !== "failed" &&
            <Image key="original" src={`/lab/${layer}.webp`} fill unoptimized alt="" draggable={false}
              loading="eager" decoding="async" style={{ visibility: full ? "visible" : "hidden" }}
              onLoad={() => setOriginals(prev => ({ ...prev, [layer]: "ready" }))}
              onError={() => setOriginals(prev => ({ ...prev, [layer]: "failed" }))} />}
          {layer === "control" && (full || thumbs.control === "ready") && <PanelLettering />}
        </span>
      );
    })}
    {missing ? <span className={s.problem}>{t.static}</span> : <>
      <span className={s.left}><span>{t.model}</span></span>
      <span className={s.right}><span>{t.drawing}</span></span>
      <span className={s.seam} />
      <span className={s.handle}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 7-5 5 5 5m8-10 5 5-5 5" /></svg>
      </span>
    </>}
  </>;
});

export function Reveal({ locale, value, preview, onChange }: SceneProps) {
  const [hover, setHover] = useState(52);
  const split = preview ? hover : Number(value);
  const t = labels[locale];
  const move = (e: PointerEvent<HTMLSpanElement>) => {
    if (!e.isPrimary || (preview ? e.pointerType === "touch" || !canHover() : !e.currentTarget.hasPointerCapture(e.pointerId))) return;
    const box = e.currentTarget.getBoundingClientRect();
    const next = Math.round(100 * clamp((e.clientX - box.left) / box.width));
    if (next === split) return;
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
      <RevealArtwork preview={preview} locale={locale} />
    </span>
  );
}

export { Liquid, Story, Depth } from "./extra-scenes";
