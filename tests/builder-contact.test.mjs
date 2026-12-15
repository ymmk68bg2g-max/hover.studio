import assert from "node:assert/strict";
import test from "node:test";
import {
  addBrief,
  bindBuilderForm,
  clearBuilderResult,
  discardBuilderDraft,
  hasBuilderDraft,
  proposeBrief,
  saveBuilderDraft,
  stageBuilderResult,
  takeBuilderDraft,
} from "../app/builder-contact.ts";

const business = {
  serviceId: "business-websites",
  brief: { ua: "Бізнес-сайт\nСфера — освіта.", en: "Business website\nIndustry — education." },
  redesign: false,
};
const redesign = {
  serviceId: "not-sure",
  brief: { ua: "Оновити сайт", en: "Redesign" },
  redesign: true,
};

function leaveForm({ manual = false, assistance, ...fields }) {
  const current = { name: "", email: "", company: "", serviceId: "", budgetId: "", message: "", ...fields };
  const unbind = bindBuilderForm({
    ownerDocument: { defaultView: null },
    elements: { namedItem(name) {
      assert.ok(name in current, "Never capture hidden inputs or verification tokens");
      return { value: current[name] };
    } },
  }, manual, assistance);
  assert.equal(hasBuilderDraft(), Boolean(assistance));
  saveBuilderDraft();
  unbind();
  assert.equal(hasBuilderDraft(), false);
}

test("automatic preselection yields to a single-use recommendation without filling budget", () => {
  leaveForm({ serviceId: "landing-pages" });
  stageBuilderResult(business);
  const received = takeBuilderDraft("en", 4000);
  assert.equal(received.serviceId, "business-websites");
  assert.equal(received.message, business.brief.en);
  assert.equal(received.budgetId, "");
  assert.equal(takeBuilderDraft("en", 4000), undefined);
});

test("returning via Forward captures edits made after a Back traversal", () => {
  const view = { location: { pathname: "/ua" } };
  const values = { name: "Draft", email: "", company: "", serviceId: "", budgetId: "", message: "" };
  const unbind = bindBuilderForm({
    ownerDocument: { defaultView: view },
    elements: { namedItem(name) { return { value: values[name] }; } },
  }, false);
  values.name = "Updated";
  view.location.pathname = "/ua/project-builder";
  unbind();
  stageBuilderResult(business);
  assert.equal(takeBuilderDraft("ua", 4000).name, "Updated");
});

test("manual fields survive closing, changing language and explicitly adding the brief once", () => {
  const manual = {
    name: "Demo", company: "Company", email: "demo@example.com", budgetId: "tier-2",
    serviceId: "corporate-websites", manual: true, message: "Власний текст",
  };
  leaveForm(manual);
  const cancelled = takeBuilderDraft("ua", 4000);
  assert.deepEqual(cancelled, { ...manual, assistance: {} });
  leaveForm(cancelled);
  stageBuilderResult(business);
  const received = takeBuilderDraft("en", 4000);
  for (const [key, value] of Object.entries(manual)) assert.equal(received[key], value);
  const message = addBrief(received.message, business.brief.en, 4000);
  assert.equal(addBrief(message, business.brief.en, 4000), message);
  leaveForm({ ...received, message, assistance: { result: business, inserted: business.brief.en } });
  const translated = takeBuilderDraft("ua", 4000);
  assert.equal(translated.message, manual.message + "\n\n" + business.brief.ua);
  leaveForm(translated);
  stageBuilderResult(redesign);
  const revised = takeBuilderDraft("en", 4000);
  assert.equal(revised.message, manual.message + "\n\n" + redesign.brief.en);
  assert.equal(revised.serviceId, manual.serviceId);
  leaveForm(revised);
  clearBuilderResult();
  assert.deepEqual(takeBuilderDraft("en", 4000), { ...manual, assistance: {} });
});

