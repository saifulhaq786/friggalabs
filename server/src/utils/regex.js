/**
 * Escapes RegExp metacharacters so user search queries execute safely as literals.
 */
export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds a case-insensitive RegExp for substring search.
 */
export function buildSearchRegex(query) {
  return new RegExp(escapeRegex(query.trim()), 'i');
}
