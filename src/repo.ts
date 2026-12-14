import git from "isomorphic-git";
import { parse, stringify } from "smol-toml";
export type Link = {
  id: string;
  url: string;
  title: string;
  tags: string[];
  note: string;
  starred: boolean;
  unread: boolean;
  created: string;
  updated: string;
};
export type Change = { base: string; link: Link; remove?: boolean };
export type State = {
  head: string;
  links: Link[];
  history: { sha: string; message: string; date: string }[];
};
export class Invalid extends Error {}
export function clean(raw: Link): Link {
  if (
    !raw ||
    !/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.test(
      raw.id,
    ) ||
    typeof raw.title !== "string" ||
    typeof raw.url !== "string" ||
    typeof raw.note !== "string" ||
    !Array.isArray(raw.tags) ||
    raw.tags.some((t) => typeof t !== "string")
  )
    throw new Invalid("Invalid bookmark");
  let url: URL;
  try {
    url = new URL(raw.url);
  } catch {
    throw new Invalid("Enter a complete URL");
  }
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password
  )
    throw new Invalid("Use HTTP or HTTPS without credentials");
  const tags = [
    ...new Set(
      raw.tags
        .map((t) => t.trim().replace(/^#/, "").toLowerCase())
        .filter(Boolean),
    ),
  ];
  if (
    raw.title.length > 500 ||
    raw.note.length > 20000 ||
    url.href.length > 4096 ||
    tags.length > 50 ||
    tags.some((t) => t.length > 64)
  )
    throw new Invalid("Bookmark exceeds size limits");
  return {
    id: raw.id,
    title: raw.title.trim().replace(/[\r\n]+/g, " ") || url.hostname,
    url: url.href,
    tags,
    note: raw.note.trim(),
    starred: !!raw.starred,
    unread: !!raw.unread,
    created: new Date(raw.created).toISOString(),
    updated: new Date(raw.updated).toISOString(),
  };
}
export function encode({ note, ...meta }: Link) {
  return "+++\n" + stringify(meta).trim() + "\n+++\n\n" + note + "\n";
}
export function decode(s: string) {
  const match = /^\+\+\+\r?\n([\s\S]*?)\r?\n\+\+\+\r?\n([\s\S]*)$/.exec(s);
  if (!match) throw new Invalid("Invalid front matter");
  return clean({ ...parse(match[1]), note: match[2] } as Link);
}
const path = (l: Link) =>
  "bookmarks/" + l.created.slice(0, 7).replace("-", "/") + "/" + l.id + ".md";
export class Repo {
  constructor(
    public fs: any,
    public dir = "/data",
  ) {}
  get ctx() {
    return { fs: this.fs, dir: this.dir };
  }
  async init() {
    await git.init({ ...this.ctx, defaultBranch: "main" });
  }
  async head() {
    try {
      return await git.resolveRef({ ...this.ctx, ref: "HEAD" });
    } catch (e: any) {
      if (e.code === "NotFoundError") return "";
      throw e;
    }
  }
  async read(ref?: string): Promise<State> {
    const head = ref || (await this.head());
    if (!head) return { head, links: [], history: [] };
    const links: Link[] = [];
    for (const filepath of await git.listFiles({ ...this.ctx, ref: head })) {
      if (!/^bookmarks\/.*\.md$/.test(filepath)) continue;
      const { blob } = await git.readBlob({ ...this.ctx, oid: head, filepath });
      const link = decode(new TextDecoder().decode(blob));
      if (path(link) !== filepath)
        throw new Invalid("Unexpected bookmark path");
      links.push(link);
    }
    const history = (await git.log({ ...this.ctx, ref: head, depth: 50 })).map(
      ({ oid, commit }) => ({
        sha: oid,
        message: commit.message.trim(),
        date: new Date(commit.author.timestamp * 1000).toISOString(),
      }),
    );
    return {
      head,
      links: links.sort((a, b) => b.created.localeCompare(a.created)),
      history,
    };
  }
  async change({ base, link, remove }: Change) {
    const state = await this.read();
    if (base !== state.head)
      throw new Invalid("Collection changed. Refresh before saving again.");
    const old = state.links.find((l) => l.id === link.id);
    const now = new Date().toISOString();
    const next = clean({ ...link, created: old?.created || now, updated: now });
    if (remove && !old) throw new Invalid("Already removed");
    if (
      !remove &&
      state.links.some((l) => l.id !== next.id && l.url === next.url)
    )
      throw new Invalid("This URL is already saved");
    const filepath = path(old || next),
      full = this.dir + "/" + filepath;
    if (remove) {
      await git.remove({ ...this.ctx, filepath });
      await this.fs.promises.unlink(full);
    } else {
      let dir = this.dir;
      for (const part of filepath.split("/").slice(0, -1)) {
        dir += "/" + part;
        try {
          await this.fs.promises.mkdir(dir);
        } catch (e: any) {
          if (e.code !== "EEXIST") throw e;
        }
      }
      await this.fs.promises.writeFile(full, encode(next));
      await git.add({ ...this.ctx, filepath });
    }
    const action = remove
      ? "delete"
      : !old
        ? "add"
        : next.starred !== old.starred
          ? next.starred
            ? "star"
            : "unstar"
          : next.unread !== old.unread
            ? next.unread
              ? "unread"
              : "read"
            : "edit";
    return git.commit({
      ...this.ctx,
      author: { name: "keepsaked", email: "git@keepsaked.invalid" },
      message: action + ": " + next.title,
    });
  }
}
