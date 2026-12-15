/**
 * Converts a display name or title into a URL-safe lowercase slug.
 */
export function slugify(input) {
  if (typeof input !== 'string') return '';
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
