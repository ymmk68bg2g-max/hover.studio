import path from "node:path";
import sharp from "sharp";
import { posts } from "../../../../insights/registry";
import { searchCovers } from "../../../../insights/search-covers";

export const dynamic = "force-static";
export const dynamicParams = false;

const covers = posts.flatMap(({ slug }) => searchCovers(slug));

export function generateStaticParams() {
  return covers.map(({ file }) => ({ file }));
}

// Pre-render fixed sizes at build time. Only registered covers can become file paths.
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const cover = covers.find(item => item.file === file);
  if (!cover) return new Response(null, { status: 404 });

  const { slug, width, height } = cover;
  const art = sharp(path.join(process.cwd(), "public/images/insights", slug + ".webp"));
  const { width: sourceWidth, height: sourceHeight } = await art.metadata();
  const canTrimSides = slug === "signs-your-website-is-outdated" || slug === "website-cost-ukraine";
  if (slug === "website-redesign-checklist" || (canTrimSides && width / height <= sourceWidth / sourceHeight)) {
    // The rings are full bleed. The dial and coins have space to trim at the sides.
    art.resize(width, height, { fit: "cover" });
  } else {
    // Preserve the whole illustration. Continue the flat edges of each cover,
    // including the split backdrop of the controller, without stretching the subject.
    const scale = Math.min(width / sourceWidth, height / sourceHeight);
    const w = Math.round(sourceWidth * scale);
    const h = Math.round(sourceHeight * scale);
    const left = Math.floor((width - w) / 2);
    const top = Math.floor((height - h) / 2);
    art.resize(w, h).extend({ left, right: width - w - left, top, bottom: height - h - top, extendWith: "copy" });
  }
  const image = await art.webp({ quality: 92, smartSubsample: true }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
}
