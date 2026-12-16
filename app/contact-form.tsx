"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { contactIntegrationStatus, privacyPublicationStatus } from "./client-experience-config";
import { contactEmail } from "./contact-settings";
import { CONTACT_REQUEST_TIMEOUT_MS, submitContactRequest } from "./contact-request";
import { ContactTurnstile } from "./contact-turnstile";
import { reportContactConversion } from "./google-ads-conversion";
import {
  budgetIds,
  validateContactPayload,
  type ContactField,
} from "./contact-schema";
import { getServices, type ServiceLocale, type ServiceSlug } from "./services";
import { ActionButtonArrow, UiArrow } from "./ui-arrow";
import { BuilderEntry, clearBuilderSession } from "./builder-entry";
import { bindBuilderForm, buildReview, insertBrief, localizeDraft } from "./builder-contact";
import { stageLabEffect, takeLabEffect } from "./lab-contact";
import type { ExperimentId } from "./lab/experiments";
import { commit, clearEnquiry, empty, enquiry, subscribe } from "./enquiry";
import { applyLab, editMessage, editReview, offerLab, part, reviewDraft, type Draft } from "./enquiry-message";
import { DraftActions, LabProposal } from "./enquiry-actions";
import styles from "./builder-contact.module.css";

type FormStatus = "idle" | "loading" | "success" | "validation" | "server" | "network" | "timeout" | "verification" | "rate-limit";

