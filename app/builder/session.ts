import { builderSession, takeLaunch, type Origin } from "../builder-entry";
import { isServiceSlug } from "../services";
import { caseSlugs } from "../projects";
import { isAnswers, isComplete, type Answers } from "./model";

export type Journey = { step: number; answers: Answers; origin?: Origin };
export const initial: Journey = { step: 1, answers: { features: [] } };
const maxAge = 30 * 60 * 1000;

function validOrigin(origin?: Origin): Origin | undefined {
  if (!origin || !["menu", "services", "form"].includes(origin.source)) return;
  const { source, suffix, service } = origin;
  const known = suffix === "" || (typeof suffix === "string" && (
    (suffix.startsWith("/services/") && isServiceSlug(suffix.slice(10))) ||
    (source === "menu" && (suffix === "/privacy" || suffix === "/lab" || caseSlugs.some(slug => suffix === "/work/" + slug)))
  ));
  if (!known || (source === "services" && suffix)) return;
  return { source, suffix, service: isServiceSlug(service) ? service : undefined };
}

export function readJourney(): Journey {
  const launch = takeLaunch();
  if (launch) return { ...initial, origin: validOrigin(launch) };
  const stored = builderSession() as (Journey & { v: number; time: number }) | undefined;
  if (!stored || stored.v !== 1 || !Number.isFinite(stored.time)) return initial;
  const age = Date.now() - stored.time;
  const { step, answers } = stored;
  if (age < 0 || age > maxAge || !isAnswers(answers) || !Number.isInteger(step) || step < 1 || step > 5
    || (step >= 2 && !answers.task) || (step >= 3 && !answers.industry) || (step >= 4 && !answers.goal)
    || (step === 5 && !isComplete(answers))) return initial;
  return { step, answers, origin: validOrigin(stored.origin) };
}
