import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InsightsFrame } from "../../insights/frame";
import { isLocale, locales, pageMeta } from "../../insights/catalog";

type Props = { params: Promise<{ locale: string }> };
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}
async function resolve({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return { locale };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await resolve(props);
  return pageMeta(locale);
}
export default async function Page(props: Props) {
  const current = await resolve(props);
  return <InsightsFrame {...current} />;
}
