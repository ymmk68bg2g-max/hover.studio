import { useLayoutEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { SiteLocale } from "../site-chrome";
import { stageLabEffect, toggleLabEffect, useLabSelection } from "../lab-contact";
import { prepareBuilderReturn } from "../scroll-restoration";
import { ActionButtonArrow, UiArrow } from "../ui-arrow";
import { names, type ExperimentId } from "./experiments";
import { copy } from "./registry";
import s from "./lab.module.css";

type SelectionProps = { locale: SiteLocale; selection: readonly ExperimentId[] };
export type SelectionOrigin = { index: number; sheetTop?: number };
type EffectsProps = SelectionProps & { onOpen: (id: ExperimentId, origin: SelectionOrigin) => void };
const count = (size: number) => String(size).padStart(2, "0");

export function Check() {
  return <svg className={s.check} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M1.5 8l4.25 4.25 8.75-9" />
  </svg>;
}

function RemoveIcon() {
  return <svg viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M2 2l12 12M14 2L2 14" />
  </svg>;
}

function Enquire({ locale, selection, id }: SelectionProps & { id?: ExperimentId }) {
  const router = useRouter();
  const t = copy[locale];
  const contact = () => {
    stageLabEffect(selection.length ? undefined : id);
    prepareBuilderReturn("/" + locale, ".contact-form-wrap");
    router.push("/" + locale + "#contact", { scroll: false });
  };
  return (
    <button type="button" data-lab-contact className={s.action} onClick={contact}>
      {!id ? t.enquiry : !selection.length ? t.contact : (
        <span>
          <span className={s.fullLabel}>{t.discuss}</span><span className={s.shortLabel}>{t.enquiry}</span>
          {" · "}{count(selection.length)}
        </span>
      )}
      <ActionButtonArrow />
    </button>
  );
}

export function DemoActions({ locale, id }: { locale: SiteLocale; id: ExperimentId }) {
  const selection = useLabSelection();
  const selected = selection.includes(id);
  const t = copy[locale];
  const label = selected ? t.remove + " " + names[id] : t.add;
  return (
    <div className={s.actions}>
      <button type="button" className={s.toggle} data-lab-toggle aria-pressed={selected}
        title={label} aria-label={label} onClick={() => toggleLabEffect(id)}>
        {selected ? <Check /> : <span className={s.plus} aria-hidden="true" />}
        {selected ? t.added : t.add}
      </button>
      <Enquire locale={locale} selection={selection} id={id} />
      <span className={s.announce} role="status">{t.selected} {selection.length}</span>
    </div>
  );
}

// Called after the demo has closed and the tray and its dialog are available again.
export function restoreSelection(id: ExperimentId, origin: SelectionOrigin, selection: readonly ExperimentId[]) {
  const tray = document.querySelector<HTMLElement>("[data-lab-tray]");
  const sheet = tray?.querySelector<HTMLDialogElement>("[data-lab-sheet]");
  if (!tray || !sheet || !selection.length) return false;

  const target = selection.includes(id) ? id : selection[Math.min(origin.index, selection.length - 1)];
  const selector = `[data-lab-open="${target}"]`;
  const inline = tray.querySelector<HTMLButtonElement>(`:scope > ul ${selector}`);
  const summary = tray.querySelector<HTMLButtonElement>("[data-lab-summary]");
  // Follow the current layout, including rotation and the overflow list on desktop.
  if (inline?.offsetWidth && (origin.sheetTop === undefined || !summary?.offsetWidth)) {
    inline.focus({ preventScroll: true });
  } else {
    sheet.showModal();
    const button = sheet.querySelector<HTMLButtonElement>(selector);
    button?.focus({ preventScroll: true });
    sheet.scrollTop = origin.sheetTop ?? 0;
    // The sheet may be shorter after rotation. Keep the saved offset whenever
    // the entire focused name is still visible below the sticky heading.
    if (button) {
      const row = button.getBoundingClientRect();
      const bounds = sheet.getBoundingClientRect();
      const top = sheet.firstElementChild?.getBoundingClientRect().bottom ?? bounds.top;
      if (row.top < top || row.bottom > bounds.bottom) {
        button.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    }
  }
  return true;
}

function Effects({ locale, selection, onOpen }: EffectsProps) {
  const list = useRef<HTMLUListElement>(null);
  const nextRemove = useRef<ExperimentId | null>(null);
  const missedTouch = useRef(false);
  useLayoutEffect(() => {
    const id = nextRemove.current;
    if (!id) return;
    nextRemove.current = null;
    list.current?.querySelector<HTMLButtonElement>(`[data-lab-remove="${id}"]`)?.focus();
  }, [selection]);

  const open = (button: HTMLButtonElement, id: ExperimentId, index: number) => {
    const sheet = button.closest("dialog");
    const sheetTop = sheet?.scrollTop;
    sheet?.close();
    onOpen(id, { index, sheetTop });
  };
  const remove = (button: HTMLButtonElement, id: ExperimentId, index: number) => {
    nextRemove.current = selection[index + 1] ?? selection[index - 1] ?? null;
    if (!nextRemove.current) {
      button.closest("dialog")?.close();
      const card = document.querySelector<HTMLButtonElement>(`[data-experiment="${id}"]`);
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ behavior: "instant", block: "nearest" });
    }
    toggleLabEffect(id);
  };
  return (
    <ul ref={list} className={s.effects}
      onPointerDownCapture={e => {
        // Chrome may snap a tap in the gap to the nearest button. Use the
        // original touch coordinates before it adjusts the click position.
        missedTouch.current = e.pointerType === "touch" && e.target instanceof Element
          && !e.target.closest("button")?.contains(document.elementFromPoint(e.clientX, e.clientY));
      }}
      onClickCapture={e => {
        if (missedTouch.current && e.detail > 0) e.stopPropagation();
        missedTouch.current = false;
      }}>
      {selection.map((id, i) => (
        <li key={id}>
          <button type="button" data-lab-open={id} aria-haspopup="dialog"
            aria-label={copy[locale].open + " " + names[id]} onClick={e => open(e.currentTarget, id, i)}>
            {names[id]}
          </button>
          <button type="button" data-lab-remove={id} aria-label={copy[locale].remove + " " + names[id]}
            onClick={e => remove(e.currentTarget, id, i)}>
            <RemoveIcon />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Selection({ locale, selection, suspended, onOpen }: EffectsProps & { suspended: boolean }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const dismiss = () => {
    const tray = sheet.current?.parentElement;
    sheet.current?.close();
    const trigger = tray?.querySelector<HTMLButtonElement>("[data-lab-summary]");
    const target = trigger?.offsetWidth ? trigger : tray?.querySelector<HTMLButtonElement>("[data-lab-contact]");
    target?.focus({ preventScroll: true });
  };
  const t = copy[locale];
  const summary = <>{t.selected} <span>{count(selection.length)}</span></>;
  return <>
    <span className={s.announce} role="status">{t.selected} {selection.length}</span>
    {!!selection.length && (
      <div className={s.tray} data-lab-tray inert={suspended}>
        <span className={s.count}>{summary}</span>
        <button type="button" className={s.summary} data-lab-summary aria-haspopup="dialog"
          onClick={() => sheet.current?.showModal()}>
          {summary}<UiArrow direction="up" />
        </button>
        <Effects locale={locale} selection={selection} onOpen={onOpen} />
        <Enquire locale={locale} selection={selection} />
        {!suspended && (
          <dialog ref={sheet} data-lab-sheet className={s.sheet} aria-labelledby="lab-selected"
            onCancel={event => { event.preventDefault(); dismiss(); }}>
            <div className={s.sheetHead}>
              <h2 id="lab-selected" aria-live="polite">{summary}</h2>
              <button type="button" aria-label={t.closeSelection} onClick={dismiss}>
                <UiArrow direction="down" />
              </button>
            </div>
            <Effects locale={locale} selection={selection} onOpen={onOpen} />
            <Enquire locale={locale} selection={selection} />
          </dialog>
        )}
      </div>
    )}
  </>;
}
