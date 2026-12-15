import { useRef } from "react";
import { useRouter } from "next/navigation";
import type { SiteLocale } from "../site-chrome";
import { stageLabEffect, toggleLabEffect, useLabSelection } from "../lab-contact";
import { prepareBuilderReturn } from "../scroll-restoration";
import { ActionButtonArrow, UiArrow } from "../ui-arrow";
import { names, type ExperimentId } from "./experiments";
import { copy } from "./registry";
import s from "./lab.module.css";

type SelectionProps = { locale: SiteLocale; selection: readonly ExperimentId[] };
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

function Effects({ locale, selection }: SelectionProps) {
  const remove = (button: HTMLButtonElement, id: ExperimentId, index: number) => {
    // Transfer focus before the list item or the whole panel disappears.
    const buttons = button.closest("ul")?.querySelectorAll("button");
    const next = buttons?.[index + 1];
    const target = next?.offsetWidth ? next : buttons?.[index - 1];
    if (target) target.focus();
    else {
      button.closest("dialog")?.close();
      const card = document.querySelector<HTMLButtonElement>(`[data-experiment="${id}"]`);
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ behavior: "instant", block: "nearest" });
    }
    toggleLabEffect(id);
  };
  return (
    <ul className={s.effects}>
      {selection.map((id, i) => (
        <li key={id}>
          <button type="button" data-lab-remove={id} aria-label={copy[locale].remove + " " + names[id]}
            onClick={e => remove(e.currentTarget, id, i)}>
            {names[id]}<RemoveIcon />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Selection({ locale, selection, suspended }: SelectionProps & { suspended: boolean }) {
  const sheet = useRef<HTMLDialogElement>(null);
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
        <Effects locale={locale} selection={selection} />
        <Enquire locale={locale} selection={selection} />
        {!suspended && (
          <dialog ref={sheet} data-lab-sheet className={s.sheet} aria-labelledby="lab-selected"
            onClose={event => {
              // The compact trigger can disappear on rotation to desktop.
              const tray = event.currentTarget.parentElement;
              const trigger = tray?.querySelector<HTMLButtonElement>("[data-lab-summary]");
              const target = trigger?.offsetWidth ? trigger : tray?.querySelector<HTMLButtonElement>("[data-lab-contact]");
              target?.focus({ preventScroll: true });
            }}>
            <div className={s.sheetHead}>
              <h2 id="lab-selected" aria-live="polite">{summary}</h2>
              <button type="button" aria-label={t.closeSelection} onClick={() => sheet.current?.close()}>
                <UiArrow direction="down" />
              </button>
            </div>
            <Effects locale={locale} selection={selection} />
            <Enquire locale={locale} selection={selection} />
          </dialog>
        )}
      </div>
    )}
  </>;
}
