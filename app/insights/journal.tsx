/* eslint-disable @next/next/no-img-element -- Local, pre-encoded covers also used by the offline reader. */
import { NavigationLink } from "../site-chrome";
import { Fragment, type ReactNode } from "react";
import { asset, dictionary, pathFor, postAt, type Locale, type Post } from "./catalog";
import { posts } from "./registry";
import { Progress } from "./progress";

type Props = { locale: Locale };
type ArticleProps = Props & { post: Post };

function Arrow() {
  return (
    <svg className="hvi-arr" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 19 19 5M5 5h14v14" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
function Cover({ post, placement = "tile", locale }: ArticleProps & { placement?: "tile" | "featured" | "article" }) {
  const gear = post.slug === "product-page-first-screen";
  const priority = placement !== "tile";
  const loading = priority ? "eager" : "lazy";
  // Cards already have a descriptive link title. Describe the artwork in the article.
  const description = placement === "article" ? post[locale].imageAlt : "";
  return (
    <figure className={"hvi-art" + (gear ? " hvi-gear" : "")} aria-hidden={!description}>
      <img
        src={asset(gear ? "control.webp?v=2" : post.slug + ".webp")}
        width="1476"
        height="900"
        alt={description}
        loading={loading}
        fetchPriority={priority ? "high" : "auto"}
      />
      {gear && (
        <div className="hvi-model">
          <img src={asset("wire.webp")} alt="" width="1476" height="900" loading={loading} />
        </div>
      )}
    </figure>
  );
}
function Meta({ locale, post }: ArticleProps) {
  const t = dictionary[locale],
    copy = post[locale];
  const words =
    [copy.lead, ...copy.body]
      .join(" ")
      .replace(/\]\(.*?\)|@compare/g, "")
      .match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length || 1;
  const minutes = Math.max(1, Math.round(words / (locale === "ua" ? 165 : 195)));
  return (
    <div className="hvi-meta">
      <b aria-hidden />
      {copy.tag}
      <i aria-hidden />
      {minutes} {t.time}
    </div>
  );
}
function Choices({ locale }: Props) {
  const t = dictionary[locale];
  return (
    <fieldset className="hvi-checkpoint" aria-label={t.choice}>
      <div className="hvi-tabRow">
        {t.options.map(([label], i) => (
          <label key={label}>
            <input type="radio" name="range" defaultChecked={!i} aria-controls={"option-" + i} value={i} />
            <span>{label}</span>
          </label>
        ))}
      </div>
      <div aria-live="polite">
        {t.options.map(([, name, text], i) => (
          <div id={"option-" + i} key={name} className="hvi-answer">
            <strong>{name}</strong>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
function localPath(locale: Locale, path: string) {
  if (/^\/(ua|en)(#|\/|$)/.test(path)) return path;
  if (!/^([#]|\/[a-z])/.test(path)) throw new Error("Unsupported Insights path " + path);
  return "/" + locale + path;
}

// Copy is plain text. Only inline links, tables, headings, quotes, lists and the predefined comparison are enabled.
function inline(text: string, locale: Locale) {
  return text.split(/(\[[^\]]+\]\([^)]+\))/g).map((s, i) => {
    const m = s.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!m) return s;
    const [, label, path] = m;
    if (/^https:\/\//.test(path))
      return (
        <a key={i} href={path}>
          {label}
        </a>
      );
    return (
      <NavigationLink client key={i} href={localPath(locale, path)}>
        {label}
      </NavigationLink>
    );
  });
}
function Prose({ post, locale }: ArticleProps) {
  const lines = post[locale].body,
    result: ReactNode[] = [];
  for (let i = 0; i < lines.length; ) {
    const key = i,
      s = lines[i];
    if (s.startsWith("|")) {
      const rows: string[][] = [];
      while (lines[i]?.startsWith("|")) rows.push(lines[i++].slice(1, -1).split("|"));
      const [header, ...items] = rows;
      result.push(
        <table key={key} className="hvi-table">
          <thead>
            <tr>
              {header.map((h) => (
                <th scope="col" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map(([subject, ...rest]) => (
              <tr key={subject}>
                <th scope="row">{subject}</th>
                {rest.map((x, j) => (
                  <td key={j}>
                    {header.length > 2 && (
                      <span className="hvi-cell-title" aria-hidden>
                        {header[j + 1]}
                      </span>
                    )}
                    {inline(x, locale)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>,
      );
    } else if (s.startsWith("- ")) {
      const rows: string[] = [];
      while (lines[i]?.startsWith("- ")) rows.push(lines[i++].slice(2));
      result.push(
        <ul key={key}>
          {rows.map((x) => (
            <li key={x}>{inline(x, locale)}</li>
          ))}
        </ul>,
      );
    } else {
      result.push(
        s === "@compare" ? (
          <Choices key={key} locale={locale} />
        ) : s.startsWith("## ") ? (
          <h2 key={key}>{s.slice(3)}</h2>
        ) : s.startsWith("> ") ? (
          <blockquote key={key}>{inline(s.slice(2), locale)}</blockquote>
        ) : (
          <p key={key}>{inline(s, locale)}</p>
        ),
      );
      i++;
    }
  }
  return <div className="hvi-prose">{result}</div>;
}
function Contents({ locale }: Props) {
  const t = dictionary[locale],
    first = posts[0],
    lead = first[locale];
  return (
    <>
      <div className="hvi-mast">
        <h1>
          HOVER INSIGHTS
          <i aria-hidden />
        </h1>
        <p>{t.lead}</p>
      </div>
      <NavigationLink client href={pathFor(locale, first)} className="hvi-featured">
        <Cover locale={locale} post={first} placement="featured" />
        <div className="hvi-textSide">
          <Meta locale={locale} post={first} />
          <div>
            <h2>{lead.title}</h2>
            <p>{lead.lead}</p>
          </div>
          <span className="hvi-read">
            {t.read}
            <Arrow />
          </span>
        </div>
      </NavigationLink>
      <div className="hvi-sectionCap">
        <b aria-hidden />
        {t.more}
      </div>
      <div className="hvi-grid">
        {posts.slice(1).map((post) => (
          <NavigationLink client key={post.slug} href={pathFor(locale, post)} className="hvi-tile">
            <Cover locale={locale} post={post} />
            <Meta locale={locale} post={post} />
            <div className="hvi-row">
              <h2>{post[locale].title}</h2>
              <Arrow />
            </div>
          </NavigationLink>
        ))}
      </div>
    </>
  );
}
function Dates({ locale, post }: ArticleProps) {
  const p = post[locale],
    t = dictionary[locale];
  const format = (s: string) =>
    new Intl.DateTimeFormat(t.lang, { dateStyle: "long", timeZone: "Europe/Kyiv" }).format(new Date(s));
  return (
    <>
      {[p.published, p.modified].map((date, i) =>
        date ? (
          <Fragment key={i}>
            {" "}
            · {i ? t.changed + " " : ""}
            <time dateTime={date}>{format(date)}</time>
          </Fragment>
        ) : null,
      )}
    </>
  );
}
function Story({ post, locale }: ArticleProps) {
  const t = dictionary[locale],
    p = post[locale];
  return (
    <>
      <Progress slug={post.slug} />
      <div className="hvi-crumbs hvi-mono">
        <NavigationLink client href={"/" + locale} className="hvi-home">
          {t.home}
        </NavigationLink>
        <span aria-hidden>/</span>
        <NavigationLink client href={pathFor(locale)} className="hvi-back">
          <Arrow />
          {t.all}
        </NavigationLink>
      </div>
      <article>
        <div className="hvi-articleTop">
          <div>
            <Meta post={post} locale={locale} />
            <h1>{p.title}</h1>
            <p>{p.lead}</p>
            <div className="hvi-by hvi-mono">
              <NavigationLink client href={"/" + locale + "#founder"} rel="author">
                {t.author}
              </NavigationLink>{" "}
              ／ HOVER.STUDIO
              <Dates post={post} locale={locale} />
            </div>
          </div>
          <Cover locale={locale} post={post} placement="article" />
        </div>
        <div className="hvi-reading">
          <Prose locale={locale} post={post} />
          <NavigationLink client href={localPath(locale, post.url)} className="hvi-action">
            {p.cta}
            <Arrow />
          </NavigationLink>
        </div>
      </article>
      <aside className="hvi-reading hvi-related" aria-label={t.next}>
        <div className="hvi-mono">{t.next}</div>
        {post.related.map((slug) => {
          const other = postAt(slug);
          if (!other) throw new Error("Unknown related article " + slug);
          return (
            <NavigationLink client href={pathFor(locale, other)} key={slug} className="hvi-more">
              <strong>{other[locale].title}</strong>
              <Arrow />
            </NavigationLink>
          );
        })}
      </aside>
    </>
  );
}
export function Journal({ locale, post }: Props & { post?: Post }) {
  return (
    <main id="main" className="hvi-page" data-floating-contact-blocker>
      {post ? <Story post={post} locale={locale} /> : <Contents locale={locale} />}
    </main>
  );
}
