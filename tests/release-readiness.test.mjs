import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";
import { request as localRequest } from "./helpers/next-server.mjs";

const productionOrigin = "https://byhover.studio";
const previewOrigin = "https://preview.example.test";
const locales = ["ua", "en"];
const insightSlugs = [
  "how-many-pages", "compare-website-quotes", "website-redesign-checklist",
  "product-page-first-screen", "website-cost-ukraine", "signs-your-website-is-outdated",
  "when-website-animation-helps",
];
const serviceSlugs = ["landing-pages", "business-websites", "corporate-websites", "digital-experience", "website-care", "chatbots"];
const projectImages = {
  solarcity: "/previews/solarcity-corporate.png",
  roland: "/previews/roland-dental.webp",
  solarfamily: "/previews/solarfamily-published.webp",
  yevai: "/previews/yevai-real.jpg",
  "ai-commercial-blueprint": "/previews/ai-commercial-blueprint-cover.png",
};
const routes = locales.flatMap(locale => [
  { path: `/${locale}`, locale, suffix: "", kind: "home" },
  { path: `/${locale}/project-builder`, locale, suffix: "/project-builder", kind: "builder" },
  { path: `/${locale}/lab`, locale, suffix: "/lab", kind: "lab" },
  { path: `/${locale}/insights`, locale, suffix: "/insights", kind: "insights", image: "/images/insights/insights-share.jpg" },
  ...insightSlugs.map(slug => ({
    path: `/${locale}/insights/${slug}`, locale, suffix: `/insights/${slug}`, kind: "article",
    image: `/images/insights/${slug}-share.jpg${slug === "product-page-first-screen" ? "?v=2" : ""}`,
  })),
  ...serviceSlugs.map(slug => ({
    path: `/${locale}/services/${slug}`, locale, suffix: `/services/${slug}`, kind: "service",
    image: slug === "chatbots" ? `/images/chatbots-share-${locale}.png` : undefined,
  })),
  ...Object.keys(projectImages).map(slug => ({ path: `/${locale}/work/${slug}`, locale, suffix: `/work/${slug}`, kind: "case", image: projectImages[slug] })),
  { path: `/${locale}/privacy`, locale, suffix: "/privacy", kind: "privacy" },
]);

async function request(path, { origin = productionOrigin, headers = {} } = {}) {
  const response = await localRequest(path, { headers: { host: new URL(origin).host, ...headers } });
  const html = await response.text();
  const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  return { response, body, html };
}

