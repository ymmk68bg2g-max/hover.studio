import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { builder, business, lab, message, store } from "./enquiry-modules.mjs";
import { names, isExperiment } from "../app/lab/experiments.ts";

const ids = ["kinetic-type","gravity-grid","product-reveal","liquid-distortion","scroll-story","depth-motion"];
const order = [ids[5], ids[0], ids[4], ids[3], ids[1], ids[2]];
const choices = { budgetId: "tier-2", serviceId: business.serviceId };

test("six known hashes and all local scene assets are present", () => {
  for (const id of ids) {
    assert.ok(isExperiment(id));
    assert.equal(names[id], id.toUpperCase().replaceAll("-", " "));
  }
  assert.ok(!isExperiment("toString"));
  for (const asset of ["mercury", ...[0,1,2,3].flatMap(n=>["peak-"+n,"optics-"+n])]) {
    const file = readFileSync(new URL("../public/lab/extra/"+asset+".webp", import.meta.url));
    assert.equal(file.toString("ascii",8,12),"WEBP");
  }
});

for (const locale of ["ua","en"]) {
  test(locale + " transfers the ordered selection once and removes one item", () => {
    store.clearEnquiry();
    try {
      for (const id of order) lab.toggleLabEffect(id);
      assert.deepEqual(store.enquiry().selected, order);
      const to = { pathname: "/"+locale, hash: "#contact" };
      lab.stageLabEffect();
      assert.deepEqual(lab.takeLabEffect(locale,to),order);
      assert.equal(lab.takeLabEffect(locale,to), undefined);
      lab.toggleLabEffect(ids[3]);
      assert.deepEqual(store.enquiry().selected,order.filter(id=>id!==ids[3]));
      assert.equal(lab.takeLabEffect(locale,to), undefined);
    } finally { store.clearEnquiry(); }
  });
  test(locale + " project brief, budget and manual comment survive a 6-to-5 change", () => {
    const custom = locale==="ua" ? "Світлини вже готові." : "Photography is ready.";
    const start = builder.insertBrief({...message.blank, ...choices, message: custom}, business, locale, 4000);
    const offer = message.offerLab(start, order, locale, 4000);
    assert.equal(offer.draft, start);
    assert.deepEqual(offer.pending,order);
    const applied = message.applyLab(start, order, locale, 4000);
    assert.equal(applied.message, start.message+"\n\n"+message.labPhrase(locale,order));
    for (const id of ids) assert.equal(applied.message.split(names[id]).length, 2);
    assert.equal(message.offerLab(applied, order, locale, 4000).pending,undefined);
    const next = order.filter(id=>id!==ids[4]);
    const before = applied.message;
    const proposal = message.offerLab(applied, next, locale, 4000);
    assert.equal(proposal.draft.message, before);
    const updated = message.applyLab(proposal.draft, proposal.pending, locale, 4000);
    assert.equal(updated.message,start.message+"\n\n"+message.labPhrase(locale,next));
    assert.equal(updated.serviceId,choices.serviceId);
    assert.equal(updated.budgetId,choices.budgetId);
    assert.equal(message.applyLab(updated, [], locale, 4000).message,start.message);
    assert.equal(message.applyLab(start,order,locale,applied.message.length-1),null);
  });
  test(locale + " restores all six IDs and rejects duplicates", () => {
    const form = message.applyLab(message.blank, order, locale, 4000);
    const now=Date.now();
    const record=store.encode({...store.empty, selected: order, form, until: now+store.lifetime});
    const again=store.restore(record,now);
    assert.deepEqual(again.selected, order);
    assert.equal(again.form.message,form.message);
    assert.equal(store.restore({...record, selected:[...order,order[0]]},now),undefined);
    assert.equal(store.restore(record,now+store.lifetime+1),undefined);
  });
}
