"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { SceneProps } from "./scenes";
import type { ExtraKind, mountExtra } from "./extra-motion";
import s from "./lab.module.css";

const captions = {
  "liquid-distortion": {
    ua: "Рухайте вказівником або стрілками, щоб пустити хвилі по металу.",
    en: "Move your pointer or use the arrow keys to send ripples across the metal.",
  },
  "scroll-story": {
    ua: "Прокручуйте або ведіть убік. Стрілка праворуч розбирає об’єктив, ліворуч збирає.",
    en: "Scroll or drag sideways. Right arrow separates the lens, left arrow reassembles it.",
  },
  "depth-motion": {
    ua: "Змінюйте ракурс гірського пейзажу рухом вказівника або стрілками.",
    en: "Shift the mountain view with your pointer or the arrow keys.",
  },
};

function Extra({ kind, locale, preview = false, suspended = false, paused = false, value, onChange }: SceneProps & { kind: ExtraKind }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof mountExtra>>(undefined);
  const [failed, setFailed] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const [painted, setPainted] = useState(false);
  const level = typeof value === "number" ? value : kind === "scroll-story" ? 0 : kind === "liquid-distortion" ? 68 : 72;
  const options = useRef({ locale, paused, suspended, value: level, onChange });
  useEffect(() => {
    options.current = { locale, paused, suspended, value: level, onChange };
    renderer.current?.update(options.current);
  }, [locale, paused, suspended, level, onChange]);
  useEffect(() => {
    const node = canvas.current;
    if (failed || !node) return;
    let disposed = false;
    let starting = false;
    let pointer: PointerEvent | undefined;
    let previous: PointerEvent | undefined;
    const hover = window.matchMedia("(any-hover: hover), (any-pointer: fine)");
    const fail = () => { if (!disposed) setFailed(true); };
    const leave = () => { pointer = previous = undefined; };
    const stopListening = () => {
      node.removeEventListener("pointermove", start);
      node.removeEventListener("pointerleave", leave);
      leave();
    };
    function start(event?: PointerEvent) {
      if (event) {
        if (!hover.matches || event.pointerType !== "mouse" || options.current.paused || options.current.suspended) return;
        // WebKit can report a stationary mouse after a tap or scroll. On
        // some versions movementX/Y are also zero for real mouse movement.
        const moved = event.movementX || event.movementY ||
          (previous && (event.clientX !== previous.clientX || event.clientY !== previous.clientY));
        previous = event;
        if (!moved) return;
      }
      pointer = event;
      if (starting) return;
      starting = true;
      void import("./extra-motion").then(({ mountExtra }) => {
        if (disposed || !node) return;
        renderer.current = mountExtra(node, kind, {
          ...options.current, preview, failed: fail, interrupted: setInterrupted,
          initialPointer: () => pointer,
          painted: () => { stopListening(); setPainted(true); },
          change: v => options.current.onChange?.(v)
        });
      }).catch(fail);
    }
    if (preview) {
      // No renderer or layered artwork is needed just to scroll past a card.
      node.addEventListener("pointermove", start);
      node.addEventListener("pointerleave", leave);
    } else start();
    return () => {
      disposed = true;
      stopListening();
      renderer.current?.dispose();
      renderer.current = undefined;
    };
  }, [kind, preview, failed]);
  const label = captions[kind][locale];
  const showPoster = failed || interrupted || !painted;
  return <>
    {showPoster && <picture>
      {kind !== "liquid-distortion" &&
        <source media="(max-width: 690px)" srcSet={`/lab/thumb/${kind}-narrow.webp`} />}
      <Image src={`/lab/thumb/${kind}.webp`} fill unoptimized draggable={false}
        loading={preview ? "lazy" : "eager"} decoding="async" style={{ objectFit: "cover" }}
        alt={failed || interrupted ? locale === "ua" ? "Статичний перегляд" : "Static preview" : ""} />
    </picture>}
    {!failed && <canvas ref={canvas} className={s.canvas} data-scene={kind}
      style={showPoster ? { opacity: 0 } : undefined}
      role={preview ? undefined : "img"} aria-hidden={preview || undefined}
      aria-label={preview ? undefined : label} tabIndex={preview ? undefined : 0} />}
  </>;
}
export function Liquid(props: SceneProps) { return <Extra {...props} kind="liquid-distortion" />; }
export function Story(props: SceneProps) { return <Extra {...props} kind="scroll-story" />; }
export function Depth(props: SceneProps) { return <Extra {...props} kind="depth-motion" />; }
