import assert from "node:assert/strict";
import test from "node:test";
import { builder, business, landing, message, store } from "./enquiry-modules.mjs";

const { blank, applyLab, editMessage, part } = message;
const { mergeBuilder, localizeDraft, insertBrief, clearBrief, propose } = builder;
const manual = { ...blank, name: "Demo", company: "Company", email: "demo@example.com",
  budgetId: "tier-2", serviceId: "corporate-websites", manual: true, message: "Власний текст" };

test("automatic preselection yields to a recommendation without filling the budget", () => {
  const received = mergeBuilder({ ...blank, serviceId: "landing-pages" }, business, "en", 4000);
  assert.equal(received.serviceId, "business-websites");
  assert.equal(received.message, business.brief.en);
  assert.equal(received.budgetId, "");
  assert.equal(mergeBuilder(received, business, "en", 4000).message, received.message);
});

test("native edits and autofill survive a client navigation, hidden controls are never read", () => {
  const values = { ...manual };
  const cleanup = builder.bindBuilderForm({
    elements: { namedItem(name) {
      assert.ok(["name","email","company","message","budgetId","serviceId"].includes(name));
      return { value: values[name] };
    } },
  });
  values.name = "Updated";
  builder.saveBuilderDraft("lab");
  cleanup();
  assert.equal(store.enquiry().form.name, "Updated");
  assert.equal(store.enquiry().form.budgetId, "tier-2");
  assert.equal(builder.hasBuilderDraft(), true);
  store.clearEnquiry();
  assert.equal(builder.hasBuilderDraft(), false);
});

test("manual values survive languages, explicit insertion and a second Builder run", () => {
  const received = mergeBuilder(manual, business, "en", 4000);
  for (const [key, value] of Object.entries(manual)) assert.deepEqual(received[key], value);
  const added = insertBrief(received, business, "en", 4000);
  assert.equal(insertBrief(added, business, "en", 4000).message, manual.message + "\n\n" + business.brief.en);
  const translated = localizeDraft(added, "ua", 4000);
  assert.equal(translated.message, manual.message + "\n\n" + business.brief.ua);
  const revised = mergeBuilder(translated, landing, "en", 4000);
  assert.equal(revised.message, manual.message + "\n\n" + landing.brief.en);
  assert.equal(revised.serviceId, manual.serviceId);
  const cleared = clearBrief(revised);
  assert.equal(cleared.message, manual.message);
  assert.equal(cleared.serviceId, manual.serviceId);
});

test("the previous service and altered text stay together until a review is accepted", () => {
  const original = mergeBuilder(blank, business, "ua", 4000);
  const text = original.message.replace("виробництво", "інша сфера");
  const updated = mergeBuilder(editMessage(original, text), landing, "en", 4000);
  assert.equal(updated.serviceId, original.serviceId);
  assert.equal(updated.message, text);
  assert.equal(updated.assistance.result, business);
  assert.equal(updated.assistance.review.result, landing);
  assert.equal(updated.assistance.review.preview, text + "\n\n" + landing.brief.en);
  assert.equal(localizeDraft(updated, "ua", 4000).assistance.review.preview, text + "\n\n" + landing.brief.ua);
  const cleared = clearBrief(updated);
  assert.equal(cleared.serviceId, original.serviceId);
  assert.equal(cleared.message, text);
  assert.equal(cleared.assistance, undefined);
  assert.equal(mergeBuilder(cleared, landing, "ua", 4000).assistance.review.result, landing);
});

test("an authored copy of the exact brief stays untouched, even on reset", () => {
  for (const separator of ["", "\n", "\n\n"]) {
    const text = business.brief.ua + separator;
    const next = propose({ ...manual, message: text }, business, "ua");
    assert.equal(next.message, business.brief.ua + "\n\n" + business.brief.ua);
    assert.equal(clearBrief(next).message, text);
    assert.equal(localizeDraft(next,"en",4000).message, business.brief.ua + "\n\n" + business.brief.en);
  }
});

