import type { MetadataRoute } from "next";
import { insightsSitemap } from "./insights/catalog";
import { projectSlugs } from "./projects";
import { serviceSlugs } from "./services";
import { siteUrl } from "./site-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const homes = ["en", "ua"].map((locale) => ({
    url: siteUrl(`/${locale}`),
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: locale === "en" ? 1 : 0.9,
    alternates: { languages: { en: siteUrl("/en"), "uk-UA": siteUrl("/ua") } },
  }));
  const cases = projectSlugs.flatMap((slug) => ["en", "ua"].map((locale) => ({
    url: siteUrl(`/${locale}/work/${slug}`),
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.8,
    alternates: {
      languages: {
        en: siteUrl(`/en/work/${slug}`),
        "uk-UA": siteUrl(`/ua/work/${slug}`),
      },
    },
  })));
  const services = serviceSlugs.flatMap((slug) => ["en", "ua"].map((locale) => ({
    url: siteUrl(`/${locale}/services/${slug}`),
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.85,
    alternates: {
      languages: {
        en: siteUrl(`/en/services/${slug}`),
        [slug === "chatbots" ? "uk" : "uk-UA"]: siteUrl(`/ua/services/${slug}`),
      },
    },
  })));
  const builders = ["en", "ua"].map(locale => ({
    url: siteUrl(`/${locale}/project-builder`),
    changeFrequency: "monthly" as const,
    priority: 0.8,
    alternates: { languages: { en: siteUrl("/en/project-builder"), "uk-UA": siteUrl("/ua/project-builder") } },
  }));
  const labs = ["en", "ua"].map(locale => ({
    url: siteUrl(`/${locale}/lab`),
    changeFrequency: "monthly" as const,
    priority: 0.8,
    alternates: { languages: { en: siteUrl("/en/lab"), "uk-UA": siteUrl("/ua/lab") } },
  }));
  return [...homes, ...services, ...cases, ...builders, ...labs, ...insightsSitemap()];
}
