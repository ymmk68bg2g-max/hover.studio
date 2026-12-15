export const names = {
  "kinetic-type": "KINETIC TYPE",
  "gravity-grid": "GRAVITY GRID",
  "product-reveal": "PRODUCT REVEAL",
} as const;

export type ExperimentId = keyof typeof names;

export function isExperiment(value: string): value is ExperimentId {
  return Object.hasOwn(names, value);
}
