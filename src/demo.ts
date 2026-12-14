import FS from "@isomorphic-git/lightning-fs";
import { Repo, type Change } from "./repo";
const repo = new Repo(new FS("keepsaked-v1"));
const samples = [
  [
    "The FreeBSD Handbook",
    "docs.freebsd.org/en/books/handbook/",
    "freebsd unix docs",
  ],
  ["Zola themes", "www.getzola.org/themes/", "web ssg"],
  [
    "Juniper Day One Books",
    "www.juniper.net/documentation/jnbooks/us/en/day-one-books/",
    "networking junos",
  ],
  ["Restic documentation", "restic.readthedocs.io/en/stable/", "backup linux"],
  [
    "The Architecture of Open Source Applications",
    "aosabook.org/en/",
    "books architecture",
  ],
  [
    "Cloudflare Workers",
    "developers.cloudflare.com/workers/",
    "cloudflare web",
  ],
  ["Espial", "github.com/jonschoning/espial", "bookmarks selfhosted"],
  ["Betula", "joinbetula.org/", "bookmarks selfhosted"],
];
export async function demo(change?: Change, ref?: string) {
  return navigator.locks.request("keepsaked", async () => {
    await repo.init();
    if (!(await repo.head())) {
      for (const [i, [title, url, tags]] of [...samples.entries()].reverse()) {
        await repo.change({
          base: await repo.head(),
          link: {
            id: crypto.randomUUID(),
            title,
            url: "https://" + url,
            tags: tags.split(" "),
            note: "",
            starred: i === 0 || i === 3,
            unread: i % 2 === 1,
            created: "",
            updated: "",
          },
        });
      }
    }
    if (change) await repo.change(change);
    return repo.read(ref);
  });
}
