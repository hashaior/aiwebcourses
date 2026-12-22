/** Only same-site paths may be used as a redirect target. */
export function safePath(input: unknown, fallback = "/dashboard"): string {
  if (typeof input !== "string" || !input.startsWith("/") || /[\\\u0000-\u001f]/.test(input)) return fallback;
  try {
    const url = new URL(input, "http://site.invalid");
    // A path such as "/.//evil.com" normalises to "//evil.com", which leaves the site.
    if (url.origin !== "http://site.invalid" || url.pathname.startsWith("//")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
