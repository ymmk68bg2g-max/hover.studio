"use client";
import { useEffect, useRef, useState } from "react";
import type { SceneProps } from "./scenes";
import type { ExtraKind, mountExtra } from "./extra-motion";
import s from "./lab.module.css";

const captions = {
  "liquid-distortion": {
    ua: "Рухайте вказівником або стрілками, щоб пустити хвилі по металу.",
    en: "Move your pointer or use the arrow keys to send ripples across the metal.",
    fallback: "center / cover no-repeat url(/lab/extra/mercury.webp)",
  },
  "scroll-story": {
    ua: "Прокручуйте або ведіть убік. Стрілка праворуч розбирає об’єктив, ліворуч збирає.",
    en: "Scroll or drag sideways. Right arrow separates the lens, left arrow reassembles it.",
    fallback: [3, 2, 1, 0].map(i => `center / contain no-repeat url(/lab/extra/optics-${i}.webp)`).join(", "),
  },
  "depth-motion": {
    ua: "Змінюйте ракурс гірського пейзажу рухом вказівника або стрілками.",
    en: "Shift the mountain view with your pointer or the arrow keys.",
    fallback: [3, 2, 1, 0].map(i => `center bottom / cover no-repeat url(/lab/extra/peak-${i}.webp)`).join(", ")
      + ", radial-gradient(circle at 38% 34%, #ff4a17 12%, transparent 12.2%)",
  },
};

function Extra({ kind, locale, preview = false, suspended = false, paused = false, value, onChange }: SceneProps & { kind: ExtraKind }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof mountExtra>>(undefined);
  const [failed, setFailed] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const level = typeof value === "number" ? value : kind === "scroll-story" ? 0 : kind === "liquid-distortion" ? 68 : 72;
  const options = useRef({ locale, paused, suspended, value: level, onChange });
  useEffect(() => {
    options.current = { locale, paused, suspended, value: level, onChange };
    renderer.current?.update(options.current);
  }, [locale, paused, suspended, level, onChange]);
  useEffect(() => {
    if (failed) return;
    let disposed = false;
    const fail = () => { if (!disposed) setFailed(true); };
    void import("./extra-motion").then(({ mountExtra }) => {
      if (disposed || !canvas.current) return;
      renderer.current = mountExtra(canvas.current, kind, {
        ...options.current, preview, failed: fail, interrupted: setInterrupted,
        change: v => options.current.onChange?.(v)
      });
    }).catch(fail);
    return () => { disposed = true; renderer.current?.dispose(); renderer.current = undefined; };
  }, [kind, preview, failed]);
  const label = captions[kind][locale];
  return <>
    {!failed && <canvas ref={canvas} className={s.canvas} data-scene={kind}
      style={interrupted ? { visibility: "hidden" } : undefined}
      role={preview ? undefined : "img"} aria-hidden={preview || undefined}
      aria-label={preview ? undefined : label} tabIndex={preview ? undefined : 0} />}
    {(failed || interrupted) && <span className={s.fallback} role="img"
      aria-label={locale === "ua" ? "Статичний перегляд" : "Static preview"}
      style={{ background: captions[kind].fallback, backgroundColor: "#dededb" }} />}
  </>;
}
export function Liquid(props: SceneProps) { return <Extra {...props} kind="liquid-distortion" />; }
export function Story(props: SceneProps) { return <Extra {...props} kind="scroll-story" />; }
export function Depth(props: SceneProps) { return <Extra {...props} kind="depth-motion" />; }
