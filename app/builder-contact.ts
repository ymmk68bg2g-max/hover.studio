import type { ContactPayload, ContactServiceId } from "./contact-schema";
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
  review?: boolean;
  tooLong?: boolean;
};

type Fields = Omit<ContactPayload, "locale" | "budgetId" | "serviceId"> & {
  budgetId: string;
  serviceId: string;
};
type Draft = Fields & { manual: boolean; assistance?: Assistance };
const blank: Draft = {
  name: "", email: "", company: "", message: "", budgetId: "", serviceId: "", manual: false,
};

// One handoff between client routes. Read only visible fields, never the
// honeypot, Turnstile token, request identity or validation state.
let mounted: { engaged: boolean; read: () => Draft } | undefined;
let draft: Draft | undefined;
let incoming: Result | undefined;

export function bindBuilderForm(form: HTMLFormElement, manual: boolean, assistance?: Assistance) {
  const field = (name: keyof Fields) => (form.elements.namedItem(name) as HTMLInputElement).value;
  const binding = {
    engaged: !!assistance,
    read: () => ({
      name: field("name"), email: field("email"), company: field("company"),
      budgetId: field("budgetId"), serviceId: field("serviceId"), message: field("message"),
      manual, assistance,
    }),
  };
  mounted = binding;
  // Forward after Back can reopen the Builder without clicking its link.
  // Next may detach the form before popstate, so capture on ref cleanup.
  const view = form.ownerDocument.defaultView;
  const current = view?.location.pathname;
  return () => {
    if (mounted !== binding) return;
    const target = view?.location.pathname;
    const languageSwitch = binding.engaged && current !== target && current?.slice(3) === target?.slice(3);
    if (target && (languageSwitch || /^\/(?:ua|en)\/project-builder\/?$/.test(target))) saveBuilderDraft();
    mounted = undefined;
  };
}

export function hasBuilderDraft() {
  return !!mounted?.engaged;
}

export function saveBuilderDraft() {
  draft = mounted?.read();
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
  if (!draft?.assistance?.result) return;
  draft.message = withoutBrief(draft.message, draft.assistance.inserted);
  if (!draft.manual) draft.serviceId = "";
  draft.assistance = undefined;
}

export function discardBuilderDraft() {
  draft = undefined;
  incoming = undefined;
}

export function addBrief(message: string, brief: string, limit: number) {
  const next = !message || message.includes(brief)
    ? message || brief
    : message + "\n\n" + brief;
  return next.length <= limit ? next : null;
}

// Consume once on mount. Only an explicitly requested result may populate
// empty fields. A language change can replace only a known, intact brief.
export function takeBuilderDraft(locale: ServiceLocale, limit: number): Draft | undefined {
  if (!draft && !incoming) return;
  const saved = draft ?? blank;
  const result = incoming ?? saved.assistance?.result;
  const apply = !!incoming;
  discardBuilderDraft();
  if (!result) return { ...saved, assistance: {} };

  const brief = result.brief[locale];
  const previous = saved.assistance?.inserted;
  const assistance: Assistance = { result, inserted: previous };
  let { message } = saved;
  const intact = previous && message.includes(previous);
  if (intact || (apply && !message)) {
    const next = previous && intact ? message.replace(previous, () => brief) : brief;
    if (next.length <= limit) {
      message = next;
      assistance.inserted = brief;
    } else {
      assistance.tooLong = true;
    }
  } else if (previous) {
    // Once the visitor edits an inserted brief, never append a second copy.
    assistance.review = brief !== previous;
  }
  const serviceId = apply && !saved.manual ? result.serviceId : saved.serviceId;
  return { ...saved, message, serviceId, assistance };
}
