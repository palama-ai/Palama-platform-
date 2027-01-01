const pages = new Set([
  "/", "/products", "/browser", "/download", "/milo", "/pricing", "/use-cases",
  "/company", "/company/about", "/news", "/contact", "/contact/sales",
]);

export function isDarnaPage(path: string | null) {
  return !!path && (pages.has(path) || path.startsWith("/news/") || /^\/(?:ar|es|zh|ja)\/?$/.test(path));
}
