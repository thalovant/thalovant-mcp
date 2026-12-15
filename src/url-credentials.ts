/**
 * Cuts `user:password@` out of every URL a string carries.
 *
 * The userinfo of an authority ends at its last `@`, before the first `/`, `\`,
 * `?` or `#`. A URL reader takes `https:/user:pw@host` and `https:\\user:pw@host`
 * as `https://`, so one or more slashes or backslashes after the scheme count.
 * A scheme-less `//user:pw@host` reference is cut too. A string with no URL in
 * it, or a URL with no userinfo (`mailto:a@b.c`, `https://host/a@b`), is
 * returned as it came.
 */
const SCHEME_AUTHORITY = /([A-Za-z][A-Za-z0-9+.-]*:[/\\]+)[^/\\?#\s]*@/g;
const SCHEMELESS_AUTHORITY = /(^|[\s"'(<=,;])(\/\/)[^/\\?#\s]*@/g;

export function redactUrlCredentials(value: string): string {
  if (!value.includes("@")) return value;
  return value.replace(SCHEME_AUTHORITY, "$1").replace(SCHEMELESS_AUTHORITY, "$1$2");
}
