import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InsightsFrame } from "../../../insights/frame";
import { isLocale, locales, pageMeta, postAt } from "../../../insights/catalog";
import { posts } from "../../../insights/registry";
import { getRequestIndexing } from "../../../request-locale";

type Props = { params: Promise<{ locale: string; slug: string }> };
export function generateStaticParams() {
  return locales.flatMap((locale) => posts.map(({ slug }) => ({ locale, slug })));
}
async function resolve({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const post = postAt(slug);
  if (!post) notFound();
  return { locale, post };
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, post } = await resolve(props);
  const metadata = pageMeta(locale, post);
  const robots = await getRequestIndexing();
  if (!robots.index) return metadata;
  return {
    ...metadata,
    robots: { ...robots, googleBot: { "max-image-preview": "large" } },
  };
}
export default async function Page(props: Props) {
  const current = await resolve(props);
  return <InsightsFrame {...current} />;
}
