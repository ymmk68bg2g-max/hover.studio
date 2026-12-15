import assert from "node:assert/strict";
import test from "node:test";
import { names } from "../app/lab/experiments.ts";
import { builder, business, landing, message, lab, store } from "./enquiry-modules.mjs";

const { blank, offerLab, applyLab, editMessage, translate, labPhrase, part } = message;
const { toggleLabEffect, stageLabEffect, takeLabEffect } = lab;
const { clearEnquiry, enquiry, commit, encode, restore, lifetime } = store;
const [K,G,P] = ["kinetic-type", "gravity-grid", "product-reveal"];
const ua = "Хочу обговорити взаємодію на зразок PRODUCT REVEAL з HOVER LAB⁺. Як її можна адаптувати для мого сайту?";
const en = "I’d like to discuss an interaction inspired by PRODUCT REVEAL from HOVER LAB⁺. How could we adapt it for my website?";
const contact = { pathname: "/ua", hash: "#contact" };
test.beforeEach(clearEnquiry);

test("only a valid, explicit handoff can reach the matching contact route, once", () => {
  for (const [id, name] of Object.entries(names)) {
    clearEnquiry();
    stageLabEffect(id);
    assert.deepEqual(takeLabEffect("ua", contact), [id]);
    assert.equal(takeLabEffect("ua", contact), undefined);
    for (const lang of ["ua", "en"]) {
      const result = offerLab(blank, [id], lang, 4000);
      assert.equal(result.draft.message, (lang === "ua" ? ua : en).replace("PRODUCT REVEAL", name));
      assert.equal(result.draft.serviceId + result.draft.budgetId, "");
      assert.equal(result.pending, undefined);
    }
  }
  clearEnquiry();
  for (const invalid of ["__proto__", "constructor", "", "not-an-experiment"]) {
    stageLabEffect(invalid);
    assert.equal(takeLabEffect("ua", contact), undefined);
  }
  for (const route of [{ ...contact, hash: "#work" }, { ...contact, pathname: "/en" }]) {
    stageLabEffect(P);
    assert.equal(takeLabEffect("ua", route), undefined);
    assert.equal(takeLabEffect("ua", contact), undefined);
  }
});

test("selection order, gallery edits and confirmed effects remain independent", () => {
  for (const id of [K,G]) toggleLabEffect(id);
  stageLabEffect(P);
  assert.deepEqual(takeLabEffect("ua",contact),[K,G]);
  const first = offerLab(blank,[K,G],"ua",4000).draft;
  assert.equal(first.message,"Ефекти з HOVER LAB⁺\n— KINETIC TYPE\n— GRAVITY GRID\n\nЯк можна адаптувати ці ефекти для мого сайту?");
  commit({form:first});
  for (const id of [P,G,G]) toggleLabEffect(id);
  assert.deepEqual(enquiry().selected,[K,P,G]);
  assert.equal(enquiry().form.message,first.message);
  const offer = offerLab(first,enquiry().selected,"ua",4000);
  assert.equal(offer.draft,first);
  const all = applyLab(first,offer.pending,"ua",4000);
  assert.equal(all.message.split("LAB⁺").length,2);
  assert.equal(offerLab(all,offer.pending,"ua",4000).pending,undefined);
  assert.equal(applyLab(all,[P],"ua",4000).message,ua);
});

test("manual text needs consent, survives the character limit and repeated clicks", () => {
  const draft = { ...blank, message: "Мій запит\n" };
  const offer = offerLab(draft,[P],"ua",4000);
  assert.equal(offer.draft,draft);
  const full = { ...draft, message:"X".repeat(3999) };
  assert.equal(applyLab(full,[P],"ua",4000),null);
  assert.equal(full.message.length,3999);
  const applied = applyLab(draft,[P],"ua",4000);
  assert.equal(applied.message,draft.message + "\n" + ua);
  assert.equal(applyLab(applied,[P],"ua",4000).message,applied.message);
  assert.equal(applyLab(applied,[],"en",4000).message,draft.message);
  assert.equal(translate(applied,"en",applied.message.length).message,applied.message);
});

test("exact user copies, interior edits and deleted paragraphs are never owned", () => {
  const one = applyLab({ ...blank, message:ua },[P],"ua",4000);
  assert.equal(translate(one,"en",4000).message,ua + "\n\n" + en);
  const prefixed = editMessage(one, "Lead\n" + one.message + "");
  assert.equal(applyLab(prefixed,[],"ua",4000).message,"Lead\n" + ua);
  for (const text of [ua + "\n\n" + ua.replace("обговорити","додати"), ua, ""]) {
    const edited = editMessage(one,text);
    assert.equal(translate(edited,"en",4000).message,text);
    assert.equal(offerLab(edited,[P],"ua",4000).draft.message,text);
    assert.equal(applyLab(edited,[G],"ua",4000),null);
    assert.equal(applyLab(edited,[],"ua",4000).message,text);
  }
});

