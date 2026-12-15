/**
 * Cuts `user:password@` out of every URL a string carries.
 *
 * The userinfo of an authority ends at its last `@`, before the first `/`, `\`,
 * `?` or `#`. A URL reader takes `https:/user:pw@host` and `https:\\user:pw@host`
 * as `https://`, so one or more slashes or backslashes after the scheme count; a
 * special scheme (`http`, `https`, `ws`, `wss`, `ftp`, `file`) needs none, as
 * `https:user:pw@host` is a URL with userinfo too.
 * A scheme-less `//user:pw@host` reference is cut too, also inside brackets or
 * braces. The URL standard drops every tab and newline before it reads a URL, so
 * `https://us\ter:pw@host` has userinfo: the match runs on a copy without them
 * and the cut is made in the original. A string with no URL in it, or a URL with
 * no userinfo (`mailto:a@b.c`, `https://host/a@b`), is returned as it came.
 */
const SCHEME_AUTHORITY = /((?:(?:https?|wss?|ftp|file):|[A-Za-z][A-Za-z0-9+.-]*:[/\\]+)[/\\]*)[^/\\?#\s]*@/gi;
const SCHEMELESS_AUTHORITY = /(^|[\s"'(<=,;[{])(\/\/)[^/\\?#\s]*@/g;
const LINE_BREAKS = /[\t\n\r]/;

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
  for (const match of text.matchAll(SCHEME_AUTHORITY)) {
    const at = match.index ?? 0;
    cuts.push([at + (match[1] ?? "").length, at + match[0].length]);
  }
  for (const match of text.matchAll(SCHEMELESS_AUTHORITY)) {
    const at = match.index ?? 0;
    cuts.push([at + (match[1] ?? "").length + (match[2] ?? "").length, at + match[0].length]);
  }
  if (cuts.length === 0) return value;

  cuts.sort((a, b) => a[0] - b[0]);
  let result = "";
  let kept = 0;
  for (const [from, to] of cuts) {
    const start = origin?.[from] ?? from;
    const end = origin?.[to] ?? to;
    if (start < kept) continue;
    result += value.slice(kept, start);
    kept = end;
  }
  return result + value.slice(kept);
}
