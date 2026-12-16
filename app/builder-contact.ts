import { commit, enquiry, hasContacts, resultFor } from "./enquiry";
import { editMessage, part, translate, writePart, type Draft, type Result, type Review } from "./enquiry-message";
import type { CompleteAnswers, Locale } from "./builder/model";

let mounted: { form: HTMLFormElement; onLanguage?: () => void } | undefined;

// Native autofill can change fields without firing an input event. Capture
// only visible controls, never the verification token or request identity.
export function bindBuilderForm(form: HTMLFormElement, onLanguage?: () => void) {
  const current = { form, onLanguage };
  mounted = current;
  return () => {
    if (mounted === current) mounted = undefined;
  };
}

export function hasBuilderDraft() {
  const { form, selected, until } = enquiry();
  return !!(until || selected.length || form.message || hasContacts(form) || form.assistance || form.manual || form.budgetId);
}

export function saveBuilderDraft(destination?: "lab" | "builder") {
  if (!mounted) return;
  if (!destination) mounted.onLanguage?.();
  const { form } = enquiry();
  const field = (name: string) => (mounted!.form.elements.namedItem(name) as HTMLInputElement).value;
  const updated = editMessage(form, field("message"));
  const values = { name: field("name"), email: field("email"), company: field("company"), budgetId: field("budgetId"), serviceId: field("serviceId") };
  if (updated !== form || (Object.keys(values) as (keyof typeof values)[]).some(k => values[k] !== form[k])) {
    commit({ form: { ...updated, ...values } }, !!destination || updated !== form);
  }
}

export function clearBrief(form: Draft): Draft {
  const stripped = writePart(form, "brief", "ua", "", Infinity)!;
  return {
    ...stripped, assistance: undefined,
    serviceId: form.manual || form.editedBrief ? form.serviceId : "",
  };
}

export function clearBuilderResult() {
  const { form } = enquiry();
  if (form.assistance) commit({ form: clearBrief(form) });
}

export function insertBrief(form: Draft, result: Result, locale: Locale, limit: number) {
  const next = writePart(form, "brief", locale, result.brief[locale], limit);
  if (!next) return null;
  return { ...next, editedBrief: false, assistance: { result } };
}

// A review is a preview, never the submitted message. Preserve every byte of
// a retired span rather than guessing which lines in it the user authored.
export function propose(form: Draft, result: Result, locale: Locale) {
  return insertBrief(form, result, locale, Infinity)!;
}

export function buildReview(form: Draft, result: Result, locale: Locale): Review {
  const previous = form.assistance?.review;
  if (previous?.edited) {
    // A later Builder run cannot claim the visitor's previous wording as its new brief.
    const parts = previous.parts.filter(p => p.kind !== "brief"
      || previous.result.brief[p.locale] === result.brief[p.locale]);
    return { ...previous, result, parts };
  }
  const { message, parts } = propose(form, result, locale);
  return { result, preview: message, parts };
}

export function mergeBuilder(saved: Draft, result: Result, locale: Locale, limit: number): Draft {
  const form = translate(saved, locale, limit);
  const prior = form.assistance;
  const updated = { ...form, serviceId: form.manual ? form.serviceId : result.serviceId, assistance: { result } };
  if (!part(form, "brief") && !form.editedBrief && (form.message || form.lostText)) return updated;
  if (!form.editedBrief) {
    const next = insertBrief(updated, result, locale, limit);
    if (next) return next;
  }
  return { ...form, assistance: { ...prior, review: buildReview(form, result, locale) } };
}

export function stageBuilderResult(answers: CompleteAnswers, locale: Locale) {
  commit({ form: mergeBuilder(enquiry().form, resultFor(answers), locale, 4000), journey: undefined });
}

export function localizeDraft(form: Draft, locale: Locale, limit: number) {
  const next = translate(form, locale, limit);
  const review = next.assistance?.review;
  if (!review || review.edited) return next;
  return { ...next, assistance: { ...next.assistance, review: buildReview(next, review.result, locale) } };
}
