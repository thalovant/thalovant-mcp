/**
 * Cuts `user:password@` out of every URL a string carries.
 *
 * The userinfo of an authority ends at its last `@`, before the first `/`, `\`,
 * `?` or `#`. A URL reader takes `https:/user:pw@host` and `https:\\user:pw@host`
 * as `https://`, so one or more slashes or backslashes after the scheme count; a
 * special scheme (`http`, `https`, `ws`, `wss`, `ftp`, `file`) needs none, as
 * `https:user:pw@host` is a URL with userinfo too. Any other scheme needs exactly
 * two: the `@` of `mqtt:/a@b` and `mqtt:///topic@name` is in the path.
 * A scheme-less `//user:pw@host` reference is cut too, also inside brackets or
 * braces. The URL standard drops every tab and newline before it reads a URL, so
 * `https://us\ter:pw@host` has userinfo: the match runs on a copy without them
 * and the cut is made in the original. A string with no URL in it, or a URL with
 * no userinfo (`mailto:a@b.c`, `https://host/a@b`), is returned as it came. So is
 * the path of a `file:///` URL, whose authority is empty, unless a special scheme
 * is written in it: `(file:///a),(https:user:pw@host)` holds a second URL, and
 * free text does not tell that from a file so named, so the credentials go.
 *
 * Whitespace ends the userinfo, so a password with a space in it stays: this
 * reads free text, where cutting on would delete `https: write to a@b.c`.
 *
 * The text is read once, piece by piece between `/`, `\`, `?`, `#` and
 * whitespace: tool output can hold hundreds of thousands of characters, and a
 * pattern tried from every letter of a long word blocked the process for seconds.
 */
const PIECE = /[^/\\?#\s]+/g;
const SPECIAL_SCHEME = /(?:https?|wss?|ftp|file):/i;
const ENDS_IN_SPECIAL_SCHEME = /(?:https?|wss?|ftp|file)$/i;
const FILE_SCHEME = /(?:^|[^A-Za-z0-9+.-])file$/i;
const LINE_BREAKS = /[\t\n\r]/;

const isSlash = (character: string): boolean => character === "/" || character === "\\";
/** What may stand before a scheme-less `//host`; a control character hides nothing. */
const opensReference = (character: string): boolean =>
  character <= " " || /[\s"'(<=,;[{]/.test(character);

/** Whether a scheme ends at `end`, where its `:` is. */
function hasScheme(text: string, end: number): boolean {
  for (let at = end - 1; at >= 0; at -= 1) {
    const character = text.charAt(at);
    if (/[A-Za-z]/.test(character)) return true;
    if (!/[0-9+.-]/.test(character)) return false;
  }
  return false;
}

/** Where the userinfo of the piece of `text` at `start` begins, or -1 when it holds none. */
function userinfoStart(text: string, piece: string, start: number): number {
  let slashes = start;
  while (slashes > 0 && isSlash(text.charAt(slashes - 1))) slashes -= 1;
  const count = start - slashes;
  if (count > 0 && text.charAt(slashes - 1) === ":" && hasScheme(text, slashes - 1)) {
    const scheme = text.slice(Math.max(0, slashes - 6), slashes - 1);
    if (count === 2) return start;
    if (ENDS_IN_SPECIAL_SCHEME.test(scheme) && !(count > 2 && FILE_SCHEME.test(scheme))) return start;
  } else if (text.slice(slashes, start) === "//" && (slashes === 0 || opensReference(text.charAt(slashes - 1)))) {
    return start;
  }
  const scheme = SPECIAL_SCHEME.exec(piece);
  return scheme ? start + scheme.index + scheme[0].length : -1;
}

export function redactUrlCredentials(value: string): string {
  if (!value.includes("@")) return value;

  // `origin[i]` is where character `i` of `text` sits in `value`; the last entry is `value.length`.
  let text = value;
  let origin: number[] | undefined;
  if (LINE_BREAKS.test(value)) {
    origin = [];
    text = "";
    for (let at = 0; at < value.length; at += 1) {
      const character = value.charAt(at);
      if (LINE_BREAKS.test(character)) continue;
      text += character;
      origin.push(at);
    }
    origin.push(value.length);
    // A break between a URL's characters may be all that hid the `@`.
    if (!text.includes("@")) return value;
  }

  const cuts: Array<[number, number]> = [];
  for (const match of text.matchAll(PIECE)) {
    const end = match[0].lastIndexOf("@");
    if (end < 0) continue;
    const from = userinfoStart(text, match[0], match.index);
    if (from >= 0 && from <= match.index + end) cuts.push([from, match.index + end + 1]);
  }
  if (cuts.length === 0) return value;

  let result = "";
  let kept = 0;
  for (const [from, to] of cuts) {
    const start = origin?.[from] ?? from;
    // Right after the `@`: a tab or newline that follows it is not userinfo.
    const end = (origin?.[to - 1] ?? to - 1) + 1;
    result += value.slice(kept, start);
    kept = end;
  }
  return result + value.slice(kept);
}