const copy = {
  en: {
    fields: { name: "NAME", email: "EMAIL", company: "COMPANY", serviceId: "PROJECT TYPE", budgetId: "BUDGET", message: "MESSAGE" },
    select: "SELECT",
    notSureService: "Not sure yet",
    choose: "Help me choose",
    compact: "Help me choose",
    added: "Answers added",
    use: "Use",
    add: "Add my answers",
    review: "Review updated answers",
    reviewIntro: "You edited your message after the previous selection. We’ve prepared updated answers for you to review.",
    preview: "Proposed message (editable)",
    apply: "Apply updated answers",
    keep: "Keep my message",
    resolve: "Apply the updated answers or keep your message before sending.",
    checkPreview: "The original message has changed. Check your edited version before applying it.",
    shorten: "Shorten the proposed message to 4,000 characters.",
    emptyPreview: "Enter a message or keep your original one.",
    tooLong: "There isn’t enough space for the full brief. Shorten your message or copy the parts you need.",
    linkHint: "You can include a link to your existing website.",
    budgets: ["$850–$1,350", "$1,350–$1,950", "$1,950–$3,650", "$3,650+", "Not sure yet"],
    send: "SEND",
    sending: "Sending…",
    successThanks: "THANK YOU!",
    successConfirmation: "YOUR ENQUIRY HAS BEEN SENT.",
    successBody: "We’ll review the details and reply to the email address you provided.",
    reset: "NEW ENQUIRY",
    required: "Required",
    validation: "Check the marked fields and try again.",
    server: `Submission is currently unavailable. Your entries remain in the form. You can also email ${contactEmail}.`,
    network: "We couldn’t reach the server. Check your connection and try again.",
    timeout: `We couldn’t confirm that the enquiry was received. Your entries remain in the form. You can contact us at ${contactEmail} to check.`,
    verification: "Please complete the verification below, then try sending again. Your entries remain in the form.",
    rateLimit: "Too many attempts. Please wait before trying again. Your entries remain in the form.",
    fieldError: "Check this field.",
    emailError: "Enter a valid email address.",
    pendingNotice: "The secure delivery channel is still being configured. The form will never show success unless the server confirms receipt.",
    privacyNotice: "We use the details in this form only to review and reply to your enquiry.",
    privacyLink: "Privacy Policy",
  },
  ua: {
    fields: { name: "ІМ’Я", email: "EMAIL", company: "КОМПАНІЯ", serviceId: "ТИП ПРОЄКТУ", budgetId: "БЮДЖЕТ", message: "ПОВІДОМЛЕННЯ" },
    select: "ОБЕРІТЬ",
    notSureService: "Потрібна консультація",
    choose: "Допоможіть обрати",
    compact: "Підібрати",
    added: "Відповіді додано",
    use: "Обрати",
    add: "Додати відповіді",
    review: "Переглянути оновлені відповіді",
    reviewIntro: "Ви змінили повідомлення після попереднього підбору. Ми підготували оновлені відповіді. Перегляньте їх перед застосуванням.",
    preview: "Майбутнє повідомлення (можна редагувати)",
    apply: "Застосувати оновлені відповіді",
    keep: "Залишити моє повідомлення",
    resolve: "Перед надсиланням застосуйте оновлені відповіді або залиште своє повідомлення.",
    checkPreview: "Початкове повідомлення змінилося. Перевірте відредагований варіант перед застосуванням.",
    shorten: "Скоротіть майбутнє повідомлення до 4 000 символів.",
    emptyPreview: "Введіть повідомлення або залиште попереднє.",
    tooLong: "Бриф не вміщується. Скоротіть повідомлення або скопіюйте потрібні фрагменти.",
    linkHint: "Можете додати посилання на ваш сайт.",
    budgets: ["35–55 ТИС. ГРН", "55–80 ТИС. ГРН", "80–150 ТИС. ГРН", "150 ТИС.+ ГРН", "Ще не визначився"],
    send: "НАДІСЛАТИ",
    sending: "Надсилаємо…",
    successThanks: "ДЯКУЄМО!",
    successConfirmation: "ЗАПИТ НАДІСЛАНО.",
    successBody: "Переглянемо деталі та відповімо на вказану електронну адресу.",
    reset: "НОВИЙ ЗАПИТ",
    required: "Обов’язкове поле",
    validation: "Перевірте позначені поля й спробуйте ще раз.",
    server: `Надсилання зараз недоступне. Дані залишилися у формі. Ви також можете написати на ${contactEmail}.`,
    network: "Не вдалося зв’язатися із сервером. Перевірте мережу та повторіть спробу.",
    timeout: `Не вдалося підтвердити отримання запиту. Дані залишилися у формі. Для уточнення напишіть на ${contactEmail}.`,
    verification: "Пройдіть перевірку нижче та спробуйте надіслати ще раз. Дані залишилися у формі.",
    rateLimit: "Забагато спроб. Зачекайте перед наступним надсиланням. Дані залишилися у формі.",
    fieldError: "Перевірте це поле.",
    emailError: "Вкажіть коректну електронну адресу.",
    pendingNotice: "Безпечний канал надсилання ще налаштовується. Форма не покаже успіх без підтвердження сервера.",
    privacyNotice: "Використовуємо дані з форми лише для розгляду звернення та відповіді на нього.",
    privacyLink: "Політика конфіденційності",
  },
} as const;

