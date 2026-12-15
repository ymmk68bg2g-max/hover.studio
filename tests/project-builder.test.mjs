import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import {
  fields, options, getScheme, recommend, isAnswers, isComplete, toggleFeature, updateAnswer,
} from "../app/builder/model.ts";
import { getService } from "../app/services.ts";

// Resolve the extensionless TS imports used by Next in this test process only.
const resolver = registerHooks({
  resolve(name, context, next) {
    return next(["./model", "../services", "./services"].includes(name) ? name + ".ts" : name, context);
  },
});
const { getQuestions, getIndustryLabels, getResult, getBrief } = await import("../app/builder/copy.ts");
const { validateContactPayload } = await import("../app/contact-schema.ts");
resolver.deregister();

const basic = { task: "new", industry: "health", goal: "offer", features: ["none"] };

test("A–H. Recommendation, visual structure, catalogue price and actual form ID stay in sync", () => {
  const scenarios = [
    [basic, "landing", "landing", "landing-pages"],
    [{ goal: "company", features: ["cms", "crm"] }, "business", "business", "business-websites"],
    [{ task: "product", industry: "equipment", goal: "complex" }, "corporate", "corporate", "corporate-websites"],
    [{ goal: "portfolio", industry: "creative" }, "business", "portfolio", "business-websites"],
    [{ goal: "story" }, "experience", "experience", "digital-experience"],
    ...options.goal.map(goal => [{ task: "redesign", goal }, "redesign", "redesign", "not-sure"]),
    [{ task: "product", goal: "unsure" }, "landing", "landing", "landing-pages"],
    [{ task: "unsure", industry: "other", goal: "unsure" }, "consultation", "consultation", "not-sure"],
  ];
  for (const locale of ["ua", "en"]) {
    for (const [overrides, kind, scheme, serviceId] of scenarios) {
      const answers = { ...basic, ...overrides };
      const result = getResult(locale, answers);
      assert.equal(result.kind, kind);
      assert.equal(result.scheme, scheme);
      assert.equal(result.scheme, getScheme(answers));
      assert.equal(result.serviceId, serviceId);
      if (serviceId !== "not-sure") assert.equal(result.price, getService(locale, serviceId).price);
      if (["experience", "consultation", "redesign"].includes(kind)) {
        assert.doesNotMatch(result.price + result.priceNote, /\d|стартова|starting price/i);
      } else {
        assert.match(result.price, locale === "ua" ? /^ВІД .*ГРН$/ : /^FROM \$/);
        assert.match(result.priceNote, locale === "ua" ? /міжнародних/ : /international/);
      }
      if (result.reason === "tentative") assert.match(result.explanation, locale === "ua" ? /якщо/ : / if /);
      if (kind === "redesign") assert.match(result.price, locale === "ua" ? /поточного сайту/ : /current website/);
      if (kind === "business" && scheme === "business") {
        assert.match(result.explanation, locale === "ua" ? /лікаря/ : /clinician/);
      }
      assert.deepEqual(result.featureLabels, answers.features.includes("none")
        ? [] : getQuestions(locale)[3].options.filter(item => answers.features.includes(item.id)).map(item => item.label));
      // Validate the real schema in memory. No network or form handler.
      const payload = validateContactPayload({
        locale, name: "Example", email: "example@example.com", company: "",
        serviceId, budgetId: "not-sure", message: getBrief(locale, answers),
      });
      assert.equal(payload.ok, true);
      assert.equal(payload.data.serviceId, serviceId);
    }
    assert.equal(getResult(locale, { ...basic, task: "product", goal: "unsure" }).reason, "tentative");
    const reviews = options.goal.map(goal => getResult(locale, { ...basic, task: "redesign", goal }).explanation);
    assert.equal(new Set(reviews).size, options.goal.length);
  }
});

test("I. Editing one goal updates the explanation, scheme, price, brief and service together", () => {
  const changed = updateAnswer(basic, "goal", "complex");
  assert.equal(changed.industry, "health");
  assert.deepEqual(changed.features, ["none"]);
  for (const locale of ["ua", "en"]) {
    const first = getResult(locale, basic);
    const second = getResult(locale, changed);
    for (const key of ["scheme", "explanation", "price", "serviceId"]) assert.notEqual(first[key], second[key]);
    assert.notEqual(getBrief(locale, basic), getBrief(locale, changed));
    assert.equal(second.serviceId, "corporate-websites");
  }
});

