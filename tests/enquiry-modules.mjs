import { registerHooks } from "node:module";

// Resolve the same relative imports as the Next bundler for native node:test.
const resolver = registerHooks({
  resolve(name, context, next) {
    return next(name.startsWith(".") && !/\.[a-z]+$/.test(name) ? name + ".ts" : name, context);
  },
});
export const store = await import("../app/enquiry.ts");
export const message = await import("../app/enquiry-message.ts");
export const lab = await import("../app/lab-contact.ts");
export const builder = await import("../app/builder-contact.ts");
resolver.deregister();

export const contactModules = {
  "./enquiry": store, "./enquiry-message": message, "./builder-contact": builder, "./lab-contact": lab,
  "./enquiry-actions": { DraftActions: "draft-actions", LabProposal: "lab-proposal" },
};
export const business = store.resultFor({ task: "new", goal: "company", industry: "equipment", features: ["cms"] });
export const landing = store.resultFor({ ...business.answers, goal: "offer" });
