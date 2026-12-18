import { LocaleSync } from "../locale-sync";
import { SiteHeader } from "../site-chrome";
import { graph, pathFor, type Locale, type Post } from "./catalog";
import { Journal } from "./journal";
import "./journal.css";

export function InsightsFrame({ locale, post }: { locale: Locale; post?: Post }) {
  const other = locale === "ua" ? "en" : "ua";
  const schema = JSON.stringify(graph(locale, post)).replace(/</g, "\\u003c");
  return (
    <div id="top">
      <LocaleSync locale={locale} />
      <SiteHeader locale={locale} pageKind="insights" languageHref={pathFor(other, post)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema }} />
      <Journal locale={locale} post={post} />
    </div>
  );
}
