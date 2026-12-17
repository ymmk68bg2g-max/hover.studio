"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { SiteLocale } from "../site-chrome";
import { useLabSelection } from "../lab-contact";
import { navigateToAnchor, rememberScrollPosition } from "../scroll-restoration";
import { UiArrow } from "../ui-arrow";
import { isExperiment, names, type ExperimentId } from "./experiments";
import { copy, ids, registry } from "./registry";
import { Knot } from "./scenes";
import { Check, DemoActions, restoreSelection, Selection, type SelectionOrigin } from "./selection";
import s from "./lab.module.css";

const motionQuery = "(prefers-reduced-motion: reduce)";
function observeMotion(notify: () => void) {
  const query = matchMedia(motionQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
const reduced = () => matchMedia(motionQuery).matches;

function Pause({ locale, paused, toggle }: { locale: SiteLocale; paused: boolean; toggle: () => void }) {
  return <button type="button" className={s.pause} onClick={toggle}
    aria-label={paused ? copy[locale].resume : copy[locale].pause}>
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d={paused ? "M4 2L14 8 4 14Z" : "M4 2h2.7v12H4zm5.3 0H12v12H9.3z"} />
    </svg>
  </button>;
}

function Plus() {
  return <span aria-hidden="true" className={s.plus} />;
}

function ViewIcon({ list }: { list: boolean }) {
  return <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d={list ? "M1 3h16M1 9h16M1 15h16" : "M1 1h6v6H1zm10 0h6v6h-6zM1 11h6v6H1zm10 0h6v6h-6z"} />
  </svg>;
}

// pushState does not dispatch hashchange. Keep native Back/Forward and the
// dialog on the same snapshot, without pushing another entry for each arrow.
const labChange = "hover:lab-change";
function observeDemo(notify: () => void) {
  const events = ["popstate", "hashchange", labChange];
  events.forEach(name => window.addEventListener(name, notify));
  return () => events.forEach(name => window.removeEventListener(name, notify));
}
function currentDemo() {
  const id = location.hash.slice(1);
  return isExperiment(id) ? id : null;
}
type DemoOpener = { id: ExperimentId; y?: number; origin?: SelectionOrigin };
function navigate(id: ExperimentId | null, push = false, origin?: SelectionOrigin) {
  const path = location.pathname + location.search + (id ? "#" + id : "");
  if (push && id) {
    rememberScrollPosition();
    history.pushState({ labOpener: { id, y: scrollY, origin } }, "", path);
  } else {
    history.replaceState({ labOpener: history.state?.labOpener }, "", path);
  }
  window.dispatchEvent(new Event(labChange));
}

function Demo({ id, locale, paused, toggle }: {
  id: ExperimentId; locale: SiteLocale; paused: boolean; toggle: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [values, setValues] = useState<Partial<Record<ExperimentId, string | number>>>({});
  const t = copy[locale];
  const { hint, control, description, Scene, animated } = registry[id];
  const value = values[id] ?? control.initial;
  const update = (next: string | number) => setValues(prev => ({ ...prev, [id]: next }));
  const step = (delta: number) => navigate(ids[(ids.indexOf(id) + delta + ids.length) % ids.length]);
  const close = () => {
    if (history.state?.labOpener) history.back();
    else navigate(null);
  };
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    // Start at the experiment name. Tab then reaches the first navigation button.
    title.current?.focus({ preventScroll: true });
    return () => node.close();
  }, []);
  useLayoutEffect(() => {
    dialog.current!.scrollTop = 0;
  }, [id]);

  return (
    <dialog ref={dialog} className={s.dialog} aria-labelledby="lab-name"
      onCancel={e => { e.preventDefault(); close(); }}>
      <div className={s.explore}>
        <div className={s.head}>
          <span className={s.miniLogo} aria-hidden="true">LAB<Plus /></span>
          <h2 ref={title} id="lab-name" tabIndex={-1} aria-live="polite">{names[id]}</h2>
          <div className={s.pager}>
            <button type="button" aria-label={t.prev} onClick={() => step(-1)}><UiArrow direction="left" /></button>
            <button type="button" aria-label={t.next} onClick={() => step(1)}><UiArrow direction="right" /></button>
            <button type="button" aria-label={t.close} className={s.close} onClick={close}>
              <svg viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 3l14 14M17 3 3 17" /></svg>
            </button>
          </div>
        </div>
        <div className={s.stage}>
          <Scene key={id} locale={locale} paused={paused} value={value} onChange={update} />
          {animated && <Pause locale={locale} paused={paused} toggle={toggle} />}
        </div>
        <div className={s.adjust}>
          <p id="lab-hint">{hint[locale]}</p>
          <div className={s.control} key={id}>
            <label htmlFor="lab-value">{control.label[locale]}</label>
            {control.kind === "text"
              ? <input type="text" id="lab-value" maxLength={12} autoComplete="off" spellCheck={false}
                  value={value} aria-describedby="lab-hint" onChange={e => update(e.target.value)} />
              : <>
                  <input type="range" id="lab-value" min={0} max={100} value={value}
                    aria-valuetext={value + "%"} aria-describedby="lab-hint" onChange={e => update(e.target.valueAsNumber)} />
                  <output htmlFor="lab-value">{value}%</output>
                </>}
          </div>
        </div>
        <div className={s.info}>
          <p>{description[locale]}</p>
          <DemoActions locale={locale} id={id} />
        </div>
      </div>
    </dialog>
  );
}

// The layout preference is shared across locale changes in this tab only.
let previousList = false;
export function Lab({ locale }: { locale: SiteLocale }) {
  const t = copy[locale];
  const [list, setList] = useState(() => previousList);
  const selection = useLabSelection();
  const prefersStill = useSyncExternalStore(observeMotion, reduced, () => true);
  const [override, setOverride] = useState<boolean>();
  const paused = override ?? prefersStill;
  const toggle = () => setOverride(!paused);
  const active = useSyncExternalStore(observeDemo, currentDemo, () => null);
  const opener = useRef<DemoOpener | null>(null);
  useLayoutEffect(() => {
    if (active) {
      const from = history.state?.labOpener;
      opener.current = from && isExperiment(from.id) ? from : { id: active };
    } else if (opener.current) {
      const { id, y, origin } = opener.current;
      opener.current = null;
      if (location.pathname !== `/${locale}/lab`) return;
      if (y !== undefined) window.scrollTo({ top: y, behavior: "instant" });
      if (origin && restoreSelection(id, origin, selection)) return;
      const card = document.querySelector<HTMLButtonElement>(`[data-experiment="${id}"]`);
      card?.focus({ preventScroll: true });
      if (y === undefined) card?.scrollIntoView({ block: "center", behavior: "instant" });
      else if (origin && card) {
        // The empty tray is gone. Keep Back's scroll restoration from pulling
        // the focused gallery card off screen again. The URL stays unchanged.
        card.scrollIntoView({ block: "center", behavior: "instant" });
        navigateToAnchor(location.href);
      }
    }
  }, [active, locale, selection]);

  return (
    <main id="main" className={s.main} data-floating-contact-blocker>
      <div className={s.hero} data-scroll-region="lab-hero">
        <div className={s.intro}>
          <h1 aria-label="HOVER LAB⁺">HOVER <span>LAB<Plus /></span></h1>
          <p>{t.lead}</p>
        </div>
        <div className={s.sculpture}>
          <div className={s.knot}><Knot locale={locale} paused={paused} suspended={!!active} /></div>
          <span className={s.mark} /><span className={s.mark} /><span className={s.mark} />
          <div className={s.gesture}>
            <span className={s.dragHint}>{t.drag}</span>
            <span className={s.touchHint}>{t.touch}</span>
            <Pause locale={locale} paused={paused} toggle={toggle} />
          </div>
        </div>
      </div>
      <section className={s.guide} aria-labelledby="lab-guide" data-scroll-region="lab-guide">
        <div>
          <h2 id="lab-guide" className="content-heading">{t.guide.title} <span>{t.guide.accent}</span></h2>
          <p className="content-body">{t.guide.idea}</p>
        </div>
        <div>
          <p className={s.examples}>{t.guide.examples}</p>
          <div>
            <p className="content-body">{t.guide.performance}</p>
            <p className={s.tryIt}><UiArrow direction="down" />{t.guide.tryIt}</p>
          </div>
        </div>
      </section>
      <section aria-labelledby="lab-gallery" data-scroll-region="lab-gallery">
        <div className={s.bar}>
          <h2 id="lab-gallery">{t.title}</h2>
          <div className={s.views}>
            {(["grid", "list"] as const).map(mode => (
              <button type="button" key={mode} aria-pressed={list === (mode === "list")}
                aria-label={t[mode]} onClick={() => { previousList = mode === "list"; setList(previousList); }}>
                <ViewIcon list={mode === "list"} /><span>{t[mode]}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className={s.gallery} data-view={list ? "list" : "grid"}>
            {ids.map(id => {
              const { Scene, category } = registry[id];
              const selected = selection.includes(id);
              return (
                <button key={id} className={s.card} type="button" data-experiment={id}
                  data-lab-selected={selected}
                  aria-label={`${t.open} ${names[id]} · ${category[locale]}${selected ? " · " + t.added : ""}`} aria-haspopup="dialog"
                  onClick={() => navigate(id, true)}>
                  <span className={s.art} aria-hidden="true">
                    <Scene preview locale={locale} paused={paused} suspended={!!active} />
                  </span>
                  <span className={s.expand} aria-hidden="true">
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5" />
                    </svg>
                  </span>
                  <span className={s.caption}><span>{names[id]}{selected && <Check />}</span><span>{category[locale]}</span></span>
                </button>
              );
            })}
          </div>
          <Selection locale={locale} selection={selection} suspended={!!active}
            onOpen={(id, origin) => navigate(id, true, origin)} />
        </div>
      </section>
      {active && <Demo id={active} locale={locale} paused={paused} toggle={toggle} />}
    </main>
  );
}
