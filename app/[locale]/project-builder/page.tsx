import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { localizedAlternates, socialMetadata } from "../../site-config";
import { LocaleSync } from "../../locale-sync";
import { ProjectBuilder } from "../../builder/project-builder";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return [{ locale: "ua" }, { locale: "en" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "ua" && locale !== "en") return { robots: { index: false, follow: false } };
  const title = locale === "ua"
    ? "Який сайт потрібен вашому бізнесу? | HOVER.STUDIO"
    : "What type of website do you need? | HOVER.STUDIO";
  const description = locale === "ua"
    ? "Дайте відповідь на чотири запитання й отримайте рекомендацію щодо формату, структури та вартості сайту."
    : "Answer four questions to explore a website format, structure and pricing for your business.";
  return {
    title, description,
    alternates: localizedAlternates(locale, "/project-builder"),
    ...socialMetadata({ locale, path: `/${locale}/project-builder`, title, description }),
  };
}

export default async function BuilderPage({ params }: Props) {
  const { locale } = await params;
  if (locale !== "ua" && locale !== "en") notFound();
  return <><LocaleSync locale={locale} /><ProjectBuilder locale={locale} /></>;
}
