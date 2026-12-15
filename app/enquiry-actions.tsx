import { useRef, useState } from "react";
import { commit, enquiry, hasContacts, hasEdits, lifetime } from "./enquiry";
import { labPhrase, part } from "./enquiry-message";
import { names, type ExperimentId } from "./lab/experiments";
import type { ServiceLocale } from "./services";
import { UiArrow } from "./ui-arrow";
import styles from "./builder-contact.module.css";

const labels = {
  ua: {
    save: "Зберегти текст у цій вкладці на 30 хв", cancel: "Скасувати збереження",
    saved: "Текст збережено в цій вкладці до", minute: "Дозвіл діє 30 хв від моменту згоди.",
    unsaved: "Після оновлення сторінки ваші правки тексту буде втрачено.",
    unavailable: "Сховище недоступне. Після оновлення сторінки чернетку буде втрачено.",
    expired: "Строк збереження минув. Після оновлення чернетка не відновиться.",
    contacts: "Контактні дані зберігаються лише до оновлення сторінки.",
    lost: "Після оновлення не відновлено", text: "ручні правки", personal: "контактні дані",
    reset: "Скинути чернетку", ask: "Очистити форму, відповіді та добірку LAB⁺?",
    confirm: "Очистити все", keep: "Залишити", clear: "Прибрати ефекти",
    forget: "Скинути вибір LAB⁺ без зміни тексту", edited: "Ви змінили блок LAB⁺. Текст залишили без змін. Новий варіант можна скопіювати.",
    add: "Додати ефект до повідомлення", many: "Додати ефекти до повідомлення", update: "Оновити ефекти",
    skip: "Не зараз", longer: "Блок не вміщується. Скоротіть повідомлення до додавання ефектів. Ліміт — 4 000 символів.",
    plus: "Додаємо", minus: "Прибираємо", order: "Новий порядок", copy: "Скопіювати", copied: "Скопійовано",
    marked: "Текст виділено для копіювання.", added: "Ефекти додано", single: "Ефект додано", removed: "Вибір LAB⁺ очищено",
    language: "Переклад не вміщується в 4 000 символів. Залишили початковий текст.",
    review: "Ручні правки попереднього перегляду не збережуться після оновлення.",
  },
  en: {
    save: "Save message in this tab for 30 min", cancel: "Stop saving",
    saved: "Message saved in this tab until", minute: "Permission lasts 30 min from your consent.",
    unsaved: "Reloading this page will discard your message edits.",
    unavailable: "Storage is unavailable. Reloading will discard this draft.",
    expired: "Saving has expired. Reloading will discard this draft.",
    contacts: "Contact details are kept only until you reload.",
    lost: "Not restored after reload", text: "manual edits", personal: "contact details",
    reset: "Reset draft", ask: "Clear the form, your answers and the LAB⁺ selection?",
    confirm: "Clear everything", keep: "Keep draft", clear: "Remove effects",
    forget: "Clear LAB⁺ selection and keep my text", edited: "You edited the LAB⁺ block. Your text is unchanged. You can copy the new version below.",
    add: "Add effect to message", many: "Add effects to message", update: "Update effects",
    skip: "Not now", longer: "There isn’t enough space. Shorten your message before adding effects. The limit is 4,000 characters.",
    plus: "Adding", minus: "Removing", order: "New order", copy: "Copy", copied: "Copied",
    marked: "Text selected for copying.", added: "Effects added", single: "Effect added", removed: "LAB⁺ selection cleared",
    language: "The translation exceeds 4,000 characters. Your original text is unchanged.",
    review: "Manual changes in the preview will be lost on reload.",
  },
};

type Props = {
  locale: ServiceLocale;
  state: ReturnType<typeof enquiry>;
  choose: (ids?: ExperimentId[]) => void;
};

