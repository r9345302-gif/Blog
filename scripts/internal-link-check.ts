/** Checks rendered anchor links against the site's deployment base path. */
export function hasInternalOutgoingLink(html: string, siteBase = "/"): boolean {
  const base = siteBase.replace(/\/+$/, "");
  const anchors = html.matchAll(/<a\b[\s\S]*?\bhref\s*=\s*(["'])(.*?)\1[\s\S]*?>/gi);
  for (const match of anchors) {
    const href = match[2];
    if (!href || href.startsWith("//")) continue;
    if (base) {
      if (href === base || href.startsWith(`${base}/`)) return true;
    } else if (href.startsWith("/")) {
      return true;
    }
  }
  return false;
}