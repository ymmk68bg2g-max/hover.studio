import { UiArrow } from "../ui-arrow";
import { getIndustryLabels } from "./copy";
import { getScheme, type Answers, type Feature, type Locale, type Scheme } from "./model";
import s from "./structure.module.css";

const words = {
  ua: {
    title: "Ескіз сайту",
    result: "Можлива структура",
    note: "Це приклад для обговорення. Остаточну структуру визначимо разом.",
    home: "Головна",
    selected: "Обрано",
    none: "Без доповнень",
    task: { new: "Новий сайт", product: "Запуск продукту", redesign: "Редизайн", unsure: "Пошук ідеї" },
    features: {
      languages: "Мови", cms: "CMS", crm: "CRM", bot: "Telegram", motion: "Анімація",
      visuals: "Фото й відео", advice: "Консультація",
    },
    portfolio: ["Проєкти", "Сторінка роботи", "Автор", "Контакт"],
    corporate: ["Головна", "Напрями", "Аудиторії", "Рішення"],
    experience: ["Перше враження", "Історія бренду", "Дія"],
    redesign: ["Аналіз", "Що зберегти", "Що оновити"],
    consultation: ["Що пропонуєте?", "Для кого?", "Якої дії очікуєте?"],
  },
  en: {
    title: "Website sketch",
    result: "Suggested structure",
    note: "This is a starting point. We’ll decide on the final structure together.",
    home: "Home",
    selected: "Selected",
    none: "No extras",
    task: { new: "New website", product: "Product launch", redesign: "Redesign", unsure: "Exploring ideas" },
    features: {
      languages: "Languages", cms: "CMS", crm: "CRM", bot: "Telegram", motion: "Animation",
      visuals: "Images or video", advice: "Advice",
    },
    portfolio: ["Projects", "Project detail", "About", "Contact"],
    corporate: ["Home", "Business areas", "Audiences", "Solutions"],
    experience: ["First impression", "Brand story", "Action"],
    redesign: ["Review", "What to keep", "What to update"],
    consultation: ["What do you offer?", "Who is it for?", "What should they do?"],
  },
} as const;

type Art = "outline" | "new" | "product" | "redesign" | "unsure" | "tiles" | "team" | "action" | "scene" | "story" | "review";

function Orbit() {
  return (
    <g transform="translate(143 50) rotate(32)">
      <circle r="34" fill="var(--active)" />
      <g stroke="currentColor" strokeWidth=".95" fill="none">
        {[34, 31, 24, 14, 4].map(r => <ellipse key={r} rx={r} ry="34" />)}
        <path d="M-34 0h68" />
      </g>
    </g>
  );
}

/** Small composition studies, drawn in the same coordinate system as the cover. */
function Artwork({ kind }: { kind: Art }) {
  switch (kind) {
    case "outline":
      return (
        <>
          <path d="M0 50h192M96 0v100" stroke="var(--grey)" strokeWidth=".5" strokeDasharray="2 3" />
          <circle cx="96" cy="50" r="27" stroke="var(--line)" fill="none" />
          <circle cx="96" cy="50" r="7" fill="var(--active)" />
        </>
      );
    case "action":
      return (
        <>
          <path d="M15 21h70v9H15zm0 20h62v3H15zm0 10h70v3H15z" />
          <path fill="var(--active)" d="M107 15h70v70h-70z" />
          <path d="m124 68 36-36m-29 0h29v29" stroke="currentColor" strokeWidth="6" fill="none" />
        </>
      );
    case "tiles":
    case "team":
      return (
        <>
          {[14, 72, 130].map(x => (
            <g key={x} transform={`translate(${x} 15)`}>
              {kind === "tiles" ? (
                <path fill={x === 72 ? "var(--active)" : "var(--line)"} d="M0 0h48v48H0z" />
              ) : (
                <circle cx="24" cy="24" r="24" fill={x === 72 ? "currentColor" : "var(--line)"} />
              )}
              <path d="M0 57h39v4H0zm0 9h24v2H0z" />
            </g>
          ))}
        </>
      );
    case "scene":
    case "story":
      return (
        <>
          <path d="M0 0h192v100H0z" />
          <g transform={kind === "scene" ? "translate(-47)" : "translate(-47) translate(143 50) scale(1.85) translate(-143 -50)"}>
            <Orbit />
          </g>
          {kind === "story" && <path d="M23 40h134v8H23zm0 14h86v8H23z" fill="var(--paper)" />}
        </>
      );
    case "review":
      return (
        <>
          <path d="M13 16h107v66H13z" fill="var(--line)" />
          <path d="M23 30h45v6H23zm0 11h29v6H23zm0 18h55v2H23z" />
          <circle cx="125" cy="40" r="29" fill="var(--paper)" stroke="currentColor" strokeWidth="3" />
          <path d="m146 61 25 25" stroke="currentColor" strokeWidth="6" />
          <path d="M106 40h38m-19-19v38" stroke="var(--active)" strokeWidth="2" />
        </>
      );
    default:
      return (
        <>
          <path d="M14 20h77v9H14zm0 13h56v9H14z" />
          <path d="M14 53h64v2H14zm0 6h50v2H14z" fill="var(--grey)" />
          <path d="M14 73h39v11H14z" fill="var(--active)" />
          {kind === "product" ? (
            <g stroke="currentColor" strokeWidth="1.1">
              <path d="m143 12 32 18v39l-32 19-32-19V30Z" fill="var(--active)" />
              <path d="m143 50 32-20v39l-32 19Z" />
              <path d="m111 30 32 20" />
            </g>
          ) : kind === "unsure" ? (
            <g fill="none" stroke="currentColor">
              <circle cx="133" cy="40" r="25" strokeDasharray="3 3" />
              <path d="M128 36h48v48h-48z" stroke="var(--active)" />
            </g>
          ) : <Orbit />}
          {kind === "redesign" && (
            <>
              <path d="M144 8h40v84h-40z" fill="var(--paper)" />
              <path d="M143 16a34 34 0 0 1 0 68" stroke="var(--grey)" fill="none" strokeDasharray="3 2" />
              <path d="M143 0v100" stroke="currentColor" />
            </>
          )}
        </>
      );
  }
}

