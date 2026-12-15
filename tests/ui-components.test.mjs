import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const modules = new Map();
const compilerOptions = {
  module: ts.ModuleKind.CommonJS,
  target: ts.ScriptTarget.ES2022,
  jsx: ts.JsxEmit.ReactJSX,
  esModuleInterop: true,
};

// Render the real catalog components using the same TypeScript compiler as
// the other component tests. Resolve the site's @/ alias for nested imports.
function loadModule(name) {
  if (!name.startsWith("@/")) return require(name);
  if (modules.has(name)) return modules.get(name);
  const base = path.join(root, name.slice(2));
  const fileName = ts.sys.fileExists(base + ".tsx") ? base + ".tsx" : base + ".ts";
  const { outputText } = ts.transpileModule(readFileSync(fileName, "utf8"), { compilerOptions, fileName });
  const exports = {};
  modules.set(name, exports);
  vm.runInNewContext(outputText, { exports, require: loadModule }, { filename: fileName });
  return exports;
}

async function readCssTree(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const contents = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        return readCssTree(entryPath);
      }
      return entry.name.endsWith(".css") ? readFile(entryPath, "utf8") : "";
    }),
  );
  return contents.join("\n");
}

test("emits the catalog's animation and scrolling utilities", async () => {
  const productionCss = await readCssTree(path.join(root, ".next", "static"));
  assert.match(productionCss, /--tw-enter-opacity/);
  assert.match(productionCss, /prefers-reduced-motion:\s*reduce/);

  // Tailwind omits unused utilities from the site build. Request the actual
  // installed catalog classes and native arbitrary properties explicitly, so
  // this contract tests their compilation without forcing unused CSS to ship.
  const fixture = '@import "tailwindcss";\n@import "tw-animate-css";\n@import "./vendor/shadcn-tailwind-4.13.0.css";\n@source inline("animate-in no-scrollbar scroll-fade shimmer [scrollbar-width:thin] [scrollbar-gutter:stable]");';
  const { css } = await postcss([tailwind({ base: root })]).process(fixture, {
    from: path.join(root, "catalog-contract.css"),
  });

  assert.match(css, /--tw-enter-opacity/);
  assert.match(css, /scrollbar-width:\s*thin/);
  assert.match(css, /scrollbar-width:\s*none/);
  assert.match(css, /scrollbar-gutter:\s*stable/);
  assert.match(css, /scroll-fade-reveal-b/);
  assert.match(css, /mask-image:/);
  assert.match(css, /tw-shimmer/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test("forwards progress semantics to the primitive", () => {
  const { Progress } = loadModule("@/components/ui/progress");
  const html = renderToStaticMarkup(React.createElement(Progress, { value: 37 }));

  assert.match(html, /aria-valuenow="37"/);
  assert.match(html, /aria-valuetext="37%"/);
  assert.match(html, /data-state="loading"/);
});

test("emits chart themes for the starter's media dark mode", () => {
  const { ChartStyle } = loadModule("@/components/ui/chart");
  const html = renderToStaticMarkup(
    React.createElement(ChartStyle, {
      id: "contract",
      config: {
        latency: { theme: { light: "#ffffff", dark: "#000000" } },
      },
    }),
  );

  assert.match(html, /\[data-chart=contract\]/);
  assert.match(html, /@media \(prefers-color-scheme: dark\)/);
  assert.doesNotMatch(html, /\.dark/);
});

test("renders sidebar skeletons deterministically", () => {
  const { SidebarMenuSkeleton } = loadModule("@/components/ui/sidebar");
  const first = renderToStaticMarkup(React.createElement(SidebarMenuSkeleton));
  const second = renderToStaticMarkup(React.createElement(SidebarMenuSkeleton));

  assert.equal(first, second);
  assert.match(first, /--skeleton-width:70%/);
});
