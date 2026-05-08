/**
 * Tiny string scrub used on user-supplied free text (transaction descriptions,
 * category names) before they round-trip back to the UI. We don't sanitise
 * HTML for rendering — React already escapes by default — but we strip
 * control chars and the unicode line/paragraph separators that have caused
 * real log-parsing pain in the past.
 */

// U+2028 / U+2029 used inside a regex literal would be lexed as line
// terminators and break parsing, so the line-separator regex is built at
// runtime via String.fromCharCode. Source stays pure ASCII.
const LINE_SEP_RE = new RegExp(
  '[' + String.fromCharCode(0x2028) + String.fromCharCode(0x2029) + ']',
  'g',
);
// Stripping control chars is literally this util's job — silence the
// blanket eslint rule that would normally flag them as a foot-gun.
// eslint-disable-next-line no-control-regex
const CTRL_RE = /[\x00-\x08\x0B-\x1F\x7F]/g;

export function sanitizeText(input: string, maxLen = 500): string {
  return input.replace(CTRL_RE, '').replace(LINE_SEP_RE, ' ').trim().slice(0, maxLen);
}
