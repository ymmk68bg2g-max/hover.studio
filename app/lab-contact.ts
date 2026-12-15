import { addBrief } from "./builder-contact";
import { isExperiment, names, type ExperimentId } from "./lab/experiments";
import type { ServiceLocale } from "./services";

// Only an explicit demo CTA stages an ID. Nothing goes into the URL, browser
// storage, Builder answers or the contact payload beyond the editable message.
let incoming: { id: ExperimentId; until: number } | undefined;

export function stageLabEffect(id: ExperimentId) {
  incoming = isExperiment(id) ? { id, until: Date.now() + 60_000 } : undefined;
}

export function takeLabEffect(locale: ServiceLocale, location: Pick<Location, "pathname" | "hash">) {
  const request = incoming;
  incoming = undefined;
  if (request && request.until >= Date.now() && location.hash === "#contact"
    && location.pathname.replace(/\/$/, "") === `/${locale}`) return request.id;
}

export function labPhrase(locale: ServiceLocale, id: ExperimentId) {
  return locale === "ua"
    ? `Хочу обговорити взаємодію на зразок ${names[id]} з HOVER LAB⁺. Як її можна адаптувати для мого сайту?`
    : `I’d like to discuss an interaction inspired by ${names[id]} from HOVER LAB⁺. How could we adapt it for my website?`;
}

// Provenance of paragraphs in the open form, never a new navigation request.
export type LabDraft = {
  added: ExperimentId[];
  pending?: ExperimentId;
  tooLong?: boolean;
};

function hasEffect(message: string, id: ExperimentId, added: ExperimentId[]) {
  return (added.includes(id) && message.includes(names[id]))
    || message.includes(labPhrase("ua", id)) || message.includes(labPhrase("en", id));
}

export function appendLabEffect(
  locale: ServiceLocale, message: string, limit: number, lab: LabDraft,
): { message: string; lab: LabDraft } {
  const { pending, added } = lab;
  if (!pending || hasEffect(message, pending, added)) return { message, lab: { added } };
  const next = addBrief(message, labPhrase(locale, pending), limit);
  if (next === null) return { message, lab: { ...lab, tooLong: true } };
  return { message: next, lab: { added: [...added.filter(id => id !== pending), pending] } };
}

export function prepareLabMessage(
  locale: ServiceLocale, message: string, limit: number, selected?: ExperimentId,
  saved?: LabDraft, fromLab = false,
): { message: string; lab?: LabDraft } {
  if (!selected && !saved) return { message };
  const added = saved?.added.filter(id => message.includes(names[id])) ?? [];
  const pending = selected ?? (fromLab ? undefined : saved?.pending);
  const other = locale === "ua" ? "en" : "ua";

  // A normal contact link must not carry over a previous untouched suggestion.
  // Never erase a custom message, an edited paragraph or a Builder brief.
  if (fromLab && !selected && added.some(id => message === labPhrase(locale, id) || message === labPhrase(other, id))) {
    return { message: "" };
  }
  // Only translate whole, unchanged paragraphs that this form generated.
  const translated = message.split("\n\n").map(paragraph => {
    const id = added.find(id => paragraph === labPhrase(other, id));
    return id ? labPhrase(locale, id) : paragraph;
  }).join("\n\n");
  if (translated.length <= limit) message = translated;

  if (!pending || hasEffect(message, pending, added)) return { message, lab: { added } };
  const lab = { added, pending };
  if (selected && !message.trim()) return appendLabEffect(locale, message, limit, lab);
  return { message, lab };
}
