import type { ContactPayload, ContactServiceId } from "./contact-schema";
import type { LabDraft } from "./lab-contact";
import type { ServiceLocale } from "./services";

// The Builder prepares both translations. The shared form never imports the
// questionnaire, recommendations or diagram, and never serialises this draft.
type Result = {
  serviceId: ContactServiceId;
  brief: Record<ServiceLocale, string>;
  redesign: boolean;
};

export type Assistance = {
  result?: Result;
  inserted?: string;
  // The form still owns the applied result and service until the visitor chooses.
  review?: { result: Result; preview: string; edited?: boolean };
  kept?: boolean;
  tooLong?: boolean;
};

type Fields = Omit<ContactPayload, "locale" | "budgetId" | "serviceId"> & {
  budgetId: string;
  serviceId: string;
};
type Draft = Fields & { manual: boolean; assistance?: Assistance; lab?: LabDraft; fromLab?: boolean };
const blank: Draft = {
  name: "", email: "", company: "", message: "", budgetId: "", serviceId: "", manual: false,
};

// One handoff between client routes. Read only visible fields, never the
// honeypot, Turnstile token, request identity or validation state.
let mounted: { engaged: boolean; read: () => Draft } | undefined;
let draft: Draft | undefined;
let incoming: Result | undefined;

export function bindBuilderForm(form: HTMLFormElement, manual: boolean, assistance?: Assistance, lab?: LabDraft) {
  const field = (name: keyof Fields) => (form.elements.namedItem(name) as HTMLInputElement).value;
  const binding = {
    engaged: !!assistance || !!lab,
    read: () => ({
      name: field("name"), email: field("email"), company: field("company"),
      budgetId: field("budgetId"), serviceId: field("serviceId"), message: field("message"),
      manual, assistance, ...(lab && { lab }),
    }),
  };
  mounted = binding;
  // Forward after Back can reopen the Builder or LAB without clicking its link.
  // Next may detach the form before popstate, so capture on ref cleanup.
  const view = form.ownerDocument.defaultView;
  const current = view?.location.pathname;
  return () => {
    if (mounted !== binding) return;
    const target = view?.location.pathname;
    const languageSwitch = binding.engaged && current !== target && current?.slice(3) === target?.slice(3);
    if (target && /^\/(?:ua|en)\/lab\/?$/.test(target)) saveBuilderDraft("lab");
    else if (target && (languageSwitch || /^\/(?:ua|en)\/project-builder\/?$/.test(target))) saveBuilderDraft();
    mounted = undefined;
  };
}

export function hasBuilderDraft() {
  return !!mounted?.engaged;
}

export function saveBuilderDraft(destination?: "lab") {
  // Opening Builder from the LAB menu has no mounted form. Keep the draft
  // captured on entry to LAB, entirely separate from the questionnaire.
  if (mounted) draft = mounted.read();
  if (draft && destination === "lab") draft.fromLab = true;
  else if (draft) delete draft.fromLab;
  incoming = undefined;
}

export function stageBuilderResult(result: Result) {
  incoming = result;
}

export function withoutBrief(message: string, inserted?: string) {
  if (!inserted) return message;
  return message.replace(message.includes("\n\n" + inserted) ? "\n\n" + inserted : inserted, "");
}

// A restart only clears the machine-generated portion of an existing draft.
export function clearBuilderResult() {
  incoming = undefined;
  if (!draft?.assistance) return;
  const { inserted } = draft.assistance;
  if (inserted && draft.message && !draft.message.includes(inserted)) {
    // Restart the questionnaire, but retain the provenance of an edited draft.
    draft.assistance = { inserted, kept: true };
    return;
  }
  draft.message = withoutBrief(draft.message, draft.assistance.inserted);
  if (!draft.manual) draft.serviceId = "";
  draft.assistance = undefined;
}

export function discardBuilderDraft() {
  draft = undefined;
  incoming = undefined;
}

function appendBrief(message: string, brief: string) {
  if (!message.trim()) return brief;
  if (message.includes(brief)) return message;
  const gap = message.endsWith("\n\n") ? "" : message.endsWith("\n") ? "\n" : "\n\n";
  return message + gap + brief;
}

export function addBrief(message: string, brief: string, limit: number) {
  const next = appendBrief(message, brief);
  return next.length <= limit ? next : null;
}

// Always show this proposal in an editable field before changing either
// submitted value. Keep ambiguous edits verbatim, never infer their meaning.
export function proposeBrief(message: string, previous: string, brief: string) {
  if (!message.trim()) return brief;
  if (message.includes(previous)) return message.replace(previous, () => brief);
  const lines = previous.split("\n");
  const retained = message.split("\n").map(line => {
    const match = lines.findIndex(original => line.includes(original));
    if (match !== -1) return line.replace(lines.splice(match, 1)[0], "").trim() || null;
    // A comment inserted inside a generated line may split it in two.
    for (const [i, original] of lines.entries()) {
      const extra = line.length - original.length;
      if (extra <= 0) continue;
      let start = 0;
      while (start < original.length && line[start] === original[start]) start++;
      if (line.slice(start + extra) === original.slice(start)) {
        lines.splice(i, 1);
        return line.slice(start, start + extra).trim() || null;
      }
    }
    return line;
  }).filter(line => line !== null).join("\n").trim();
  return appendBrief(retained, brief);
}

// Consume once on mount. Only an explicitly requested result may populate
// empty fields. A language change can replace only a known, intact brief.
export function takeBuilderDraft(locale: ServiceLocale, limit: number): Draft | undefined {
  if (!draft && !incoming) return;
  const saved = draft ?? blank;
  const update = incoming;
  const prior = saved.assistance;
  const result = update ?? prior?.result;
  discardBuilderDraft();
  const previous = prior?.inserted;
  const pending = prior?.review;
  if (pending && previous && (!update || saved.message.trim() || pending.edited)) {
    const result = update ?? pending.result;
    const next = result.brief[locale];
    const old = pending.result.brief;
    const from = pending.preview.includes(old[locale]) ? old[locale] : old[locale === "ua" ? "en" : "ua"];
    // A manually revised proposal is itself a draft. Never regenerate it on Back.
    const preview = !pending.edited ? proposeBrief(saved.message, previous, next)
      : update && old.ua !== update.brief.ua ? proposeBrief(pending.preview, from, next)
      : pending.preview.replace(from, () => next);
    return { ...saved, assistance: { ...prior, review: { ...pending, result, preview } } };
  }
  if (!result || (!update && prior?.kept)) return { ...saved, assistance: prior ?? {} };

  const brief = result.brief[locale];
  const assistance: Assistance = { result, inserted: previous };
  let { message } = saved;
  const intact = previous && message.includes(previous);
  if (previous && !intact && message.trim()) {
    if (!update || previous === brief) return saved;
    const review = { result, preview: proposeBrief(message, previous, brief) };
    return { ...saved, assistance: { ...prior, review } };
  }
  if (intact || (update && !message.trim())) {
    const next = previous && intact ? message.replace(previous, () => brief) : brief;
    if (previous && next.length > limit) {
      return { ...saved, assistance: { ...prior, review: { result, preview: next } } };
    }
    message = next;
    assistance.inserted = brief;
  }
  const serviceId = update && !saved.manual ? result.serviceId : saved.serviceId;
  return { ...saved, message, serviceId, assistance };
}