export function ContactForm({ locale, initialService, preselectionKey, showBuilder }: {
  locale: ServiceLocale; initialService?: ServiceSlug; preselectionKey?: string; showBuilder?: boolean;
}) {
  const t = copy[locale];
  const services = getServices(locale);
  const turnstileConfigured = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim());
  const [status, setStatus] = useState<FormStatus>("idle");
  const [selection, setSelection] = useState({ requested: initialService, context: preselectionKey, value: initialService ?? "", manual: false });
  const [state, setState] = useState(empty);
  const { form: draft } = state;
  const { assistance } = draft;
  const [pending, setPending] = useState<ExperimentId[]>();
  const [notice, setNotice] = useState<"added" | "single" | "removed">();
  const [tooLong, setTooLong] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const reviewPanel = useRef<HTMLDetailsElement>(null);
  const [reviewHint, setReviewHint] = useState<"resolve" | "checkPreview" | null>(null);
  const firstMount = useRef(true);
  const bindForm = useCallback((form: HTMLFormElement | null) => {
    if (!form || !textarea.current) return;
    if (firstMount.current) {
      firstMount.current = false;
      const field = textarea.current;
      const snapshot = enquiry();
      const saved = localizeDraft(snapshot.form, locale, field.maxLength);
      // Do not clobber input already typed while hydration was pending.
      const early = { ...saved };
      for (const name of ["name", "email", "company", "budgetId"] as const) {
        const control = form.elements.namedItem(name) as HTMLInputElement;
        if (control.value) early[name] = control.value;
        else control.value = saved[name];
      }
      const service = (form.elements.namedItem("serviceId") as HTMLSelectElement).value;
      if (service && service !== initialService) {
        early.manual = true;
        early.serviceId = service;
      }
      const current = field.value ? editMessage(early, field.value) : early;
      const ids = takeLabEffect(locale, window.location);
      const offered = offerLab(current, ids, locale, field.maxLength);
      const next = offered.draft;
      field.value = next.message;
      if (offered.added) {
        setNotice(next.applied.length === 1 ? "single" : "added");
        field.scrollTop = field.scrollHeight;
      }
      setPending(offered.pending);
      setSelection(previous => ({ ...previous, value: next.serviceId || initialService || "", manual: next.manual }));
      const typed = current !== early || (Object.keys(early) as (keyof Draft)[]).some(k => early[k] !== saved[k]);
      setState(commit({ form: next }, typed || !!offered.added));
    } else setState(enquiry());
    // Only an explicit language switch may carry an open offer to the
    // translated form. Back, Forward, ordinary links and F5 never restage it.
    const unbind = bindBuilderForm(form, pending ? () => stageLabEffect() : undefined);
    const unsubscribe = subscribe(() => setState(enquiry()));
    return () => { unsubscribe(); unbind(); };
  }, [initialService, locale, pending, setNotice, setPending, setSelection, setState]);

  // A regular service link changes the route hint. Retain the message and
  // both owned ranges across ordinary internal navigation.
  if (selection.requested !== initialService || selection.context !== preselectionKey) {
    setSelection({
      requested: initialService, context: preselectionKey,
      value: initialService ?? selection.value,
      manual: !initialService && selection.manual,
    });
  }
  const serviceId = selection.value;
  const result = assistance?.result;
  const review = assistance?.review;
  const brief = part(draft, "brief");
  const previewError = review && (!review.preview.trim() ? t.emptyPreview
    : review.preview.length > 4000 ? t.shorten : undefined);
  const conflictingType = result && serviceId !== result.serviceId;
  const suggestedLabel = services.find(service => service.id === result?.serviceId)?.formLabel ?? t.notSureService;
  const update = (values: Partial<Draft>) => {
    commit({ form: { ...enquiry().form, serviceId, manual: selection.manual, ...values } });
  };
  const selectService = (value: string, manual: boolean) => {
    setSelection({ ...selection, value, manual });
    update({ serviceId: value, manual });
  };
  const resetBuilder = () => {
    clearEnquiry();
    clearBuilderSession();
    setState(empty);
    setNotice(undefined);
    setPending(undefined);
    setTooLong(false);
    setReviewHint(null);
    setSelection({ requested: initialService, context: preselectionKey, value: initialService ?? "", manual: false });
    firstMount.current = true;
  };
  const [errors, setErrors] = useState<Partial<Record<ContactField, string>>>({});
  const showMessage = (next: Draft, kind: "brief" | "lab") => {
    const field = textarea.current;
    if (!field) return;
    field.value = next.message;
    const end = part(next, kind)?.end ?? next.message.length;
    field.focus({ preventScroll: true });
    field.setSelectionRange(end, end);
    // Wait for the expanded field to settle; do not scroll an unrelated
    // paragraph into view when the block has a long manual suffix.
    requestAnimationFrame(() => {
      if (!field.isConnected || field.value !== next.message) return;
      if (end === next.message.length) field.scrollTop = field.scrollHeight;
      field.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    setErrors(current => ({ ...current, message: undefined }));
  };
  const insertAnswers = () => {
    const field = textarea.current;
    if (!result || !field) return;
    const next = insertBrief(enquiry().form, result, locale, field.maxLength);
    if (!next) {
      update({ assistance: { ...assistance, tooLong: true } });
      return;
    }
    update(next);
    showMessage(next, "brief");
  };
  const chooseEffect = (ids?: ExperimentId[]) => {
    const field = textarea.current;
    if (!field) return;
    if (ids) {
      const current = enquiry().form;
      const next = applyLab(current, ids, locale, field.maxLength);
      if (!next) { setTooLong(true); return; }
      if (!ids.length && review?.edited && !review.parts.some(p => p.kind === "lab")) {
        setReviewHint("checkPreview");
      }
      commit({ form: next, ...(!ids.length && { selected: [] }) });
      setNotice(!ids.length ? "removed" : ids.length === 1 ? "single" : "added");
      showMessage(next, "lab");
    } else field.focus();
    setTooLong(false);
    setPending(undefined);
  };
  const resolveReview = (apply: boolean) => {
    const field = textarea.current;
    if (!field || !review || (apply && previewError)) return;
    if (apply) {
      const { result } = review;
      const next = reviewDraft(draft, review);
      if (!selection.manual) setSelection({ ...selection, value: result.serviceId });
      update({ ...next, serviceId: selection.manual ? serviceId : result.serviceId });
      showMessage(next, "brief");
    } else {
      update({ assistance: { ...assistance, review: undefined, kept: true } });
      field.focus();
    }
    setReviewHint(null);
  };
  const statusRef = useRef<HTMLDivElement>(null);
  const submissionState = useRef<"idle" | "pending" | "succeeded">("idle");
  const submissionIdentity = useRef<{ payload: string; id: string } | null>(null);
  const turnstileToken = useRef<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handleTurnstileToken = useCallback((token: string | null) => {
    turnstileToken.current = token;
    if (token) setStatus(current => current === "verification" ? "idle" : current);
  }, [setStatus]);

  useEffect(() => {
    if (!["success", "server", "network", "timeout", "verification", "rate-limit"].includes(status)) return;
    const confirmation = statusRef.current;
    if (!confirmation) return;
    if (status !== "success" || !window.matchMedia("(max-width: 760px)").matches) {
      confirmation.focus();
      return;
    }

    // Release the keyboard without letting focus choose the scroll position.
    confirmation.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    let timer = 0;
    let frame = 0;
    let expiry = 0;
    let stopped = false;

    const stop = () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(expiry);
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", schedule);
      window.removeEventListener("resize", schedule);
      for (const event of ["pointerdown", "touchstart", "wheel", "keydown"]) {
        window.removeEventListener(event, stop);
      }
    };

    const center = () => {
      if (stopped) return;
      if (!confirmation.isConnected || (viewport && Math.abs(viewport.scale - 1) > 0.01)
        || !window.matchMedia("(max-width: 760px)").matches) {
        stop();
        return;
      }
      const rect = confirmation.getBoundingClientRect();
      const viewportTop = viewport?.offsetTop ?? 0;
      const headerBottom = document.querySelector<HTMLElement>("[data-site-header]")?.getBoundingClientRect().bottom ?? 0;
      const top = Math.max(viewportTop, headerBottom) + 16;
      const bottom = viewportTop + (viewport?.height ?? window.innerHeight) - 16;
      const desiredTop = top + Math.max(0, (bottom - top - rect.height) / 2);
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const target = Math.max(0, Math.min(maxScroll, window.scrollY + rect.top - desiredTop));
      if (Math.abs(target - window.scrollY) > 2) window.scrollTo({ top: target, behavior: "instant" });
    };

    function schedule() {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      timer = window.setTimeout(() => { frame = window.requestAnimationFrame(center); }, 150);
    }

    // Recheck only while the mobile keyboard and browser bars are settling.
    viewport?.addEventListener("resize", schedule);
    window.addEventListener("resize", schedule);
    for (const event of ["pointerdown", "touchstart", "wheel", "keydown"]) {
      window.addEventListener(event, stop, { passive: true });
    }
    timer = window.setTimeout(() => { frame = window.requestAnimationFrame(center); }, 350);
    expiry = window.setTimeout(stop, 1200);
    return stop;
  }, [status]);

  const fieldError = (field: ContactField) => errors[field]
    ? (field === "email" ? t.emailError : t.fieldError)
    : undefined;

  const fieldProps = (field: ContactField) => ({
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `contact-${locale}-${field}-error` : undefined,
  });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submissionState.current !== "idle") return;
    if (review) {
      const panel = reviewPanel.current;
      if (panel) {
        panel.open = true;
        panel.querySelector("summary")?.focus({ preventScroll: true });
        panel.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }
      setReviewHint("resolve");
      return;
    }

    const form = event.currentTarget;
    const values = new FormData(form);
    const payload = {
      locale,
      name: String(values.get("name") ?? ""),
      email: String(values.get("email") ?? ""),
      company: String(values.get("company") ?? ""),
      serviceId,
      budgetId: String(values.get("budgetId") ?? ""),
      message: String(values.get("message") ?? ""),
      website: String(values.get("website") ?? ""),
    };
    const parsed = validateContactPayload(payload);

    if (!parsed.ok) {
      setErrors(parsed.fieldErrors);
      setStatus("validation");
      const first = Object.keys(parsed.fieldErrors)[0] as ContactField | undefined;
      const element = first ? form.elements.namedItem(first) : null;
      if (element instanceof HTMLElement) requestAnimationFrame(() => element.focus());
      return;
    }

    setErrors({});
    if (!turnstileConfigured) return;
    const token = turnstileToken.current;
    if (!token) {
      setStatus("verification");
      return;
    }
    submissionState.current = "pending";
    turnstileToken.current = null;
    setStatus("loading");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), CONTACT_REQUEST_TIMEOUT_MS);

    try {
      const canonicalPayload = JSON.stringify(parsed.data);
      if (submissionIdentity.current?.payload !== canonicalPayload) {
        submissionIdentity.current = { payload: canonicalPayload, id: crypto.randomUUID() };
      }
      const { status: responseStatus, result } = await submitContactRequest({
        ...parsed.data, website: payload.website, turnstileToken: token, submissionId: submissionIdentity.current.id,
      }, controller.signal);

      if (responseStatus === 422 && result?.code === "VALIDATION_ERROR") {
        const fieldErrors = result.fieldErrors ?? {};
        setErrors(fieldErrors);
        setStatus("validation");
        const first = Object.keys(fieldErrors)[0] as ContactField | undefined;
        const element = first ? form.elements.namedItem(first) : null;
        if (element instanceof HTMLElement) requestAnimationFrame(() => element.focus());
        return;
      }
      if (responseStatus === 403 && result?.code === "BOT_VERIFICATION_FAILED") {
        setStatus("verification");
        return;
      }
      if (responseStatus === 429) {
        setStatus("rate-limit");
        return;
      }
      if (responseStatus >= 200 && responseStatus < 300 && result?.ok === true) {
        submissionState.current = "succeeded";
        setStatus("success");
        resetBuilder();
        reportContactConversion();
        return;
      }
      setStatus(result?.code === "UPSTREAM_TIMEOUT" ? "timeout" : "server");
    } catch (error) {
      setStatus(error instanceof Error && error.name === "AbortError" ? "timeout" : "network");
    } finally {
      window.clearTimeout(timeout);
      turnstileToken.current = null;
      setTurnstileResetKey(value => value + 1);
      if (submissionState.current === "pending") submissionState.current = "idle";
    }
  };

  if (status === "success") {
    return (
      <div className="form-success" ref={statusRef} role="status" tabIndex={-1}>
        <span>01 / OK</span>
        <h3>{t.successThanks}{" "}<span className="form-success-confirmation">{t.successConfirmation}</span></h3>
        <p>{t.successBody}</p>
        <button type="button" onClick={() => {
          submissionState.current = "idle";
          submissionIdentity.current = null;
          turnstileToken.current = null;
          resetBuilder();
          setTurnstileResetKey(value => value + 1);
          setStatus("idle");
        }}>{t.reset}{" "}<UiArrow /></button>
      </div>
    );
  }

  const statusMessage = status === "loading" ? t.sending
    : status === "validation" ? t.validation
    : status === "server" ? t.server
    : status === "network" ? t.network
    : status === "timeout" ? t.timeout
    : status === "verification" ? t.verification
    : status === "rate-limit" ? t.rateLimit
    : "";

  return (
    <form ref={bindForm} className="contact-form" onSubmit={submit} noValidate>
      <label>
        <span>{t.fields.name} <i aria-hidden="true">*</i></span>
        <input name="name" onChange={event => update({ name: event.target.value, lostContacts: false })} autoComplete="name" maxLength={120} required {...fieldProps("name")} />
        {fieldError("name") && <small id={`contact-${locale}-name-error`}>{fieldError("name")}</small>}
      </label>
      <label>
        <span>{t.fields.email} <i aria-hidden="true">*</i></span>
        <input name="email" onChange={event => update({ email: event.target.value, lostContacts: false })} type="email" autoComplete="email" maxLength={254} required {...fieldProps("email")} />
        {fieldError("email") && <small id={`contact-${locale}-email-error`}>{fieldError("email")}</small>}
      </label>
      <label>
        <span>{t.fields.company}</span>
        <input name="company" onChange={event => update({ company: event.target.value, lostContacts: false })} autoComplete="organization" maxLength={160} {...fieldProps("company")} />
        {fieldError("company") && <small id={`contact-${locale}-company-error`}>{fieldError("company")}</small>}
      </label>
      <div className={styles.project}>
        <label>
          <span>{t.fields.serviceId} <i aria-hidden="true">*</i></span>
          <NativeSelect name="serviceId" required value={serviceId} onChange={event => selectService(event.target.value, true)} {...fieldProps("serviceId")}>
            <NativeSelectOption value="" disabled>{t.select}</NativeSelectOption>
            {services.map((service) => <NativeSelectOption value={service.id} key={service.id}>{service.formLabel}</NativeSelectOption>)}
            <NativeSelectOption value="not-sure">{t.notSureService}</NativeSelectOption>
          </NativeSelect>
          {fieldError("serviceId") && <small id={`contact-${locale}-serviceId-error`}>{fieldError("serviceId")}</small>}
        </label>
        {showBuilder && status !== "loading" && (
          <BuilderEntry locale={locale} source="form" className={styles.link} label={t.choose}>
            <span className={styles.long}>{t.choose}</span><span className={styles.short}>{t.compact}</span>
            <UiArrow />
          </BuilderEntry>
        )}
      </div>
      <label>
        <span>{t.fields.budgetId} <i aria-hidden="true">*</i></span>
        <NativeSelect name="budgetId" required defaultValue="" onChange={event => update({ budgetId: event.target.value })} {...fieldProps("budgetId")}>
          <NativeSelectOption value="" disabled>{t.select}</NativeSelectOption>
          {budgetIds.map((value, index) => <NativeSelectOption value={value} key={value}>{t.budgets[index]}</NativeSelectOption>)}
        </NativeSelect>
        {fieldError("budgetId") && <small id={`contact-${locale}-budgetId-error`}>{fieldError("budgetId")}</small>}
      </label>
      {review && (
        <div className={styles.options}>
          <details open className={styles.review} ref={reviewPanel}>
            <summary>{t.review}</summary>
            {reviewHint && <p role="alert">{t[reviewHint]}</p>}
            <p>{t.reviewIntro} {review.result.brief[locale].split("\n").at(-1)}</p>
            <span id="brief-preview-label">{t.preview}</span>
            <textarea aria-labelledby="brief-preview-label" rows={5} value={review.preview}
              aria-describedby={previewError ? "brief-preview-error" : undefined}
              onChange={event => {
                const { value, selectionStart } = event.currentTarget;
                update({ assistance: { ...assistance, review: editReview(draft, review, value, selectionStart) } });
              }} />
            {previewError && <p id="brief-preview-error" role="status">{previewError}</p>}
            <div className={styles.decisions}>
              <button type="button" disabled={!!previewError} onClick={() => resolveReview(true)}>
                {t.apply} <UiArrow />
              </button>
              <button type="button" onClick={() => resolveReview(false)}>{t.keep}</button>
            </div>
          </details>
        </div>
      )}
      {!review && result && (conflictingType || !brief || assistance.tooLong || result.redesign) && (
        <div className={styles.options}>
          {conflictingType && <button type="button" onClick={() => selectService(result.serviceId, false)}>
            {t.use} {locale === "ua" ? `«${suggestedLabel}»` : `“${suggestedLabel}”`} <UiArrow direction="up" />
          </button>}
          {!brief && <button type="button" onClick={insertAnswers}>
            {t.add} <UiArrow direction="down" />
          </button>}
          {result.redesign && <p>{t.linkHint}</p>}
          {assistance.tooLong && <p role="status">{t.tooLong}</p>}
          {assistance.tooLong && <details>
            <summary>{t.review}</summary>
            <p>{result.brief[locale]}</p>
          </details>}
        </div>
      )}
      {!review && pending && <LabProposal locale={locale} state={state} ids={pending} choose={chooseEffect} tooLong={tooLong} />}
      <label className="full">
        <span><span id={`contact-${locale}-message-label`}>{t.fields.message} <i aria-hidden="true">*</i></span>
          {brief && assistance && !assistance.review && !assistance.kept && !assistance.tooLong && (
            <span className={styles.added} role="status">{t.added}</span>
          )}
        </span>
        <textarea ref={textarea} className={draft.parts.length ? styles.generated : undefined} aria-labelledby={`contact-${locale}-message-label`} name="message" rows={3} maxLength={4000}
          onChange={event => {
            const field = event.currentTarget;
            const next = editMessage(enquiry().form, field.value, field.selectionStart);
            setTooLong(false);
            setNotice(undefined);
            if (review?.edited) setReviewHint("checkPreview");
            if (review && !review.edited) next.assistance = { ...assistance, review: buildReview(next, review.result, locale) };
            else if (next.assistance?.tooLong) next.assistance = { ...next.assistance, tooLong: false };
            update(next);
          }}
          required {...fieldProps("message")} />
        {fieldError("message") && <small id={`contact-${locale}-message-error`}>{fieldError("message")}</small>}
      </label>
      {status !== "loading" && <DraftActions locale={locale} state={state} choose={chooseEffect} notice={notice} reset={() => {
        const form = textarea.current?.form;
        form?.reset();
        resetBuilder();
        setErrors({});
        setStatus("idle");
        turnstileToken.current = null;
        submissionIdentity.current = null;
        setTurnstileResetKey(key => key + 1);
        form?.querySelector<HTMLInputElement>('[name="name"]')?.focus();
      }} />}
      <label className="contact-honeypot" aria-hidden="true">
        <span>Website</span><input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <ContactTurnstile locale={locale} onToken={handleTurnstileToken} resetKey={turnstileResetKey} />
      <div className="form-status" aria-live="assertive" aria-atomic="true" ref={statusRef} role="status" tabIndex={-1}>
        {statusMessage}
      </div>
      <button type="submit" className="send-button" disabled={status === "loading" || !turnstileConfigured} aria-disabled={status === "loading" || !turnstileConfigured}>
        <span>{status === "loading" ? t.sending : t.send}</span><ActionButtonArrow />
      </button>
      <div className="form-data-notice">
        <p>{contactIntegrationStatus === "pending" ? t.pendingNotice : t.privacyNotice}</p>
        {privacyPublicationStatus !== "hidden" ? <Link href={`/${locale}/privacy`}>{t.privacyLink}{" "}<UiArrow /></Link> : null}
      </div>
    </form>
  );
}
