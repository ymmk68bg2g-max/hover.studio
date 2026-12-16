import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { names } from "../app/lab/experiments.ts";
import { lab, store } from "./enquiry-modules.mjs";

// Exercise the actual JSX event handlers without a browser or a form submission.
function load(file, imports) {
  const source = readFileSync(new URL(`../app/lab/${file}`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const exports = {};
  vm.runInNewContext(compiled.outputText, { exports, require: name => imports[name] }, { filename: file });
  return exports;
}

const jsx = (type, props) => typeof type === "function" ? type(props) : { type, props };
const { Selection } = load("selection.tsx", {
  react: { useRef: current => ({ current }), useLayoutEffect() {} },
  "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
  "next/navigation": { useRouter: () => ({}) },
  "./experiments": { names },
  "./registry": load("registry.ts", { "./experiments": { names }, "./scenes": {} }),
  "./lab.module.css": { default: {} },
  "../lab-contact": lab,
  "../ui-arrow": {},
});

function find(tree, type) {
  if (Array.isArray(tree)) return tree.flatMap(child => find(child, type));
  if (!tree?.props) return [];
  return tree.type === type ? [tree] : find(tree.props.children, type);
}

test.beforeEach(store.clearEnquiry);
for (const locale of ["ua", "en"]) {
  for (const sheet of [false, true]) {
    test(`${locale} ${sheet ? "sheet" : "tray"} separates preview and removal for each selected effect`, () => {
      const ids = Object.keys(names).reverse();
      const [open, remove] = locale === "ua" ? ["Відкрити", "Прибрати"] : ["Open", "Remove"];
      const calls = [];
      const dialog = { scrollTop: 29, close: () => calls.push("close") };
      const event = { currentTarget: { closest: () => sheet ? dialog : null } };
      const onOpen = (id, origin) => calls.push([id, origin.index, origin.sheetTop]);
      for (const [index, id] of ids.entries()) {
        store.commit({ selected: ids });
        const before = store.enquiry();
        const tree = Selection({ locale, selection: ids, suspended: false, onOpen });
        const list = find(tree, "ul")[Number(sheet)];
        const row = find(list, "li")[index];
        assert.equal(row.props.onClick, undefined);
        const [name, cross] = row.props.children;
        assert.equal(row.props.children.length, 2);
        for (const node of [name, cross]) {
          assert.equal(node.type, "button");
          assert.equal(node.props.type, "button");
          assert.equal(find(node.props.children, "button").length, 0);
        }
        assert.equal(name.props.children, names[id]);
        assert.equal(name.props["aria-label"], open + " " + names[id]);
        assert.equal(name.props["data-lab-remove"], undefined);
        assert.equal(cross.props["aria-label"], remove + " " + names[id]);
        assert.equal(cross.props["data-lab-remove"], id);
        name.props.onClick(event);
        const expected = sheet ? ["close", [id, index, 29]] : [[id, index, undefined]];
        assert.deepEqual(calls, expected);
        assert.equal(store.enquiry(), before);
        assert.equal(lab.takeLabEffect(locale, { pathname: "/" + locale, hash: "#contact" }), undefined);
        cross.props.onClick(event);
        assert.deepEqual(calls, expected);
        assert.deepEqual(store.enquiry().selected, ids.filter(other => other !== id));
        calls.length = 0;
      }
    });
  }
}
