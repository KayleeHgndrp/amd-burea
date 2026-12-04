/**
 * Serialises structured data for a <script type="application/ld+json"> tag.
 *
 * JSON.stringify leaves "<" as it is, so a value containing "</script>"
 * (for example a blog title from the CMS) would close the tag and let the
 * rest run as HTML. Escaping "<" keeps the JSON identical for parsers.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
