import type { ContactServiceId } from "../contact-schema";
import type { ServiceLocale } from "../services";

export type Locale = ServiceLocale;
export const fields = ["task", "industry", "goal", "features"] as const;
export type Field = (typeof fields)[number];
export const options = {
  task: ["new", "redesign", "product", "unsure"],
  industry: ["energy", "health", "equipment", "services", "hospitality", "education", "creative", "other"],
  goal: ["offer", "company", "portfolio", "complex", "story", "unsure"],
  features: ["languages", "cms", "crm", "bot", "motion", "visuals", "advice", "none"],
} as const;

export type Task = (typeof options.task)[number];
export type Industry = (typeof options.industry)[number];
export type Goal = (typeof options.goal)[number];
export type Feature = (typeof options.features)[number];
export type Answers = { task?: Task; industry?: Industry; goal?: Goal; features: Feature[] };
export type CompleteAnswers = Required<Answers>;

function includes<T extends string>(choices: readonly T[], value: unknown): value is T {
  return typeof value === "string" && choices.some(choice => choice === value);
}

// Storage can contain partial progress, never free text or unrecognised fields.
export function isAnswers(value: unknown): value is Answers {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { task, industry, goal, features } = value as Record<string, unknown>;
  return Object.keys(value).every(key => includes(fields, key))
    && (task === undefined || includes(options.task, task))
    && (industry === undefined || includes(options.industry, industry))
    && (goal === undefined || includes(options.goal, goal))
    && Array.isArray(features)
    && features.length <= options.features.length
    && features.every(feature => includes(options.features, feature))
    && new Set(features).size === features.length
    && (!features.includes("none") || features.length === 1);
}

export function isComplete(answers: Answers): answers is CompleteAnswers {
  return isAnswers(answers) && !!answers.task && !!answers.industry && !!answers.goal && answers.features.length > 0;
}

export function toggleFeature(selected: readonly Feature[], feature: Feature): Feature[] {
  if (selected.includes(feature)) return selected.filter(item => item !== feature);
  if (feature === "none") return ["none"];
  return options.features.filter(item => item !== "none" && (item === feature || selected.includes(item)));
}

export function updateAnswer(answers: Answers, field: Field, id: string): Answers {
  if (field === "features") {
    return includes(options.features, id) ? { ...answers, features: toggleFeature(answers.features, id) } : answers;
  }
  return includes(options[field], id) ? { ...answers, [field]: id } : answers;
}

const serviceIds = {
  landing: "landing-pages",
  business: "business-websites",
  corporate: "corporate-websites",
  experience: "digital-experience",
  redesign: "not-sure",
  consultation: "not-sure",
} as const satisfies Record<string, ContactServiceId>;

export type Kind = keyof typeof serviceIds;
export type Scheme = Kind | "portfolio";
const explicitGoals = {
  offer: "landing",
  company: "business",
  portfolio: "portfolio",
  complex: "corporate",
  story: "experience",
} as const satisfies Record<Exclude<Goal, "unsure">, Scheme>;

function resolve(task: Task, goal: Goal): Scheme {
  if (task === "redesign") return "redesign";
  if (goal !== "unsure") return explicitGoals[goal];
  return task === "product" ? "landing" : "consultation";
}

export function getScheme({ task, goal }: Answers): Scheme | undefined {
  return task && goal ? resolve(task, goal) : undefined;
}

export function recommend({ task, goal, features }: CompleteAnswers) {
  const scheme = resolve(task, goal);
  const kind = scheme === "portfolio" ? "business" : scheme;
  const reason = scheme === "landing" && goal === "unsure" ? "tentative" : scheme;
  return {
    kind, reason, scheme,
    serviceId: serviceIds[kind],
    features: options.features.filter((feature): feature is Exclude<Feature, "none"> =>
      feature !== "none" && features.includes(feature)),
  } as const;
}

export type Recommendation = ReturnType<typeof recommend>;
