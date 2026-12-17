export const names = {
  "kinetic-type": "KINETIC TYPE",
  "gravity-grid": "GRAVITY GRID",
  "product-reveal": "PRODUCT REVEAL",
  "liquid-distortion": "LIQUID DISTORTION",
  "scroll-story": "SCROLL STORY",
  "depth-motion": "DEPTH MOTION",
} as const;

export type ExperimentId = keyof typeof names;

export function isExperiment(value: string): value is ExperimentId {
  return Object.hasOwn(names, value);
}
