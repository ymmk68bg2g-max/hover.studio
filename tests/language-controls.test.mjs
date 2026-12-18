import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";

const compile = name => ts.transpileModule(
  readFileSync(new URL(`../app/${name}.tsx`, import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } },
).outputText;
const source = compile("site-chrome");
const telegramSource = compile("telegram-link");

function controls({ locale = "ua", pageKind = "project", href = "/en/work/yevai", prepared = "/en/work/yevai?view=details#contact", blockedStorage = false, draft = false } = {}) {
  const calls = [];
  const states = [];
  let stateIndex = 0;
  const exports = {};
  const telegram = {};
  const jsx = (type, props) => type === telegram.TelegramLink ? type(props) : { type, props };
  const context = vm.createContext({
    exports,
    window: { location: { assign: target => calls.push(["assign", target]) } },
    localStorage: {
      setItem(key, value) {
        calls.push(["storage", key, value]);
        if (blockedStorage) throw new Error("Storage blocked");
      },
    },
    require(name) {
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "fragment" };
      if (name === "react") return {
        useCallback: callback => callback,
        useEffect: () => {},
        useLayoutEffect: () => {},
        useMemo: callback => callback(),
        useRef: current => ({ current }),
        useState: initial => {
          const index = stateIndex++;
          states[index] = initial;
          return [initial, value => { states[index] = value; calls.push(["state", index, value]); }];
        },
      };
      if (name === "react-dom") return { flushSync: callback => { calls.push(["flush"]); callback(); } };
      if (name === "next/link") return { default: "mock-link" };
      if (name === "next/navigation") return { useRouter: () => ({
        push: (target, options) => calls.push(["push", target, options.scroll]),
      }) };
      if (name === "./client-experience-config") return { privacyPublicationStatus: "published" };
      if (name === "./wordmark") return { Wordmark: "wordmark" };
      if (name === "./ui-arrow") return { UiArrow: "ui-arrow" };
      if (name === "./telegram-link") return telegram;
      if (name === "./builder-entry") return { MenuBuilderEntry: "menu-builder-entry" };
      if (name === "./builder-contact") return {
        hasBuilderDraft: () => draft,
        saveBuilderDraft: (...args) => calls.push(["save-draft", ...args]),
      };
      if (name === "./scroll-restoration") return {
        navigateToAnchor: target => calls.push(["anchor", target]),
        prepareLabNavigation: target => calls.push(["lab-navigation", target]),
        prepareLanguageNavigation: target => {
          calls.push(["prepare", target, states[0], states[1]]);
          return prepared;
        },
      };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  vm.runInNewContext(telegramSource, { exports: telegram, require: context.require });
  vm.runInContext(source, context);
  const props = { locale, pageKind, languageHref: href };
  const header = exports.SiteHeader(props);
  const footer = exports.SiteFooter(props);
  function walk(node, predicate, results = []) {
    if (Array.isArray(node)) node.forEach(child => walk(child, predicate, results));
    else if (node && typeof node === "object") {
      if (predicate(node)) results.push(node);
      walk(node.props?.children, predicate, results);
    }
    return results;
  }
  const languageComponents = walk([header, footer], node => node.type?.name === "LanguageLink");
  const links = languageComponents.map(component => component.type(component.props));
  const toggle = walk(header, node => node.props?.className === "menu-toggle")[0];
  return { calls, states, links, header, footer, walk, openMenu: () => toggle.props.onClick(), clearCalls: () => { calls.length = 0; } };
}

function click(overrides = {}) {
  return {
    defaultPrevented: false,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    preventDefault() { this.defaultPrevented = true; },
    ...overrides,
  };
}

for (const locale of ["ua", "en"]) {
  test(`${locale}: shared navigation places Insights after LAB and saves a draft only on navigation`, () => {
    const other = locale === "ua" ? "en" : "ua";
    for (const pageKind of ["home", "project", "service", "default", "lab", "insights"]) {
      const journal = pageKind === "insights";
      const p = controls({ locale, pageKind, href: journal ? `/${other}/insights` : undefined });
      const lab = pageKind === "lab";
      const navs = p.walk(p.header, node => node.type === "nav");
      assert.equal(navs.length, 2);
      for (const [index, nav] of navs.entries()) {
        const links = p.walk(nav, n => n.type?.name === "NavigationLink").map(n => n.type(n.props));
        assert.equal(links.length, 6);
        const insights = links[3];
        assert.equal(insights.type, "mock-link");
        assert.equal(insights.props.href, `/${locale}/insights`);
        assert.equal(insights.props.prefetch, false);
        assert.equal(insights.props["aria-current"], journal ? "page" : undefined);
        assert.deepEqual(p.calls.filter(c => c[0] === "save-draft"), []);
        if (index) p.openMenu();
        insights.props.onNavigate(click());
        assert.deepEqual(p.calls.filter(c => c[0] === "save-draft"), [["save-draft"]]);
        if (index) assert.equal(p.states[0], false);
        p.clearCalls();
        const labLink = links[2];
        assert.equal(labLink.type, "mock-link");
        assert.equal(labLink.props.href, `/${locale}/lab`);
        assert.equal(labLink.props.prefetch, false);
        assert.equal(labLink.props["aria-current"], lab ? "page" : undefined);
        assert.equal(labLink.props["aria-label"], index === 0 ? "LAB⁺" : "03 LAB⁺");
        if (lab || journal) {
          assert.deepEqual(links.map(a => a.props.href), ["#work", "#services", "/lab", "/insights", "#about", "#contact"].map(s => `/${locale}${s}`));
        }
        if (index) p.openMenu();
        p.clearCalls();
        const event = click();
        labLink.props.onNavigate(event);
        assert.equal(event.defaultPrevented, lab);
        if (lab) assert.deepEqual(p.calls.at(-1), ["anchor", "#top"]);
        else assert.deepEqual(p.calls[0], ["lab-navigation", `/${locale}/lab`]);
        assert.deepEqual(p.calls.filter(c => c[0] === "save-draft"), lab ? [] : [["save-draft", "lab"]]);
        if (index) assert.equal(p.states[0], false);
        p.clearCalls();
      }
      const action = p.walk(p.header, n => n.props?.["data-header-action"])[0];
      const target = { home: "#contact", default: "#contact", service: `/${locale}#services`, project: `/${locale}#work`, lab: `/${locale}#contact`, insights: `/${locale}#contact` };
      assert.equal(action.props.href, target[pageKind]);
      const footerLinks = p.walk(p.footer, n => n.type?.name === "NavigationLink").map(n => n.type(n.props));
      const headerLinks = p.walk(navs[0], n => n.type?.name === "NavigationLink");
      assert.deepEqual(footerLinks.map(n => n.props.href), headerLinks.map(n => n.props.href));
      const [, , footerLab, footerInsights] = footerLinks;
      assert.equal(footerLab.props["aria-label"], "LAB⁺");
      assert.equal(footerLab.props["aria-current"], lab ? "page" : undefined);
      assert.equal(footerInsights.props.children, locale === "ua" ? "ЖУРНАЛ" : "INSIGHTS");
      assert.equal(footerInsights.props["aria-current"], journal ? "page" : undefined);
      footerLab.props.onNavigate(click());
      assert.deepEqual(p.calls, lab ? [["anchor", "#top"]] : [["lab-navigation", `/${locale}/lab`], ["save-draft", "lab"]]);
      p.clearCalls();
      footerInsights.props.onNavigate(click());
      assert.deepEqual(p.calls.filter(c => c[0] === "save-draft"), [["save-draft"]]);
      p.clearCalls();
      if (journal) assert.equal(p.walk(p.footer, n => n.props?.href === `/${locale}#contact`).length, 1);
      if (lab) {
        const logo = p.walk(p.header, n => n.type === "wordmark")[0];
        assert.equal(logo.props.href, `/${locale}#top`);
        p.clearCalls();
        logo.props.onNavigate();
        action.type(action.props).props.onNavigate();
        assert.deepEqual(p.calls, [["lab-navigation", `/${locale}#top`], ["lab-navigation", `/${locale}#contact`]]);
      }
    }
  });

  test(`${locale}: switching LAB language preserves the experiment without reading the absent form`, () => {
    const other = locale === "ua" ? "en" : "ua";
    const href = `/${other}/lab`;
    const prepared = href + "#experiment";
    for (const draft of [true, false]) {
      const p = controls({ locale, pageKind: "lab", href, prepared, draft });
      for (const link of p.links) {
        p.clearCalls();
        link.props.onClick(click());
        assert.deepEqual(p.calls.slice(-3), [["storage", "hover_locale", other], ["lab-navigation", prepared], ["push", prepared, false]]);
        assert.ok(!p.calls.some(([type]) => type === "anchor" || type === "save-draft"));
      }
    }
  });

  test(`${locale}: the menu location is localized and the footer exposes only the verified social link`, () => {
    const p = controls({ locale });
    const foot = p.walk(p.header, node => node.props?.className === "mobile-menu-foot")[0];
    const label = p.walk(foot, node => node.type === "span")[0];
    assert.equal(label.props.children, locale === "ua" ? "КИЇВ / УКРАЇНА" : "KYIV / UKRAINE");
    const social = p.walk(p.footer, node => node.type === "nav" && node.props?.["aria-label"] === (locale === "ua" ? "Соціальні посилання" : "Social links"))[0];
    const links = p.walk(social, node => node.type === "a");
    assert.equal(links.length, 1);
    assert.equal(links[0].props.href, "https://t.me/hoverstudiobot");
    const name = p.walk(links[0], node => node.props?.className === "telegram-link__label")[0];
    assert.equal(name.props.children, "Telegram");
    assert.doesNotMatch(JSON.stringify(p.footer), /upwork/i);
  });

  test(`${locale}: header, mobile menu, and footer share language navigation without router scrolling`, () => {
    const other = locale === "ua" ? "en" : "ua";
    const p = controls({ locale, href: `/${other}/work/yevai` });
    assert.equal(p.links.length, 3);
    assert.deepEqual(p.links.map(link => link.props.className), ["language", "mobile-language", "footer-link"]);
    for (const link of p.links) {
      assert.equal(link.props.href, `/${other}/work/yevai`);
      assert.equal(link.type, "a");
      assert.equal(link.props.hrefLang, other === "ua" ? "uk-UA" : "en");
      assert.equal(link.props["data-language-switch"], true);
    }
  });

  test(`${locale}: all three language controls preserve a Builder draft and suppress router scrolling`, () => {
    const other = locale === "ua" ? "en" : "ua";
    const href = `/${other}/work/yevai`;
    const prepared = href + "?view=details#contact";
    const p = controls({ locale, href, prepared, draft: true });
    for (const link of p.links) {
      p.clearCalls();
      const event = click();
      link.props.onClick(event);
      assert.equal(event.defaultPrevented, true);
      assert.deepEqual(p.calls.slice(-4), [
        ["storage", "hover_locale", other], ["save-draft"], ["lab-navigation", prepared], ["push", prepared, false],
      ]);
      assert.ok(!p.calls.some(([action]) => action === "assign"));
    }
  });
}

for (const [index, label] of [[0, "header"], [1, "mobile menu"]]) {
  test(`${label} releases the open menu before capturing language position`, () => {
    const p = controls();
    p.openMenu();
    assert.equal(p.states[0], true);
    p.clearCalls();
    const event = click();
    p.links[index].props.onClick(event);

    assert.deepEqual(p.calls, [
      ["flush"],
      ["state", 0, false],
      ["state", 1, "closing"],
      ["prepare", "/en/work/yevai", false, "closing"],
      ["storage", "hover_locale", "en"],
      ["assign", "/en/work/yevai?view=details#contact"],
    ]);
    assert.equal(event.defaultPrevented, true);
  });
}

test("footer forwards the prepared query and hash without rebuilding the destination", () => {
  const p = controls({ prepared: "/en/work/yevai?campaign=one%20two#services" });
  const event = click();
  p.links[2].props.onClick(event);

  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(p.calls, [
    ["prepare", "/en/work/yevai", false, "closed"],
    ["storage", "hover_locale", "en"],
    ["assign", "/en/work/yevai?campaign=one%20two#services"],
  ]);
});

test("all language controls leave modified and already-handled clicks untouched", () => {
  const p = controls();
  p.openMenu();
  p.clearCalls();
  for (const link of p.links) {
    for (const override of [
      { button: 1 }, { metaKey: true }, { ctrlKey: true },
      { shiftKey: true }, { altKey: true }, { defaultPrevented: true },
    ]) {
      const event = click(override);
      link.props.onClick(event);
      assert.equal(event.defaultPrevented, Boolean(override.defaultPrevented));
    }
  }
  assert.deepEqual(p.calls, []);
  assert.equal(p.states[0], true, "Modified clicks must not close the existing page's menu");
});

test("a blocked preference store cannot prevent language navigation", () => {
  const p = controls({ blockedStorage: true });
  const event = click();
  assert.doesNotThrow(() => p.links[2].props.onClick(event));
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual(p.calls.at(-1), ["assign", "/en/work/yevai?view=details#contact"]);
});

test("an unsupported language target keeps the link's native fallback", () => {
  const p = controls({ prepared: null });
  const event = click();
  p.links[2].props.onClick(event);
  assert.equal(event.defaultPrevented, false);
  assert.deepEqual(p.calls, [["prepare", "/en/work/yevai", false, "closed"]]);
});