test("the previous service and edited text stay together while an update is pending", () => {
  stageBuilderResult(business);
  const original = takeBuilderDraft("ua", 4000);
  const message = original.message.replace("освіта", "інша");
  leaveForm({ ...original, message });
  stageBuilderResult(redesign);
  const updated = takeBuilderDraft("en", 4000);
  assert.equal(updated.serviceId, original.serviceId);
  assert.equal(updated.message, message);
  assert.equal(updated.assistance.result, business);
  assert.equal(updated.assistance.review.result, redesign);
  assert.equal(updated.assistance.review.preview, "Сфера — інша.\n\nRedesign");
  leaveForm(updated);
  const translated = takeBuilderDraft("ua", 4000);
  assert.equal(translated.message, message);
  assert.equal(translated.assistance.review.preview, "Сфера — інша.\n\nОновити сайт");
  leaveForm(translated);
  clearBuilderResult();
  const cleared = takeBuilderDraft("en", 4000);
  assert.equal(cleared.serviceId, original.serviceId);
  assert.equal(cleared.message, message);
  assert.equal(cleared.assistance.review, undefined);
  leaveForm(cleared);
  stageBuilderResult(redesign);
  assert.equal(takeBuilderDraft("ua", 4000).assistance.review.result, redesign);
});

test("a proposal retains visitor comments and removes matching old lines only once", () => {
  const before = "A website\nMain goal\nLanding page.";
  const after = "A website\nNew goal\nBusiness website.";
  const text = "Intro\n\nA website\nMain (comment) goal\nLanding page. PS";
  assert.equal(proposeBrief(text, before, after), "Intro\n\n(comment)\nPS\n\n" + after);
  assert.equal(proposeBrief("Handwritten", before, after), "Handwritten\n\n" + after);
  assert.equal(proposeBrief("Intro\n\n" + before + "\nEnd", before, after), "Intro\n\n" + after + "\nEnd");
  for (const separator of ["", "\n", "\n\n"]) {
    assert.equal(addBrief("Intro" + separator, after, 4000), "Intro\n\n" + after);
  }
});

test("a revised preview survives navigation without modifying a manual service or the submitted field", () => {
  const draft = {
    manual: true, serviceId: "website-care", message: "Original message",
    assistance: {
      result: business, inserted: business.brief.en,
      review: { result: redesign, preview: "Comment\n\nRedesign", edited: true },
    },
  };
  leaveForm(draft);
  const restored = takeBuilderDraft("ua", 4000);
  assert.equal(restored.assistance.review.preview, "Comment\n\nОновити сайт");
  leaveForm(restored);
  stageBuilderResult(business);
  const updated = takeBuilderDraft("en", 4000);
  assert.equal(updated.assistance.review.preview, "Comment\n\n" + business.brief.en);
  assert.equal(updated.message, draft.message);
  assert.equal(updated.serviceId, draft.serviceId);
  assert.equal(takeBuilderDraft("ua", 4000), undefined);
});

test("an expanded brief that exceeds the field limit needs review, never truncation", () => {
  const message = "A".repeat(3990) + redesign.brief.en;
  leaveForm({ message, assistance: { result: redesign, inserted: redesign.brief.en }, serviceId: redesign.serviceId });
  stageBuilderResult(business);
  const update = takeBuilderDraft("en", 4000);
  assert.equal(update.message, message);
  assert.equal(update.serviceId, redesign.serviceId);
  assert.ok(update.assistance.review.preview.length > 4000);
});

test("a long manual message is never truncated and a discarded draft cannot be reused", () => {
  const message = "A".repeat(3999);
  assert.equal(addBrief(message, business.brief.ua, 4000), null);
  leaveForm({ message });
  stageBuilderResult(business);
  const received = takeBuilderDraft("ua", 4000);
  assert.equal(received.message, message);
  leaveForm(received);
  discardBuilderDraft();
  assert.equal(takeBuilderDraft("ua", 4000), undefined);
});
