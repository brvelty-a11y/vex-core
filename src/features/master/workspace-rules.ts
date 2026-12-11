/** Client-safe rules for Workspace fields. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Builds the default identifier from a company name: lowercase, no accents, words joined by "-". */
export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/g, "");
}
export function isValidSlug(slug: string): boolean {
  return slug.length >= 2 && slug.length <= 100 && SLUG_PATTERN.test(slug);
}