function attributes(tag) {
  return Object.fromEntries(Array.from(tag.matchAll(/([\w:-]+)="([^"]*)"/g), match => [match[1].toLowerCase(), match[2]]));
}

function tags(body, name) {
  return Array.from(body.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi")), match => attributes(match[0]));
}

function meta(body, name) {
  return tags(body, "meta").find(tag => tag.name === name || tag.property === name)?.content;
}

test("all production routes render explicit document language, approved canonicals and reciprocal language pairs", async () => {
  assert.equal(routes.length, 46);
  for (const route of routes) {
    const other = route.locale === "ua" ? "en" : "ua";
    const { response, body } = await request(route.path, { headers: {
      cookie: `hover_locale=${other}`,
      "accept-language": other === "ua" ? "uk-UA" : "en",
      "cf-ipcountry": other === "ua" ? "UA" : "US",
    } });
    assert.equal(response.status, 200, route.path);
    assert.match(body, new RegExp(`<html\\b[^>]*lang="${route.locale === "ua" ? "uk" : "en"}"`), `${route.path}: explicit route overrides preference and country`);
    assert.equal((body.match(/<h1\b/g) ?? []).length, 1, `${route.path}: one meaningful page heading`);
    assert.match(body, /<title>[^<]+<\/title>/, route.path);
    const links = tags(body, "link");
    assert.equal(links.find(tag => tag.rel === "canonical")?.href, productionOrigin + route.path, `${route.path}: approved canonical`);
    const ukrainian = route.suffix === "/services/chatbots" ? "uk" : "uk-UA";
    const alternates = [["en", "/en"], [ukrainian, "/ua"]];
    if (route.kind !== "privacy") alternates.push(["x-default", "/en"]);
    for (const [language, prefix] of alternates) {
      assert.equal(links.find(tag => tag.rel === "alternate" && tag.hreflang === language)?.href, productionOrigin + prefix + route.suffix, `${route.path}: reciprocal ${language}`);
    }
    assert.equal(meta(body, "robots"), route.kind === "privacy" ? "noindex, nofollow" : "index, follow", `${route.path}: intentional index policy`);
    assert.equal(response.headers.get("x-robots-tag"), null, `${route.path}: production is not accidentally blocked by preview policy`);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff", route.path);
    assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin", route.path);
  }
});

test("indexable pages expose localized social metadata with existing approved images", async () => {
  for (const route of routes.filter(route => route.kind !== "privacy")) {
    const { body } = await request(route.path);
    const title = body.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.equal(meta(body, "og:url"), productionOrigin + route.path, route.path);
    assert.equal(meta(body, "og:title"), title, `${route.path}: social title follows the page`);
    assert.equal(meta(body, "og:locale"), route.locale === "ua" ? "uk_UA" : "en_US", route.path);
    assert.ok(meta(body, "og:description")?.length > 20, `${route.path}: meaningful description`);
    const expectedImage = route.image ?? "/images/hover-wordmark.png";
    assert.equal(meta(body, "og:image"), productionOrigin + expectedImage, route.path);
    assert.equal(meta(body, "twitter:image"), productionOrigin + expectedImage, route.path);
    if (!route.image) {
      const alt = route.locale === "ua" ? "Логотип HOVER.STUDIO" : "HOVER.STUDIO logo";
      assert.equal(meta(body, "og:image:type"), "image/png", route.path);
      assert.equal(meta(body, "og:image:width"), "1200", route.path);
      assert.equal(meta(body, "og:image:height"), "1200", route.path);
      assert.equal(meta(body, "og:image:alt"), alt, route.path);
      assert.equal(meta(body, "twitter:image:alt"), alt, route.path);
      assert.equal(meta(body, "twitter:card"), "summary", route.path);
    }
    await access(new URL(`../public${expectedImage}`, import.meta.url));
  }
});

test("the shared HOVER wordmark is a square, opaque PNG for messenger thumbnails", async () => {
  const image = await localRequest("/images/hover-wordmark.png");
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/png");
  const { width, height, hasAlpha } = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
  assert.deepEqual([width, height, hasAlpha], [1200, 1200, false]);
});

test("Insights has unique localized snippets and crawlable Article artwork without extra reader downloads", async () => {
  const titles = new Set();
  const descriptions = new Set();
  const formats = [["16x9", 1440, 810], ["4x3", 1200, 900], ["1x1", 1200, 1200]];
  for (const slug of insightSlugs) {
    const paths = formats.map(([ratio]) => `/images/insights/search/${slug}-${ratio}.webp`);
    for (const locale of locales) {
      const path = `/${locale}/insights/${slug}`;
      const { html, body } = await request(path);
      const title = meta(body, "og:title");
      const description = meta(body, "description");
      assert.ok(title && !titles.has(title), path);
      assert.ok(description && !descriptions.has(description), path);
      titles.add(title);
      descriptions.add(description);
      assert.match(meta(body, "googlebot"), /max-image-preview:large/, path);
      const preview = await request(path, { origin: previewOrigin });
      assert.equal(meta(preview.body, "robots"), "noindex, nofollow", path);
      assert.doesNotMatch(meta(preview.body, "googlebot") ?? "", /max-image-preview:large/, path);
      const schema = Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
        match => JSON.parse(match[1])).flatMap(graph => graph["@graph"] ?? [graph]);
      const article = schema.find(item => item["@type"] === "Article");
      assert.deepEqual(article?.image, paths.map(src => productionOrigin + src), path);
      assert.doesNotMatch(body, /\/images\/insights\/search\//, path);
    }
    for (const [i, src] of paths.entries()) {
      const image = await localRequest(src, { headers: { host: new URL(productionOrigin).host } });
      assert.equal(image.status, 200, src);
      assert.equal(image.headers.get("content-type"), "image/webp", src);
      const { width, height, hasAlpha } = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
      assert.deepEqual([width, height], formats[i].slice(1), src);
      if (slug === "product-page-first-screen") assert.equal(hasAlpha, false, src);
    }
  }
});

test("preview requests remain noindex while retaining production canonical and social URLs", async () => {
  for (const path of ["/ua", "/en", "/ua/lab", "/en/lab", "/ua/insights", "/en/insights/how-many-pages", "/ua/project-builder", "/en/project-builder", "/ua/services/landing-pages", "/en/work/solarcity", "/ua/privacy"]) {
    const { response, body } = await request(path, { origin: previewOrigin });
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow", path);
    assert.equal(meta(body, "robots"), "noindex, nofollow", path);
    assert.equal(tags(body, "link").find(tag => tag.rel === "canonical")?.href, productionOrigin + path, path);
    if (!path.endsWith("/privacy")) assert.equal(meta(body, "og:url"), productionOrigin + path, path);
  }
});

test("robots varies by actual host and sitemap lists all current public routes without the archived Blueprint case", async () => {
  const production = await request("/robots.txt");
  const preview = await request("/robots.txt", { origin: previewOrigin });
  assert.equal(production.response.status, 200);
  assert.match(production.body, /User-Agent: \*/i);
  assert.match(production.body, /Allow: \/(?:\r?\n|$)/);
  assert.doesNotMatch(production.body, /Disallow: \//);
  assert.match(preview.body, /Disallow: \/(?:\r?\n|$)/);
  for (const result of [production, preview]) assert.ok(result.body.includes(`Sitemap: ${productionOrigin}/sitemap.xml`));
  for (const origin of [productionOrigin, previewOrigin]) {
    const { response, body } = await request("/sitemap.xml", { origin });
    assert.equal(response.status, 200);
    const urls = Array.from(body.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
    const expected = routes.filter(route => route.kind !== "privacy" && route.suffix !== "/work/ai-commercial-blueprint").map(route => productionOrigin + route.path);
    assert.equal(urls.length, 42);
    assert.deepEqual([...urls].sort(), expected.sort());
    assert.doesNotMatch(body, /preview\.example|\.vercel\.app|\/privacy|ai-commercial-blueprint/);
  }
});

test("unknown pages and missing assets stay 404 with noindex, while www redirects preserve path and query", async () => {
  for (const path of ["/ua/not-a-real-page", "/en/not-a-real-page", "/fr", "/ua/work/unknown", "/en/services/unknown", "/ua/insights/unknown", "/en/insights/unknown", "/no/such/path", "/assets/prelaunch-does-not-exist.png"]) {
    const { response, body, html } = await request(path);
    assert.equal(response.status, 404, path);
    // Next streams the localized fallback and puts the indexing policy in the document head.
    const policies = tags(body, "meta").filter(tag => tag.name === "robots").map(tag => tag.content);
    assert.ok(policies.includes("noindex, nofollow"), path);
    assert.ok(policies.every(value => value.split(/,\s*/).includes("noindex")), path);
    const locale = path.startsWith("/ua/") ? "ua" : "en";
    assert.ok(html.replaceAll('\\"', '"').includes(`"fallbackLocale":"${locale}"`), `${path}: localized recovery content`);
    assert.doesNotMatch(body, /class="hero-title"|data-scroll-region="work"/, `${path}: no successful homepage fallback`);
  }
  const { response } = await request("/ua/work/solarcity?ref=prelaunch%20check", { origin: "https://www.byhover.studio" });
  assert.equal(response.status, 308);
  const redirect = new URL(response.headers.get("location"));
  assert.equal(redirect.origin, productionOrigin);
  assert.equal(redirect.pathname, "/ua/work/solarcity");
  // URLSearchParams may encode the space as either "+" or "%20".
  assert.deepEqual([...redirect.searchParams], [["ref", "prelaunch check"]]);
});

test("root locale selection preserves saved choice and explicit routes do not redirect with conflicting preferences", async () => {
  for (const [headers, expected] of [
    [{}, "en"],
    [{ "accept-language": "uk-UA,uk;q=0.9" }, "ua"],
    [{ "accept-language": "en", "cf-ipcountry": "UA" }, "ua"],
    [{ cookie: "hover_locale=en", "accept-language": "uk", "cf-ipcountry": "UA" }, "en"],
    [{ cookie: "hover_locale=ua", "accept-language": "en", "cf-ipcountry": "US" }, "ua"],
  ]) {
    const { response } = await request("/", { headers });
    assert.equal(response.status, 307);
    assert.equal(new URL(response.headers.get("location"), productionOrigin).href, `${productionOrigin}/${expected}`);
  }
});