export function LabProposal({ locale, state, ids, choose, tooLong }: Props & { ids: ExperimentId[]; tooLong: boolean }) {
  const { form } = state;
  const { applied } = form;
  const t = labels[locale];
  const locked = !!applied.length && !part(form, "lab");
  const added = ids.filter(id => !applied.includes(id));
  const removed = applied.filter(id => !ids.includes(id));
  const list = (items: ExperimentId[]) => items.map(id => names[id]).join(" · ");
  const proposal = useRef<HTMLParagraphElement>(null);
  const [copy, setCopy] = useState<"copy" | "copied" | "marked">("copy");
  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(labPhrase(locale, ids));
      setCopy("copied");
    } catch {
      const node = proposal.current;
      if (node) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        setCopy("marked");
      }
    }
  };

  return (
    <div className={`${styles.options} ${styles.effect}`} role="group" aria-labelledby="contact-lab-effect">
      <span id="contact-lab-effect">LAB⁺ / {list(ids)}</span>
      {!!applied.length && <p>
        {[added.length && t.plus + " — " + list(added), removed.length && t.minus + " — " + list(removed)]
          .filter(Boolean).join("\n") || t.order}
      </p>}
      {locked && <><p>{t.edited}</p><p className={styles.sample} ref={proposal}>{labPhrase(locale, ids)}</p></>}
      <div className={styles.decisions}>
        {locked ? <button type="button" onClick={copyText} aria-live="polite" data-lab-copy>{t[copy]}</button>
          : <button type="button" data-lab-apply onClick={() => choose(ids)}>
            {applied.length ? t.update : ids.length === 1 ? t.add : t.many} <UiArrow direction="down" />
          </button>}
        <button type="button" data-lab-decline onClick={() => choose()}>{t.skip}</button>
      </div>
      {tooLong && <p role="status">{t.longer}</p>}
    </div>
  );
}

export function DraftActions({ locale, state, choose, reset, notice }: Props & {
  reset: () => void; notice?: "added" | "single" | "removed";
}) {
  const { form, consent, unavailable, expired, selected } = state;
  const t = labels[locale];
  const [confirming, setConfirming] = useState(false);
  const resetLink = useRef<HTMLButtonElement>(null);
  const hasText = hasEdits(form);
  const personal = hasContacts(form);
  const changed = hasText || personal || form.applied.length || form.assistance || form.manual || form.budgetId
    || selected.length || consent || state.journey || form.lostContacts || form.lostText || form.editedBrief;
  const lost = [form.lostText && t.text, form.lostContacts && t.personal].filter(Boolean).join(", ");
  const mismatched = form.parts.some(p => p.locale !== locale);
  const cancel = () => {
    setConfirming(false);
    resetLink.current?.focus();
  };
  if (!changed && !notice) return null;
  return <div className={styles.draft} onKeyDown={event => {
    if (event.key === "Escape" && confirming) { event.preventDefault(); cancel(); }
  }}>
    <div aria-live="polite" className={styles.notes}>
      {notice && <span className={styles.notice}>{t[notice]}</span>}
      {lost && <span data-draft-loss>{t.lost} — {lost}.</span>}
      {mismatched && <span>{t.language}</span>}
      {unavailable ? <span data-draft-warning>{t.unavailable}</span>
        : expired ? <span data-draft-warning>{t.expired}</span>
        : consent ? <span data-draft-saved>{t.saved} {new Date(consent).toLocaleTimeString(locale === "ua" ? "uk-UA" : "en-GB", { hour:"2-digit", minute:"2-digit" })}. {t.minute}</span>
        : hasText && <span data-draft-warning>{t.unsaved}</span>}
      {form.assistance?.review?.edited && <span>{t.review}</span>}
      {personal && <span>{t.contacts}</span>}
    </div>
    <div className={styles.tools}>
      {(!!consent || hasText) && <button type="button"
        data-draft-save={!consent || undefined} data-draft-cancel={!!consent || undefined}
        onClick={() => {
          commit({ consent: consent ? 0 : Date.now() + lifetime });
          if (consent && !hasText) resetLink.current?.focus();
        }}>{consent ? t.cancel : t.save}</button>}
      {!!form.applied.length && <button type="button" data-lab-clear onClick={() => choose([])}>
        {part(form, "lab") ? t.clear : t.forget}
      </button>}
      {!!changed && <button type="button" ref={resetLink} data-draft-reset aria-expanded={confirming}
        onClick={() => setConfirming(!confirming)}>{t.reset}</button>}
    </div>
    {confirming && <div className={styles.tools} role="group" aria-label={t.ask}>
      <span>{t.ask}</span>
      <button type="button" data-draft-confirm onClick={() => { setConfirming(false); reset(); }}>{t.confirm}</button>
      <button type="button" onClick={cancel}>{t.keep}</button>
    </div>}
  </div>;
}
