"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { clearBuilderSession, saveBuilderSession, setReturnFocus } from "../builder-entry";
import { clearBuilderResult, stageBuilderResult } from "../builder-contact";
import { prepareBuilderReturn } from "../scroll-restoration";
import { Wordmark } from "../wordmark";
import { ActionButtonArrow, UiArrow } from "../ui-arrow";
import { PriceText } from "../price-text";
import { getBrief, getQuestions, getRedesignHint, getResult } from "./copy";
import { isComplete, updateAnswer, type Locale } from "./model";
import { initial, readJourney, type Journey } from "./session";
import { Structure } from "./structure";
import { useEditVisibility } from "./use-edit-visibility";
import s from "./project-builder.module.css";

const ui = {
  ua: {
    close: "Закрити підбір", change: "Switch to English", next: "Далі", back: "Назад",
    finish: "Показати результат", result: "Результат", project: "Ваш проєкт",
    edit: "Змінити відповіді", restart: "Почати спочатку", discuss: "Обговорити проєкт",
    hint: "Перенесемо відповіді у форму. Ви зможете їх змінити.",
    extras: "Вибрані можливості", scope: "Обсяг узгодимо окремо", step: "Крок",
  },
  en: {
    close: "Close project builder", change: "Перейти на українську", next: "Next", back: "Back",
    finish: "Show my result", result: "Your result", project: "Your project",
    edit: "Edit answers", restart: "Start again", discuss: "Discuss my project",
    hint: "We’ll add your answers to the form. You can edit them before sending.",
    extras: "Selected features", scope: "Scope to be agreed", step: "Step",
  },
} as const;

const padded = (number: number) => String(number).padStart(2, "0");

function Progress({ locale, step }: { locale: Locale; step: number }) {
  const label = step === 5 ? ui[locale].result : padded(step) + " / 04";
  return (
    <div className={s.progress} role="status" aria-live="polite" aria-atomic="true">
      {step < 5 && <span className="sr-only">{ui[locale].step} </span>}
      <span>{label}</span>
      <div aria-hidden="true">{[1, 2, 3, 4].map(n =>
        <i key={n} data-filled={n <= step} />)}</div>
    </div>
  );
}

function remember(journey: Journey) {
  saveBuilderSession({ ...journey, v: 1, time: Date.now() });
}