test("a manually revised review remains literal and cannot change the submitted field", () => {
  const form = { ...manual, assistance: {
    result: business, review: { result: landing, preview: "Comment\n\n" + landing.brief.en, parts: [], edited: true },
  } };
  const translated = localizeDraft(form, "ua", 4000);
  assert.equal(translated.assistance.review.preview, form.assistance.review.preview);
  assert.equal(translated.message, form.message);
  assert.equal(translated.serviceId, form.serviceId);
});

test("an expanded brief over the limit requires review, never truncation", () => {
  const draft = insertBrief(manual, landing, "en", 4000);
  const update = mergeBuilder(draft, business, "en", 100);
  assert.equal(update.message, draft.message);
  assert.equal(update.serviceId, draft.serviceId);
  assert.ok(update.assistance.review.preview.length > 100);
  assert.equal(insertBrief({ ...manual, message: "A".repeat(3999) }, landing, "en", 4000), null);
});

test("LAB before Builder, restart and reapplication preserve only the intended text", () => {
  const lab = applyLab(blank, ["product-reveal"], "en", 4000);
  const pending = mergeBuilder(lab, business, "en", 4000);
  assert.equal(part(pending, "brief"), undefined);
  assert.equal(pending.message, lab.message);
  const added = insertBrief(pending, business, "en", 4000);
  assert.equal(added.message, lab.message + "\n\n" + business.brief.en);
  assert.equal(clearBrief(added).message, lab.message);
  assert.equal(applyLab(added, [], "en", 4000).message, business.brief.en);
});

for (const locale of ["ua", "en"]) {
  const ids = ["kinetic-type", "gravity-grid"];
  const custom = business.brief[locale].replace("\n", " (edit)\n") + "\n\nNote";
  const saved = mergeBuilder({ ...blank, budgetId: "tier-3" }, business, locale, 4000);
  const both = applyLab(editMessage(saved, custom), ids, locale, 4000);
  const pending = mergeBuilder(editMessage(both, both.message + "\n\nPS"), landing, locale, 4000);
  const expected = custom + "\n\nPS\n\n" + landing.brief[locale];
  const accept = form => message.reviewDraft(form, form.assistance.review);
  const remove = form => applyLab(form, [], locale, 4000);
  const edit = (form, value, caret) => ({ ...form, assistance: { ...form.assistance,
    review: message.editReview(form, form.assistance.review, value, caret) } });

  test(locale + ": clearing LAB during review and after acceptance yield the same brief", () => {
    const cleared = remove(pending);
    assert.equal(cleared.message, custom + "\n\nPS");
    assert.equal(cleared.assistance.review.preview, expected);
    assert.equal(cleared.assistance.result, business);
    assert.ok(pending.assistance.review.preview.includes("KINETIC TYPE"));
    const accepted = accept(cleared);
    assert.deepEqual(accepted, remove(accept(pending)));
    assert.equal(accepted.budgetId, "tier-3");
    assert.equal(accepted.message, expected);
    assert.equal(accepted.assistance.result, landing);
    assert.deepEqual(accepted.applied, []);
    assert.equal(part(accepted, "lab"), undefined);
    assert.equal(accepted.message.slice(part(accepted, "brief").start), landing.brief[locale]);
  });

  test(locale + ": preserve edits around the preview's own LAB range and identical user copies", () => {
    const intro = "Before\n";
    const extra = "\n" + message.labPhrase(locale, ids);
    const first = edit(pending, intro + pending.assistance.review.preview, intro.length);
    const revised = edit(first, first.assistance.review.preview + extra);
    const cleared = remove(revised);
    assert.equal(cleared.message, custom + "\n\nPS");
    assert.equal(cleared.assistance.review.preview, intro + expected + extra);
    assert.deepEqual(accept(cleared), remove(accept(revised)));
    assert.equal(accept(cleared).message, intro + expected + extra);
    assert.equal(part(accept(cleared), "lab"), undefined);
  });

  test(locale + ": a rewritten LAB paragraph in the preview belongs to the visitor", () => {
    const text = pending.assistance.review.preview.replace("GRAVITY GRID", "My own idea");
    const revised = edit(pending, text);
    const cleared = remove(revised);
    assert.equal(cleared.assistance.review.preview, text);
    assert.equal(accept(cleared).message, text);
    assert.deepEqual(accept(cleared).applied, []);
  });
}
