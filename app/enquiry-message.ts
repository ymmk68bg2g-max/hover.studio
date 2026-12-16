import type { CompleteAnswers, Locale } from "./builder/model";
import type { ContactPayload, ContactServiceId } from "./contact-schema";
import { names, type ExperimentId } from "./lab/experiments";

export type Result = {
  answers: CompleteAnswers;
  serviceId: ContactServiceId;
  brief: Record<Locale, string>;
  redesign: boolean;
};

// Keep the preview's own offsets in memory. Its text can be edited independently
// of the message, so a range in one cannot be used to delete text in the other.
export type Review = { result: Result; preview: string; parts: Part[]; edited?: boolean };

export type Assistance = {
  result?: Result;
  review?: Review;
  kept?: boolean;
  tooLong?: boolean;
};

// Only these ranges belong to HOVER. A range ends before any visitor suffix.
// "gap" counts just the line breaks supplied by the app, never user whitespace.
type Kind = "brief" | "lab";
export type Part = { kind: Kind; locale: Locale; start: number; end: number; gap: number };
export type Draft = Omit<ContactPayload, "locale" | "budgetId" | "serviceId"> & {
  budgetId: string;
  serviceId: string;
  manual: boolean;
  assistance?: Assistance;
  parts: Part[];
  applied: ExperimentId[];
  editedBrief?: boolean;
  lostText?: boolean;
  lostContacts?: boolean;
};
export const blank: Draft = {
  name: "", email: "", company: "", message: "", budgetId: "", serviceId: "", manual: false,
  parts: [], applied: [],
};

export function labPhrase(locale: Locale, ids: readonly ExperimentId[]) {
  if (!ids.length) return "";
  const ua = locale === "ua";
  if (ids.length === 1) return ua
    ? `Хочу обговорити взаємодію на зразок ${names[ids[0]]} з HOVER LAB⁺. Як її можна адаптувати для мого сайту?`
    : `I’d like to discuss an interaction inspired by ${names[ids[0]]} from HOVER LAB⁺. How could we adapt it for my website?`;
  return [
    ua ? "Ефекти з HOVER LAB⁺" : "Effects from HOVER LAB⁺",
    ...ids.map(id => "— " + names[id]),
    "",
    ua ? "Як можна адаптувати ці ефекти для мого сайту?" : "How could we adapt these effects for my website?",
  ].join("\n");
}

export const part = (draft: Draft, kind: Kind) => draft.parts.find(p => p.kind === kind);
export const original = (draft: Draft, kind: Kind, locale: Locale) => kind === "lab"
  ? labPhrase(locale, draft.applied) : draft.assistance?.result?.brief[locale] ?? "";

export function automatic(draft: Draft) {
  return draft.parts.reduce((text, p) => text + (text ? "\n\n" : "") + original(draft, p.kind, p.locale), "");
}

// Rebase only unaffected spans. Interior edits retire ownership, even when a
// second, identical paragraph happens to occur elsewhere in the same message.
export function editMessage(draft: Draft, message: string, caret?: number): Draft {
  const prev = draft.message;
  if (prev === message) return draft;
  let left = 0, end = prev.length;
  const delta = message.length - prev.length;
  const bound = caret === undefined ? prev.length : Math.max(0, caret - Math.max(0, delta));
  while (left < bound && left < prev.length && prev[left] === message[left]) left++;
  while (end > left && end + delta > left && prev[end - 1] === message[end + delta - 1]) end--;
  const parts: Part[] = [];
  let editedBrief = draft.editedBrief;
  for (const p of draft.parts) {
    if (p.end <= left) parts.push(p);
    else if (p.start >= end) {
      parts.push({ ...p, start: p.start + delta, end: p.end + delta, gap: p.start - p.gap >= end ? p.gap : 0 });
    } else if (p.kind === "brief") editedBrief = true;
  }
  return { ...draft, message, parts, editedBrief, lostText: false };
}

export function reviewDraft(form: Draft, review: Review): Draft {
  return {
    ...form, message: review.preview, parts: review.parts, assistance: { result: review.result },
    editedBrief: !review.parts.some(p => p.kind === "brief"),
  };
}

export function editReview(form: Draft, review: Review, value: string, caret?: number): Review {
  const edited = editMessage(reviewDraft(form, review), value, caret);
  return { ...review, preview: edited.message, parts: edited.parts, edited: true };
}

// Replace one owned span in situ. Never search the user's text for a label.
export function writePart(draft: Draft, kind: Kind, locale: Locale, text: string, limit: number): Draft | null {
  const p = part(draft, kind);
  const value = draft.message;
  if (!p && !text) return draft;
  const gap = p ? p.gap : !value || value.endsWith("\n\n") ? 0 : value.endsWith("\n") ? 1 : 2;
  const start = p ? p.start - gap : value.length;
  let end = p ? p.end : start;
  let parts = draft.parts.filter(item => item !== p);
  if (!text && start === 0) {
    const adjacent = parts.find(item => item.start - item.gap === end);
    if (adjacent) {
      end = adjacent.start;
      parts = parts.map(item => item === adjacent ? { ...item, gap: 0 } : item);
    }
  }
  const insert = text ? "\n".repeat(gap) + text : "";
  const message = value.slice(0, start) + insert + value.slice(end);
  if (message.length > limit) return null;
  const shift = message.length - value.length;
  parts = parts.map(item => item.start < end ? item : { ...item, start: item.start + shift, end: item.end + shift });
  if (text) parts.push({ kind, locale, gap, start: start + gap, end: start + insert.length });
  return { ...draft, message, parts: parts.sort((a,b) => a.start - b.start) };
}

export function translate(draft: Draft, locale: Locale, limit: number) {
  let next = draft;
  for (const p of draft.parts) {
    if (p.locale === locale) continue;
    const value = original(draft, p.kind, locale);
    if (value) next = writePart(next, p.kind, locale, value, Infinity)!;
  }
  return next.message.length <= limit ? next : draft;
}

export function applyLab(draft: Draft, ids: ExperimentId[], locale: Locale, limit: number) {
  if (draft.applied.length && !part(draft, "lab") && ids.length) return null;
  const next = writePart(draft, "lab", locale, labPhrase(locale, ids), limit);
  if (!next) return null;
  const review = draft.assistance?.review;
  if (review && !ids.length) {
    // Removal is available during review, even when the proposal exceeds the form limit.
    const cleared = writePart(reviewDraft(draft, review), "lab", locale, "", Infinity)!;
    const updated = { ...review, preview: cleared.message, parts: cleared.parts };
    return { ...next, applied: ids, assistance: { ...next.assistance, review: updated } };
  }
  return { ...next, applied: ids };
}

export function offerLab(draft: Draft, ids: ExperimentId[] | undefined, locale: Locale, limit: number) {
  if (!ids?.length || (draft.applied.length === ids.length && ids.every((id, i) => draft.applied[i] === id))) return { draft };
  if (!draft.message && !draft.applied.length && !draft.editedBrief && !draft.lostText) {
    const next = applyLab(draft, ids, locale, limit);
    if (next) return { draft: next, added: true };
  }
  return { draft, pending: ids };
}
