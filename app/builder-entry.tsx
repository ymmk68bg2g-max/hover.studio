"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { saveBuilderDraft } from "./builder-contact";
import { prepareBuilderReturn } from "./scroll-restoration";
import { isServiceSlug, type ServiceLocale } from "./services";
import { UiArrow } from "./ui-arrow";
import styles from "./builder-entry.module.css";

export type Source = "menu" | "services" | "form";
export type Origin = { source: Source; suffix: string; service?: string };

const storageKey = "hover:builder:v1";
let launch: Origin | undefined;
let position: number | undefined;
let memory: unknown;

export function clearBuilderSession() {
  memory = undefined;
  launch = undefined;
  position = undefined;
  try { sessionStorage.removeItem(storageKey); } catch { /* Storage is optional. */ }
}

export function saveBuilderSession(snapshot: unknown) {
  memory = snapshot;
  try { sessionStorage.setItem(storageKey, JSON.stringify(snapshot)); } catch { /* Memory is enough for navigation. */ }
}

export function builderSession(): unknown {
  if (memory) return memory;
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  // A pasted link (or a new tab with a copied session) starts independently.
  if (navigation?.type !== "reload" && navigation?.type !== "back_forward") return;
  try { return JSON.parse(sessionStorage.getItem(storageKey) ?? "null"); } catch { return; }
}

export function takeLaunch() {
  const entry = launch;
  launch = undefined;
  return entry;
}

export function setReturnFocus(path: string, source: Source) {
  const selector = source === "menu" ? ".menu-toggle" : `[data-builder-entry="${source}"]`;
  prepareBuilderReturn(path, selector, position);
}

type EntryProps = {
  source: Source;
  locale: ServiceLocale;
  className?: string;
  label?: string;
  closeMenu?: () => void;
  children: ReactNode;
};

export function BuilderEntry({ locale, source, className, label, closeMenu, children }: EntryProps) {
  return (
    <Link
      href={`/${locale}/project-builder`} prefetch={false} scroll={false}
      data-builder-entry={source} className={className} aria-label={label}
      onNavigate={() => {
        closeMenu?.();
        saveBuilderDraft();
        clearBuilderSession();
        const service = new URLSearchParams(location.search).get("service");
        launch = { source, suffix: location.pathname.slice(3), service: isServiceSlug(service) ? service : undefined };
        const opener = document.querySelector(`[data-builder-entry="${source}"]`);
        position = source === "menu" ? window.scrollY : opener?.getBoundingClientRect().top;
        setReturnFocus(location.pathname, source);
      }}
    >{children}</Link>
  );
}

export function ServiceBuilderEntry({ locale }: { locale: ServiceLocale }) {
  const ua = locale === "ua";
  return (
    <BuilderEntry locale={locale} source="services" className={styles.services}
      label={ua ? "Допоможіть обрати тип сайту" : "Help me choose a website type"}>
      <span className={styles.question}>{ua ? "НЕ ЗНАЄТЕ, ЩО ОБРАТИ?" : "NOT SURE WHAT YOU NEED?"}</span>
      <strong>{ua ? "ПІДІБРАТИ САЙТ" : "HELP ME CHOOSE"}</strong>
      <UiArrow />
    </BuilderEntry>
  );
}

export function MenuBuilderEntry({ locale, closeMenu }: { locale: ServiceLocale; closeMenu: () => void }) {
  return (
    <BuilderEntry locale={locale} source="menu" className={styles.menu} closeMenu={closeMenu}>
      {locale === "ua" ? "Підібрати сайт" : "Choose a website type"} <UiArrow />
    </BuilderEntry>
  );
}
