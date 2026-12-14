import type { Link } from "./repo";
export function sharedLink(p: URLSearchParams, links: Link[], empty: Link) {
  const raw = (p.get("url") || "").trim();
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw Error("Share a valid web address");
  }
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password)
    throw Error("Share an HTTP or HTTPS address without credentials");
  const found = links.find((l) => l.url === u.href);
  return (
    found || {
      ...empty,
      url: u.href,
      title: p.get("title") || "",
      note: p.get("note") || p.get("description") || "",
    }
  );
}