export function ProjectBuilder({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [{ step, answers, origin }, setJourney] = useState(initial);
  const [reverse, setReverse] = useState(false);
  const [editing, setEditing] = useState(false);
  const editList = useEditVisibility(editing);
  const started = useRef(false);
  const leaving = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const lastPress = useRef<{ x: number; y: number; time: number } | null>(null);
  const t = ui[locale];
  const other = locale === "ua" ? "en" : "ua";
  const questions = getQuestions(locale);
  const q = questions[step - 1];
  const result = step === 5 && isComplete(answers) ? getResult(locale, answers) : null;
  const valid = q && (q.field === "features" ? answers.features.length > 0 : !!answers[q.field]);
  const hint = step === 1 && answers.task === "redesign" ? getRedesignHint(locale) : q?.hint;

  // Keep the initial server render independent of tab-local progress.
  const hydrate = useCallback((node: HTMLElement | null) => {
    if (!node || started.current) return;
    started.current = true;
    const saved = readJourney();
    // A native radio can already be checked while the client bundle is loading.
    const checked = node.querySelector<HTMLInputElement>('input[name="task"]:checked');
    const current = checked && saved.step === 1
      ? { ...saved, answers: updateAnswer(saved.answers, "task", checked.value) }
      : saved;
    remember(current);
    setJourney(current);
  }, []);

  useLayoutEffect(() => {
    leaving.current = false;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [step, locale]);

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    const path = "/" + locale + (origin?.suffix ?? "");
    const query = origin?.service ? "?service=" + origin.service : "";
    const source = origin?.source ?? "services";
    setReturnFocus(path, source);
    clearBuilderSession();
    router.replace(path + query + (source === "menu" ? "" : source === "form" ? "#contact" : "#services"), { scroll: false });
  }, [locale, origin, router]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  function change(journey: Journey) {
    remember(journey);
    setJourney(journey);
  }

  // A second tap can land on a different control after a step switch.
  // Filter the repeated gesture, not the first action on the next screen.
  function guardPress(event: MouseEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
    const target = event.target instanceof Element && event.target.closest("button, a, input, label");
    if (!target) return;
    const last = lastPress.current;
    const { clientX: x, clientY: y, timeStamp: time } = event;
    // Fall back to the position and time when the new target resets the count.
    const repeated = event.detail > 0 && last && (event.detail === 2 || time - last.time < 200)
      && Math.abs(x - last.x) <= 8 && Math.abs(y - last.y) <= 8;
    // Switching locale can remount the whole builder between the two clicks.
    const repeatLanguage = event.detail === 2 && target.matches("a[hreflang]");
    if (leaving.current || repeated || repeatLanguage) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    lastPress.current = event.detail > 0 && target.matches("button, a") ? { x, y, time } : null;
  }

  function move(to: number, reset = false) {
    if (leaving.current) return;
    if (reset) clearBuilderResult();
    setEditing(false);
    setReverse(to < step);
    change({ origin, answers: reset ? initial.answers : answers, step: to });
  }

  function discuss() {
    if (leaving.current || !result || !isComplete(answers)) return;
    leaving.current = true;
    stageBuilderResult({
      serviceId: result.serviceId, redesign: result.kind === "redesign",
      brief: { ua: getBrief("ua", answers), en: getBrief("en", answers) },
    });
    const path = "/" + locale + (origin?.source === "form" ? origin.suffix : "");
    clearBuilderSession();
    prepareBuilderReturn(path, ".contact-form-wrap");
    router.replace(path + "#contact", { scroll: false });
  }

  return (
    <div className={s.shell} ref={hydrate} data-builder-step={step} onClickCapture={guardPress}>
      <header className={s.header}>
        <div className={s.brand}>
          <Wordmark href={`/${locale}`} onClick={event => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
            prepareBuilderReturn("", "");
            clearBuilderSession();
          }} />
          <span>Project Builder</span>
        </div>
        <Progress locale={locale} step={step} />
        <div className={s.controls}>
          <Link href={`/${other}/project-builder`} replace prefetch={false} scroll={false} className={s.language}
            onNavigate={() => { leaving.current = true; }}
            aria-label={t.change} hrefLang={other === "ua" ? "uk" : "en"}>
            <span aria-current={locale === "ua"}>UA</span> / <span aria-current={locale === "en"}>EN</span>
          </Link>
          <button className={s.close} type="button" onClick={close} aria-label={t.close}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M21 3 3 21" /></svg>
          </button>
        </div>
      </header>

      <main className={s.workspace} data-result={!!result} data-back={reverse}>
        <section className={s.intro} key={step} aria-labelledby="builder-heading">
          <p className={s.label}>{result ? t.project : q.label}</p>
          <h1 id="builder-heading" tabIndex={-1} ref={heading} className={s.title}>
            {result ? result.title : q.title}
          </h1>
          {result ? (
            <>
              <p className={s.price}><PriceText value={result.price} /></p>
              <p className={s.explanation}>{result.explanation}</p>
              <p className={s.note}>{result.priceNote}</p>
            </>
          ) : (
            <>
              {q.hint && <p id="choice-hint" className={s.hint}>{q.hint}</p>}
              <fieldset className={s.answers} data-field={q.field} aria-labelledby="builder-heading"
                aria-describedby={q.hint ? "choice-hint" : undefined}>
                {q.options.map(({ id, label }, index) => {
                  const multi = q.field === "features";
                  const selected = multi ? answers.features.some(key => key === id) : answers[q.field] === id;
                  return (
                    <label className={s.row} key={id} data-selected={selected}
                      style={{ "--order": index } as CSSProperties}>
                      <input type={multi ? "checkbox" : "radio"} name={q.field} value={id} checked={selected}
                        onChange={() => change({ origin, step, answers: updateAnswer(answers, q.field, id) })} />
                      <span className={s.number} aria-hidden="true">{padded(index + 1)}</span>
                      <span>{label}</span>
                      <span className={s.mark} aria-hidden="true">
                        {multi && <svg viewBox="0 0 16 16"><path d="m2 8 4 4 8-8" /></svg>}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
              {step === 1 && <p className={s.redesign} aria-live="polite">{hint}</p>}
            </>
          )}
        </section>
        <Structure locale={locale} answers={answers} step={step} />
        <div className={s.actions}>
          {result ? (
            <>
              {!!result.featureLabels.length && (
                <section className={s.extras}>
                  <h2>{t.extras}</h2>
                  <ul>{result.featureLabels.map(label => <li key={label}>{label}</li>)}</ul>
                  <p className={s.note}>{t.scope}</p>
                </section>
              )}
              <button type="button" data-discuss className={s.primary} onClick={discuss}>
                {t.discuss} <ActionButtonArrow />
              </button>
              <p className={s.note}>{t.hint}</p>
              <div className={s.secondary}>
                <button type="button" onClick={() => setEditing(!editing)}
                  aria-expanded={editing} aria-controls="edit-answers">
                  {t.edit} <UiArrow direction={editing ? "up" : "down"} />
                </button>
                <button type="button" onClick={() => move(1, true)}>{t.restart}</button>
              </div>
              <div id="edit-answers" ref={editList} hidden={!editing} className={s.edit}>
                {questions.map((item, index) => (
                  <button type="button" key={item.field} onClick={() => move(index + 1)}>
                    <span>{padded(index + 1)} / {item.label}</span><UiArrow />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className={s.navigation}>
              {step > 1 && <button type="button" className={s.back} onClick={() => move(step - 1)}>
                <UiArrow direction="left" />{t.back}
              </button>}
              <button type="button" className={s.primary} disabled={!valid} data-next onClick={() => move(step + 1)}>
                {step === 4 ? t.finish : t.next} <ActionButtonArrow />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
