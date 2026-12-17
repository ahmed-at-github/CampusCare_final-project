export function publicDescriptionExcerpt(description: string, percentage: number): string {
  const characters = Array.from(
    new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(description),
    (part) => part.segment,
  );
  const visibleCount = Math.ceil(characters.length * percentage / 100);
  return visibleCount < characters.length
    ? `${characters.slice(0, visibleCount).join("")}…`
    : description;
}
