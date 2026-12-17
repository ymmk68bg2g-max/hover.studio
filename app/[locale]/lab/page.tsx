import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LocaleSync } from "../../locale-sync";
import { localizedAlternates, socialMetadata } from "../../site-config";
import { SiteHeader } from "../../site-chrome";
import { Lab } from "../../lab/lab";
import styles from "../../lab/lab.module.css";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return [{ locale: "ua" }, { locale: "en" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== "ua" && locale !== "en") return { robots: { index: false, follow: false } };
  const title = locale === "ua"
    ? "HOVER LAB⁺ — Інтерактивні експерименти | HOVER.STUDIO"
    : "HOVER LAB⁺ — Interactive Experiments | HOVER.STUDIO";
  const description = locale === "ua"
    ? "Спробуйте шість інтерактивних експериментів HOVER LAB⁺. Керуйте типографікою, хвилями, паралаксом і презентацією продукту та оберіть ефекти для свого сайту."
    : "Explore six interactive experiments in HOVER LAB⁺. Try kinetic type, ripples, parallax and product storytelling, then choose effects for your website.";
  return {
    title, description,
    alternates: localizedAlternates(locale, "/lab"),
    ...socialMetadata({ locale, path: `/${locale}/lab`, title, description }),
  };
}

export default async function LabPage({ params }: Props) {
  const { locale } = await params;
  if (locale !== "ua" && locale !== "en") notFound();
  return (
    <div id="top" className={styles.page}>
      <LocaleSync locale={locale} />
      <SiteHeader locale={locale} pageKind="lab" languageHref={locale === "ua" ? "/en/lab" : "/ua/lab"} />
      <Lab locale={locale} />
    </div>
  );
}
