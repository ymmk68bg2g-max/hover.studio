import { enquiry } from "../enquiry";
import { takeLaunch, type Origin } from "../builder-entry";
import { isServiceSlug } from "../services";
import { caseSlugs } from "../projects";
import type { Answers } from "./model";

export type Journey = { step: number; answers: Answers; origin?: Origin };
export const initial: Journey = { step: 1, answers: { features: [] } };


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
  const { journey } = enquiry();
  return journey ? { ...journey, origin: validOrigin(journey.origin) } : initial;
}
