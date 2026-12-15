import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { names } from "../app/lab/experiments.ts";
import {
  addBrief, bindBuilderForm, saveBuilderDraft, stageBuilderResult, takeBuilderDraft,
} from "../app/builder-contact.ts";

const resolver = registerHooks({
  resolve(name, context, next) {
    return next(["./builder-contact", "./lab/experiments"].includes(name) ? name + ".ts" : name, context);
  },
});
const { appendLabEffect, labPhrase, prepareLabMessage, stageLabEffect, takeLabEffect } = await import("../app/lab-contact.ts");
resolver.deregister();

const model = "product-reveal";
const ua = "Хочу обговорити взаємодію на зразок PRODUCT REVEAL з HOVER LAB⁺. Як її можна адаптувати для мого сайту?";
const en = "I’d like to discuss an interaction inspired by PRODUCT REVEAL from HOVER LAB⁺. How could we adapt it for my website?";
const contact = { pathname: "/ua", hash: "#contact" };

test("only an explicit, valid selection reaches the matching contact route, exactly once", () => {
  for (const [id, name] of Object.entries(names)) {
    stageLabEffect(id);
    assert.equal(takeLabEffect("ua", contact), id);
    assert.equal(takeLabEffect("ua", contact), undefined);
    for (const lang of ["ua", "en"]) {
      const result = prepareLabMessage(lang, "", 4000, id);
      assert.equal(result.message, (lang === "ua" ? ua : en).replace("PRODUCT REVEAL", name));
      assert.equal(result.lab.pending, undefined);
    }
  }
  for (const invalid of ["__proto__", "constructor", "", "not-an-experiment"]) {
    stageLabEffect(invalid);
    assert.equal(takeLabEffect("ua", contact), undefined);
  }
  for (const route of [{ ...contact, hash: "#work" }, { ...contact, pathname: "/en" }]) {
    stageLabEffect(model);
    assert.equal(takeLabEffect("ua", route), undefined);
    assert.equal(takeLabEffect("ua", contact), undefined);
  }
});

test("existing text needs consent, stays intact at the character limit and never receives duplicates", () => {
  const text = "Мій запит\n";
  const offer = prepareLabMessage("ua", text, 4000, model);
  assert.equal(offer.message, text);
  assert.equal(offer.lab.pending, model);
  const full = "X".repeat(3999);
  const blocked = appendLabEffect("ua", full, 4000, offer.lab);
  assert.equal(blocked.lab.tooLong, true);
  assert.equal(blocked.message, full);
  const applied = appendLabEffect("ua", text, 4000, offer.lab);
  assert.equal(applied.message, text + "\n" + ua);
  assert.equal(appendLabEffect("ua", applied.message, 4000, offer.lab).message, applied.message);
  const repeat = prepareLabMessage("ua", applied.message, 4000, model, applied.lab, true);
  assert.deepEqual(repeat, applied);
  const second = prepareLabMessage("ua", applied.message, 4000, "gravity-grid", applied.lab, true);
  assert.equal(second.message, applied.message);
  assert.equal(second.lab.pending, "gravity-grid");
});

test("only intact generated paragraphs translate; ordinary contact does not revive an old suggestion", () => {
  const one = prepareLabMessage("ua", "", 4000, model);
  const edited = one.message.replace("обговорити", "додати");
  assert.equal(prepareLabMessage("en", edited, 4000, undefined, one.lab).message, edited);
  assert.equal(prepareLabMessage("en", ua, 4000, undefined, one.lab).message, en);
  assert.equal(prepareLabMessage("en", ua, ua.length, undefined, one.lab).message, ua);
  assert.equal(prepareLabMessage("en", ua, 4000, undefined, one.lab, true).message, "");
  assert.equal(prepareLabMessage("en", edited, 4000, undefined, one.lab, true).message, edited);
  const offer = prepareLabMessage("ua", "Custom", 4000, model);
  assert.equal(prepareLabMessage("en", "Custom", 4000, undefined, offer.lab, true).lab.pending, undefined);
  assert.equal(prepareLabMessage("en", "Custom", 4000, undefined, offer.lab).lab.pending, model);
  const combined = appendLabEffect("ua", offer.message, 4000, offer.lab);
  assert.equal(prepareLabMessage("en", combined.message, 4000, undefined, combined.lab).message, "Custom\n\n" + en);
});

const details = {
  name: "Alex", email: "example@example.com", company: "Example",
  serviceId: "website-care", budgetId: "tier-2", manual: true,
};
const result = { serviceId: "business-websites", redesign: false, brief: { ua: "Бізнес-сайт", en: "Business website" } };
function leave(fields, destination) {
  const view = { location: { pathname: "/ua" } };
  const unbind = bindBuilderForm({
    ownerDocument: { defaultView: view },
    elements: { namedItem: name => ({ value: fields[name] }) },
  }, fields.manual, fields.assistance, fields.lab);
  view.location.pathname = "/ua/" + destination;
  unbind();
}

test("Builder → LAB → Builder preserves selections, answers, editable text and personal details", () => {
  stageBuilderResult(result);
  const before = { ...takeBuilderDraft("ua", 4000), ...details };
  leave(before, "lab");
  const restored = takeBuilderDraft("ua", 4000);
  assert.equal(restored.fromLab, true);
  assert.equal(restored.assistance.result, result);
  const offer = prepareLabMessage("ua", restored.message, 4000, model, restored.lab, restored.fromLab);
  assert.equal(offer.message, result.brief.ua);
  leave({ ...restored, ...appendLabEffect("ua", offer.message, 4000, offer.lab) }, "project-builder");
  stageBuilderResult(result);
  const after = takeBuilderDraft("en", 4000);
  for (const [key, value] of Object.entries(details)) assert.equal(after[key], value);
  assert.equal(prepareLabMessage("en", after.message, 4000, undefined, after.lab).message, result.brief.en + "\n\n" + en);
});

test("LAB → menu Builder does not lose the form while no form is mounted", () => {
  const first = prepareLabMessage("ua", "", 4000, model);
  leave({ ...details, ...first }, "lab");
  saveBuilderDraft();
  stageBuilderResult(result);
  const draft = takeBuilderDraft("en", 4000);
  for (const [key, value] of Object.entries(details)) assert.equal(draft[key], value);
  assert.equal(draft.assistance.inserted, undefined);
  const prepared = prepareLabMessage("en", draft.message, 4000, undefined, draft.lab, draft.fromLab);
  assert.equal(prepared.message, en);
  assert.equal(addBrief(prepared.message, result.brief.en, 4000), labPhrase("en", model) + "\n\nBusiness website");
});
