import { useSyncExternalStore } from "react";
import { commit, empty, enquiry, subscribe } from "./enquiry";
import { isExperiment, type ExperimentId } from "./lab/experiments";
import type { ServiceLocale } from "./services";

export function useLabSelection(): readonly ExperimentId[] {
  return useSyncExternalStore(subscribe, () => enquiry().selected, () => empty.selected);
}

export function toggleLabEffect(id: ExperimentId) {
  if (!isExperiment(id)) return;
  const { selected } = enquiry();
  commit({ selected: selected.includes(id) ? selected.filter(item => item !== id) : [...selected, id] });
}

// This one-shot intent is deliberately never serialised. Browsing the gallery
// or restoring history cannot apply or revive a declined change.
let incoming: { ids: ExperimentId[]; until: number } | undefined;

export function stageLabEffect(id?: ExperimentId) {
  let { selected } = enquiry();
  if (!selected.length && id && isExperiment(id)) {
    selected = [id];
    commit({ selected });
  }
  incoming = selected.length ? { ids: selected, until: Date.now() + 60_000 } : undefined;
}

export function takeLabEffect(locale: ServiceLocale, location: Pick<Location, "pathname" | "hash">) {
  const request = incoming;
  incoming = undefined;
  if (request && request.ids === enquiry().selected && request.until >= Date.now() && location.hash === "#contact"
    && location.pathname.replace(/\/$/, "") === `/${locale}`) return request.ids;
}
