import { getBrief } from "./builder/copy";
import { isAnswers, isComplete, recommend, type CompleteAnswers } from "./builder/model";
import type { Journey } from "./builder/session";
import { isBudgetId, isContactServiceId } from "./contact-schema";
import { automatic, blank, original, writePart, type Draft, type Part, type Result } from "./enquiry-message";
import { isExperiment, type ExperimentId } from "./lab/experiments";
import { isServiceSlug } from "./services";

export const lifetime = 30 * 60 * 1000;
export const draftKey = "hover:enquiry:v2";
type Enquiry = {
  form: Draft;
  selected: ExperimentId[];
  journey?: Journey;
  until: number;
  consent: number;
  unavailable?: boolean;
  expired?: boolean;
};
export const empty: Enquiry = { form: blank, selected: [], until: 0, consent: 0 };
let memory: Enquiry | undefined;
const listeners = new Set<() => void>();
let timer: number | undefined;

export function resultFor(answers: CompleteAnswers): Result {
  const recommendation = recommend(answers);
  return {
    answers, serviceId: recommendation.serviceId, redesign: recommendation.kind === "redesign",
    brief: { ua: getBrief("ua", answers), en: getBrief("en", answers) },
  };
}

function validKeys(value: object, keys: string[]) {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).every(k => keys.includes(k));
}
function validEffects(ids: ExperimentId[]) {
  return Array.isArray(ids) && ids.every(id => typeof id === "string" && isExperiment(id)) && new Set(ids).size === ids.length;
}
function validJourney(j: Journey) {
  if (!validKeys(j, ["step", "answers", "origin"]) || !isAnswers(j.answers)) return false;
  const { step, answers, origin } = j;
  if (!Number.isInteger(step) || step < 1 || step > 5 || (step > 1 && !answers.task)
    || (step > 2 && !answers.industry) || (step > 3 && !answers.goal) || (step === 5 && !isComplete(answers))) return false;
  if (origin === undefined) return true;
  // The Builder also checks the route against its own list before navigating.
  return validKeys(origin, ["source","suffix","service"]) && ["menu","form","services"].includes(origin.source)
    && (origin.service === undefined || isServiceSlug(origin.service))
    && typeof origin.suffix === "string" && /^(?:\/(?:lab|privacy|(?:work|services)\/[a-z0-9-]+))?$/.test(origin.suffix);
}

export function hasContacts(form: Draft) {
  return Boolean(form.name || form.email || form.company);
}
export function hasEdits(form: Draft) {
  return form.message !== automatic(form);
}

type RecordV2 = {
  v: 2; until: number; selected: ExperimentId[]; applied: ExperimentId[];
  service: string; manual: boolean; budget: string; journey?: Journey;
  answers?: CompleteAnswers; editedBrief?: boolean; missing: boolean; contacts: boolean;
  order: Pick<Part, "kind" | "locale">[];
  privateText?: { until: number; value: string; parts: Part[] };
};

// A whitelist, not a serialisation of the application state. Even when the
// visitor opts in, the only free text allowed is the editable message itself.
export function encode(state: Enquiry): RecordV2 {
  const { form, until, selected, journey, consent } = state;
  return {
    v: 2, until, selected, journey, applied: form.applied, service: form.serviceId, manual: form.manual,
    budget: form.budgetId, answers: form.assistance?.result?.answers, editedBrief: form.editedBrief,
    missing: !!form.lostText || hasEdits(form) || !!form.assistance?.review?.edited,
    contacts: hasContacts(form) || !!form.lostContacts,
    order: form.parts.map(({ kind, locale }) => ({ kind, locale })),
    privateText: consent ? { until: consent, value: form.message, parts: form.parts } : undefined,
  };
}