const custom = "Додатково потрібен відеоогляд";
function sample() {
  const base = builder.mergeBuilder(blank,business,"ua",4000);
  const edited = editMessage(base,base.message + "\n" + custom);
  const form = applyLab({ ...edited, name:"Alex", email:"dummy@example.org", company:"Test company",
    serviceId:"website-care", manual:true, budgetId:"tier-2" },[K],"ua",4000);
  const now = Date.now();
  return { now, state: { form, selected:[K,P], until:now+lifetime, consent:0,
    journey:{ step:3, answers:{task:"new",industry:"equipment",features:[]} } } };
}

test("no consent saves only allowlisted keys, distinguishes accepted answers and current journey", () => {
  const {state,now} = sample();
  const record = encode(state);
  for(const text of [custom,"Alex","dummy@example.org","Test company","HOVER","KINETIC TYPE"]) assert.ok(!JSON.stringify(record).includes(text));
  const restored = restore(record,now);
  assert.equal(restored.form.lostContacts,true);
  assert.equal(restored.form.lostText,true);
  assert.deepEqual(restored.selected,[K,P]);
  assert.equal(restored.form.budgetId,"tier-2");
  assert.equal(restored.journey.step,3);
  assert.equal(restored.form.message,business.brief.ua+"\n\n"+labPhrase("ua",[K]));
  assert.equal(restore({...record,order:[],answers:undefined},now).form.message,"");
});

test("permitted message rehydrates original boundaries, literal comment and both language directions", () => {
  const {state,now} = sample();
  const record = encode({...state,consent:now+100});
  for (const text of ["Alex","dummy@example.org","Test company"]) assert.ok(!JSON.stringify(record).includes(text));
  const restored = restore(record,now);
  assert.equal(restored.form.message,state.form.message);
  const offer = offerLab(restored.form,restored.selected,"ua",4000);
  assert.equal(offer.draft.message,state.form.message);
  const all = applyLab(offer.draft,offer.pending,"ua",4000);
  const edited = builder.mergeBuilder(all,landing,"en",4000);
  assert.equal(edited.message,landing.brief.en+"\n"+custom+"\n\n"+labPhrase("en",[K,P]));
  assert.equal(edited.serviceId,"website-care");
  assert.equal(translate(edited,"ua",4000).message,landing.brief.ua+"\n"+custom+"\n\n"+labPhrase("ua",[K,P]));
  const expired = restore(record,now+100);
  assert.equal(expired.consent,0);
  assert.equal(expired.form.message.includes(custom),false);
  assert.equal(restore(record,state.until),undefined);
});

test("deleted brief and effect fragments stay deleted without consent and across reload", () => {
  const {state,now} = sample();
  for (const kind of ["lab","brief"]) {
    const {start,end} = part(state.form,kind);
    const old = state.form.message;
    const form = editMessage(state.form,old.slice(0,start)+old.slice(end));
    const restored = restore(encode({...state,form}),now);
    assert.equal(part(restored.form,kind),undefined);
    assert.ok(!restored.form.message.includes(old.slice(start,end)));
  }
});

test("unknown formats, invalid limits, out-of-band fields and corrupt ranges are rejected", () => {
  const {state,now} = sample();
  const record = encode({...state,consent:state.until});
  for(const patch of [{v:3},{budget:"bogus"},{name:"test"},{service:"not-a-service"},{selected:[K,K]},{applied:["constructor"]},
    {manual:"yes"},{journey:{step:5,answers:{features:[]}}},{answers:{}},{until:state.until+1},
    {order:[null]},{privateText:{...record.privateText,value:"bogus"}},{privateText:{...record.privateText,until:state.until+1}}]) {
    assert.equal(restore({...record,...patch},now),undefined);
  }
});

test("clearing the whole enquiry also invalidates any one-shot effect, selection and consent", () => {
  const {state} = sample();
  commit({...state,consent:state.until});
  stageLabEffect();
  const until=enquiry().until;
  commit({form:enquiry().form},false);
  assert.equal(enquiry().until,until);
  clearEnquiry();
  assert.equal(takeLabEffect("ua",contact),undefined);
  assert.equal(enquiry(),store.empty);
});