function Page({ kind }: { kind: Art | readonly Art[] }) {
  const sections = typeof kind === "string" ? [kind] : kind;
  return (
    <div className={s.page}>
      <svg viewBox="0 0 192 18" className={s.chrome}>
        <circle cx="9" cy="9" r="2" />
        <path d="M16 8h12v2H16zm156-1h12v1h-12zm0 3h12v1h-12z" />
      </svg>
      {sections.map(art => (
        <svg key={art} viewBox="0 0 192 100" className={s.artwork}>
          <Artwork kind={art} />
        </svg>
      ))}
    </div>
  );
}

type Sections = readonly string[];

/** The labels stay outside SVG so they wrap naturally, also at text zoom. */
function SiteMap({ scheme, labels, cover }: { scheme: Scheme; labels: Sections; cover: Art }) {
  const corporate = scheme === "corporate";
  const illustrations: Art[] = corporate ? ["tiles", "team", "product", "action"] : [scheme === "portfolio" ? "new" : "tiles", "team", "action"];
  return (
    <div className={s.map} data-tiered={corporate}>
      <div className={s.root}>
        <Page kind={scheme === "portfolio" ? "tiles" : cover} />
        <span>{labels[0]}</span>
      </div>
      <div className={s.children}>
        {illustrations.map((art, index) => (
          <div key={art} className={s.child}>
            <Page kind={art} />
            <span>{labels[index + 1]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const sequences = {
  redesign: ["review", "redesign", "new"],
  experience: ["scene", "story", "action"],
  consultation: ["product", "team", "action"],
} as const;

function Sequence({ scheme, labels, cover }: { scheme: "landing" | keyof typeof sequences; labels: Sections; cover: Art }) {
  const landing = scheme === "landing";
  return (
    <div className={s.sequence} data-sheet={landing}>
      {landing
        ? <Page kind={[cover, "tiles", "action"]} />
        : <div className={s.scenes}>{sequences[scheme].map(kind => <Page key={kind} kind={kind} />)}</div>}
      <div className={s.stops}>
        {labels.map(label => <span key={label}>{label}</span>)}
      </div>
    </div>
  );
}

type Props = { locale: Locale; answers: Answers; step: number };

export function Structure({ locale, answers, step }: Props) {
  const t = words[locale];
  const result = step === 5;
  const scheme = step >= 3 ? getScheme(answers) : undefined;
  const industry = answers.industry && step >= 2 ? getIndustryLabels(locale, answers.industry) : undefined;
  const cover = answers.task === "product" ? "product" : "new";
  const features = step === 4 ? answers.features.filter((key): key is Exclude<Feature, "none"> => key !== "none") : [];
  const heading = result ? t.result : t.title;
  const sketch = answers.task ? t.task[answers.task] : t.title;
  const sections = industry ?? getIndustryLabels(locale, "other");
  const labels = scheme === "business" ? [t.home, ...sections]
    : scheme === "corporate" ? [...t.corporate, sections[2]]
    : scheme === "landing" ? sections
    : scheme ? t[scheme]
    : industry ?? [sketch];

  return (
    <figure className={s.figure} data-result={result} data-scheme={scheme}>
      <figcaption className={s.heading}>
        {heading}
        <span aria-hidden="true">H<UiArrow /></span>
      </figcaption>
      <div className={s.canvas} role="img" aria-label={[...labels, ...features.map(key => t.features[key])].join(". ")}>
        <div className={s.drawing} aria-hidden="true">
          {!scheme ? (
            <div className={s.sketch} data-blank={!answers.task}>
              <Page kind={answers.task ?? "outline"} />
              {industry && (
                <div className={s.labels}>
                  {industry.map(label => <span key={label}>{label}</span>)}
                </div>
              )}
            </div>
          ) : scheme === "business" || scheme === "portfolio" || scheme === "corporate" ? (
            <SiteMap scheme={scheme} labels={labels} cover={cover} />
          ) : (
            <Sequence scheme={scheme} labels={labels} cover={cover} />
          )}
        </div>
        {step === 4 && (
          <div className={s.tags} aria-hidden="true">
            {features.map(key => <span key={key}>{t.features[key]}</span>)}
          </div>
        )}
        {!result && (
          <div className={s.strip} aria-hidden="true">
            <Page kind={answers.task ?? "outline"} />
            <i />
            {step === 4 && answers.features.length ? (
              <div className={s.tally}>
                {features.map(key => <b key={key} />)}
                <span>{features.length ? `${t.selected} ${features.length}` : t.none}</span>
              </div>
            ) : (
              <div className={s.stripLabels}>
                {labels.map(label => <span key={label}>{label}</span>)}
              </div>
            )}
          </div>
        )}
      </div>
      {result && <p className={s.note}>{t.note}</p>}
    </figure>
  );
}
