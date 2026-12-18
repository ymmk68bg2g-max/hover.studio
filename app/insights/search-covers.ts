// The same artwork serves both languages. These sizes are never loaded by the article UI.
export function searchCovers(slug: string) {
  return [
    { slug, file: slug + "-16x9.webp", width: 1440, height: 810 },
    { slug, file: slug + "-4x3.webp", width: 1200, height: 900 },
    { slug, file: slug + "-1x1.webp", width: 1200, height: 1200 },
  ];
}