export function restore(record: RecordV2, now: number): Enquiry | undefined {
  if (!validKeys(record, ["v","until","selected","applied","service","manual","budget","journey","answers","editedBrief","missing","contacts","order","privateText"])
    || record.v !== 2 || !Number.isSafeInteger(record.until) || record.until <= now || record.until > now + lifetime
    || !validEffects(record.selected) || !validEffects(record.applied)
    || (record.service !== "" && !isContactServiceId(record.service)) || (record.budget !== "" && !isBudgetId(record.budget))
    || typeof record.manual !== "boolean" || typeof record.missing !== "boolean" || typeof record.contacts !== "boolean"
    || (record.editedBrief !== undefined && typeof record.editedBrief !== "boolean")
    || (record.answers !== undefined && !isComplete(record.answers)) || (record.journey !== undefined && !validJourney(record.journey))
    || !Array.isArray(record.order) || record.order.length > 2) return;
  let form: Draft = {
    ...blank, serviceId: record.service, manual: record.manual, budgetId: record.budget,
    assistance: record.answers ? { result: resultFor(record.answers) } : undefined,
    applied: record.applied, editedBrief: record.editedBrief, lostContacts: record.contacts, lostText: record.missing,
  };
  for (const p of record.order) {
    if (!validKeys(p, ["kind","locale"]) || !["lab","brief"].includes(p.kind) || !["ua","en"].includes(p.locale)
      || form.parts.some(item => item.kind === p.kind) || (p.kind === "brief" && record.editedBrief)) return;
    const text = original(form, p.kind, p.locale);
    if (!text) return;
    const next = writePart(form, p.kind, p.locale, text, 4000);
    if (!next) return;
    form = next;
  }
  let consent = 0;
  const saved = record.privateText;
  if (saved !== undefined) {
    if (!validKeys(saved, ["until","value","parts"]) || !Number.isSafeInteger(saved.until) || saved.until > record.until) return;
    if (saved.until > now) {
      if (typeof saved.value !== "string" || saved.value.length > 4000 || saved.value.includes("\r")
        || !Array.isArray(saved.parts) || saved.parts.length !== form.parts.length) return;
      let last = 0;
      for (const [i, p] of saved.parts.entries()) {
        if (!validKeys(p, ["kind","locale","start","end","gap"]) || p.kind !== form.parts[i].kind || p.locale !== form.parts[i].locale
          || ![p.start,p.end,p.gap].every(Number.isInteger) || p.gap < 0 || p.gap > 2 || p.start - p.gap < last
          || p.end <= p.start || p.end > saved.value.length || saved.value.slice(p.start - p.gap,p.start) !== "\n".repeat(p.gap)
          || saved.value.slice(p.start,p.end) !== original(form,p.kind,p.locale)) return;
        last = p.end;
      }
      consent = saved.until;
      form = { ...form, message: saved.value, parts: saved.parts, lostText: false };
    }
  }
  return { form, selected: record.selected, until: record.until, journey: record.journey, consent };
}

function erase() {
  try { window.sessionStorage.removeItem(draftKey); } catch { /* Optional tab storage. */ }
}
function read() {
  try {
    const raw = window.sessionStorage.getItem(draftKey);
    if (!raw) return empty;
    // A newly opened tab can inherit its opener's sessionStorage. Only reload
    // and history traversal are eligible to rehydrate this document.
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (navigation && !["reload","back_forward"].includes(navigation.type)) {
      erase();
      return empty;
    }
    const record = JSON.parse(raw);
    const state = restore(record, Date.now());
    if (!state) erase();
    else if (record.privateText && !state.consent) window.sessionStorage.setItem(draftKey, JSON.stringify(encode(state)));
    return state ?? empty;
  } catch {
    erase();
    return empty;
  }
}

function warn(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = true;
}
function observe(state: Enquiry) {
  if (typeof window === "undefined") return;
  window.clearTimeout(timer);
  window.removeEventListener("beforeunload", warn);
  if ((hasEdits(state.form) && !state.consent) || state.form.assistance?.review?.edited || hasContacts(state.form))
    window.addEventListener("beforeunload", warn);
  if (state.until) {
    const until = state.consent || state.until;
    timer = window.setTimeout(expire, Math.max(0, until - Date.now()));
  }
}

function expire() {
  if (!memory?.until) return;
  const now = Date.now();
  if (now >= memory.until) {
    erase();
    // The visible form remains editable. No subsequent read can refresh it.
    memory = { ...memory, consent: 0, until: 0, expired: true };
    observe(memory);
    listeners.forEach(fn => fn());
  } else if (memory.consent && now >= memory.consent) {
    commit({ consent: 0 }, false);
  } else observe(memory);
}

export function enquiry(): Enquiry {
  if (typeof window === "undefined") return memory ?? empty;
  if (!memory) {
    memory = read();
    observe(memory);
    window.addEventListener("pageshow", expire);
    document.addEventListener("visibilitychange", expire);
  }
  return memory;
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

// The second argument is false for hydration, locale changes and expiry.
// The permission deadline is absolute, independent of the inactivity timer.
export function commit(patch: Partial<Enquiry>, changed = true) {
  const current = enquiry();
  const now = Date.now();
  const next = { ...current, ...patch };
  if (next.consent <= now) next.consent = 0;
  if (changed) {
    next.until = now + lifetime;
    next.expired = false;
  } else if (next.until <= now) next.until = 0;
  if (typeof window !== "undefined" && next.until) {
    try {
      window.sessionStorage.setItem(draftKey, JSON.stringify(encode(next)));
      next.unavailable = false;
    } catch {
      erase();
      next.consent = 0;
      next.unavailable = true;
    }
  } else if (current.until && !next.until) erase();
  memory = next;
  observe(next);
  listeners.forEach(fn => fn());
  return next;
}

export function clearEnquiry() {
  erase();
  memory = empty;
  observe(empty);
  listeners.forEach(fn => fn());
}
