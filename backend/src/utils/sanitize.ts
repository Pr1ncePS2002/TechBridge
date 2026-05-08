/**
 * Tiny string scrub used on user-supplied free text (transaction descriptions,
 * category names) before they round-trip back to the UI. We're not trying to
 * sanitise HTML for rendering — React already escapes by default — but to
 * strip control chars and the few characters that have caused real issues
 * (null bytes, line separators that break log parsing).
 */
export function sanitizeText(input: string, maxLen = 500): string {
  return (
    input
      // strip ASCII control chars except tab/newline
      .replace(/[\x00-\x08\x0B-\x1F\x7F]/g, '')
      // collapse unicode line/paragraph separators that wreck log lines
      .replace(/[  ]/g, ' ')
      .trim()
      .slice(0, maxLen)
  );
}
