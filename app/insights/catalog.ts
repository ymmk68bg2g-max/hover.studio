import type { Metadata, MetadataRoute } from "next";
import { localizedAlternates, SITE_NAME, siteUrl } from "../site-config";
import { posts } from "./registry";
import { searchCovers } from "./search-covers";

export type Locale = "ua" | "en";
export type Post = (typeof posts)[number];
export const locales: Locale[] = ["ua", "en"];
export const isLocale = (s: string): s is Locale => s === "ua" || s === "en";
export const postAt = (slug: string) => posts.find((p) => p.slug === slug);
export const pathFor = (locale: Locale, post?: Post) =>
  "/" + locale + "/insights" + (post ? "/" + post.slug : "");
export const asset = (file: string) => "/images/insights/" + file;
export const dictionary = {
  ua: {
    lang: "uk-UA",
    author: "Євгеній Полосенко",
    home: "Головна",
    journal: "Журнал",
    all: "Усі статті",
    seo: "HOVER INSIGHTS — журнал про сайти для бізнесу | HOVER",
    description:
      "Як обрати формат сайту, порівняти кошториси, підготувати редизайн і перевірити, чи потрібна анімація. Практичні статті студії HOVER для власників бізнесу.",
    lead: "Як обрати, спланувати й запустити сайт для бізнесу. Журнал студії HOVER.",
    read: "Читати статтю",
    more: "Ще в журналі",
    time: "хв читання",
    next: "Читати далі",
    changed: "Оновлено",
    choice: "Масштаб пропозиції",
    options: [
      [
        "Одна модель",
        "Лендинг із записом на демонстрацію",
        "Один шлях від знайомства з верстатом до заявки. Для характеристик і сервісу дайте прямі посилання на відповідні блоки.",
      ],
      [
        "Чотири моделі",
        "Огляд, 4 сторінки моделей і сервіс",
        "На оглядовій сторінці покупець порівнює моделі. З кожної сторінки можна надіслати посилання колезі або замовити демонстрацію.",
      ],
    ],
  },
  en: {
    lang: "en",
    author: "Yevheniy Polosenko",
    home: "Home",
    journal: "Insights",
    all: "All articles",
    seo: "HOVER INSIGHTS — a website journal for businesses | HOVER",
    description:
      "Practical articles for business owners choosing a website format, comparing quotes, planning a redesign or deciding when to use motion.",
    lead: "Our studio journal on choosing, designing and launching a website for your business.",
    read: "Read article",
    more: "More insights",
    time: "min read",
    next: "Read next",
    changed: "Updated",
    choice: "Product range",
    options: [
      [
        "One model",
        "A landing page with a demo request",
        "One journey from seeing the machine to requesting a demo. Link directly to the specifications and service sections.",
      ],
      [
        "Four models",
        "Overview, 4 model pages and a service page",
        "Buyers compare machines on the overview page. Individual pages let them send a link to a colleague or request a demo for a particular machine.",
      ],
    ],
  },
};

export function pageMeta(locale: Locale, post?: Post): Metadata {
  const t = dictionary[locale];
  const entry = post?.[locale];
  const title = entry?.seo ?? t.seo;
  const description = entry?.description ?? t.description;
  const url = siteUrl(pathFor(locale, post));
  const cover = (post?.slug ?? "insights") + "-share.jpg";
  const image = siteUrl(asset(post?.slug === "product-page-first-screen" ? cover + "?v=2" : cover));
  const imageAlt = entry?.imageAlt ?? "HOVER INSIGHTS";
  const languages = localizedAlternates(locale, "/insights" + (post ? "/" + post.slug : ""));
  return {
    title: { absolute: title },
    description,
    alternates: languages,
    ...(entry ? { authors: [{ name: t.author, url: siteUrl("/" + locale + "#founder") }] } : {}),
    openGraph: {
      url,
      title,
      description,
      siteName: SITE_NAME,
      locale: locale === "ua" ? "uk_UA" : "en_US",
      alternateLocale: locale === "ua" ? "en_US" : "uk_UA",
      images: [{ url: image, width: 1200, height: 630, alt: imageAlt }],
      ...(entry
        ? {
            type: "article" as const,
            section: entry.tag,
            authors: [siteUrl("/" + locale + "#founder")],
            ...(entry.published ? { publishedTime: entry.published } : {}),
            ...(entry.modified ? { modifiedTime: entry.modified } : {}),
          }
        : { type: "website" as const }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image, alt: imageAlt }],
    },
  };
}

export function graph(locale: Locale, post?: Post) {
  const t = dictionary[locale],
    url = siteUrl(pathFor(locale, post)),
    hub = siteUrl(pathFor(locale));
  const root = siteUrl("/" + locale),
    entry = post?.[locale];
  const publisher = { "@type": "Organization", name: SITE_NAME, url: siteUrl() };
  const hierarchy = [[t.home, root], ["HOVER INSIGHTS", hub], ...(entry ? [[entry.title, url]] : [])];
  const crumbs = {
    "@type": "BreadcrumbList",
    "@id": url + "#breadcrumb",
    itemListElement: hierarchy.map(([name, item], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item,
    })),
  };
  const schema =
    entry && post
      ? {
          "@type": "Article",
          "@id": url + "#article",
          mainEntityOfPage: { "@type": "WebPage", "@id": url },
          url,
          headline: entry.title,
          description: entry.description,
          articleSection: entry.tag,
          inLanguage: t.lang,
          image: searchCovers(post.slug).map(({ file }) => siteUrl(asset("search/" + file))),
          author: { "@type": "Person", name: t.author, url: root + "#founder" },
          publisher,
          isPartOf: { "@type": "CollectionPage", "@id": hub, name: "HOVER INSIGHTS" },
          ...(entry.published ? { datePublished: entry.published } : {}),
          ...(entry.modified ? { dateModified: entry.modified } : {}),
        }
      : {
          "@type": "CollectionPage",
          "@id": hub,
          url: hub,
          name: "HOVER INSIGHTS",
          inLanguage: t.lang,
          description: t.description,
          publisher,
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: posts.length,
            itemListElement: posts.map((p, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: p[locale].title,
              url: siteUrl(pathFor(locale, p)),
            })),
          },
        };
  return { "@context": "https://schema.org", "@graph": [schema, crumbs] };
}

export function insightsSitemap(): MetadataRoute.Sitemap {
  const nodes: (Post | undefined)[] = [undefined, ...posts];
  return nodes.flatMap((post) =>
    locales.map((locale) => {
      const stamp = post && (post[locale].modified || post[locale].published);
      return {
        url: siteUrl(pathFor(locale, post)),
        ...(stamp ? { lastModified: stamp } : {}),
        alternates: {
          languages: {
            "uk-UA": siteUrl(pathFor("ua", post)),
            en: siteUrl(pathFor("en", post)),
            "x-default": siteUrl(pathFor("en", post)),
          },
        },
      };
    }),
  );
}