test("Additional wishes and advice coexist, none is exclusive in either order", () => {
  const wishes = ["languages", "cms", "crm", "bot", "motion", "visuals", "advice"];
  const selected = [...wishes].reverse().reduce(toggleFeature, ["none"]);
  assert.deepEqual(selected, wishes);
  assert.deepEqual(toggleFeature(selected, "none"), ["none"]);
  assert.deepEqual(toggleFeature(["none"], "none"), []);
  assert.deepEqual(toggleFeature(["none"], "advice"), ["advice"]);
  assert.deepEqual(toggleFeature(["advice", "crm"], "crm"), ["advice"]);
  assert.deepEqual(updateAnswer(basic, "features", "cms").features, ["cms"]);
  assert.equal(updateAnswer(basic, "features", "company"), basic);
  assert.equal(updateAnswer(basic, "task", "external"), basic);
  assert.deepEqual(recommend(basic).features, []);
});

test("Turning CRM on and off only changes the wishes and the brief", () => {
  const cms = { ...basic, goal: "company", features: ["cms"] };
  const crm = updateAnswer(cms, "features", "crm");
  for (const locale of ["ua", "en"]) {
    const original = getResult(locale, cms);
    const withCRM = getResult(locale, crm);
    assert.equal(withCRM.kind, "business");
    assert.equal(withCRM.price, original.price);
    assert.doesNotMatch(getBrief(locale, cms), /CRM/);
    assert.match(getBrief(locale, crm), /CRM/);
    assert.deepEqual(getResult(locale, updateAnswer(crm, "features", "crm")), original);
  }
});

test("Only validated progress can be restored, incomplete steps cannot become a result", () => {
  for (const invalid of [
    undefined, null, [], {}, { features: "none" }, { features: ["none", "advice"] },
    { features: ["cms", "cms"] }, { features: ["unknown"] }, { ...basic, email: "private" },
    { ...basic, task: "__proto__" }, { ...basic, goal: 1 }, { ...basic, industry: "invalid" },
  ]) assert.equal(isAnswers(invalid), false);
  assert.equal(isComplete(basic), true);
  assert.equal(isComplete({ ...basic, features: ["none", "cms"] }), false);
  assert.equal(getScheme({ task: "new", features: [] }), undefined);
  for (const partial of [{ features: [] }, { ...basic, goal: undefined }, { ...basic, features: [] }]) {
    assert.equal(isAnswers(partial), true);
    assert.equal(isComplete(partial), false);
  }
});

test("Every combination localises, without price changes for different industries or features", () => {
  for (const locale of ["ua", "en"]) {
    const questions = getQuestions(locale);
    assert.deepEqual(questions.map(q => q.field), fields);
    for (const q of questions) assert.deepEqual(q.options.map(item => item.id), options[q.field]);
    for (const task of options.task) {
      for (const goal of options.goal) {
        const standard = getResult(locale, { ...basic, task, goal });
        for (const industry of options.industry) {
          assert.equal(getIndustryLabels(locale, industry).length, 3);
          const answers = { task, goal, industry, features: options.features.filter(key => key !== "none") };
          const result = getResult(locale, answers);
          assert.equal(result.price, standard.price);
          assert.equal(result.kind, standard.kind);
          assert.equal(result.scheme, standard.scheme);
          assert.equal(result.featureLabels.length, 7);
          assert.ok(result.explanation.length > 50);
          const brief = getBrief(locale, answers);
          assert.ok(brief.length < 4000);
          assert.match(brief, /CMS.*CRM.*Telegram/);
          assert.doesNotMatch(brief, /undefined|null|\$|грн|https?:/);
          if (locale === "en") assert.doesNotMatch(brief + result.explanation, /\p{Script=Cyrillic}/u);
          if (industry === "health" && locale === "ua") {
            assert.match(brief, /медицина та стоматологія/);
            assert.doesNotMatch(brief, /клінік|лікар/);
          }
          assert.equal(brief, getBrief(locale, { ...answers, features: [...answers.features].reverse() }));
        }
      }
    }
  }
});
