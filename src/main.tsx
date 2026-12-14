import { sharedLink } from "./share";
import { render } from "preact";
import { useState, useEffect, useRef } from "preact/hooks";
import {
  Search,
  Plus,
  Settings,
  Star,
  GitBranch,
  Check,
  X,
  MoreHorizontal,
  ArrowUpRight,
  Clock,
  ChevronDown,
  BookOpen,
  GitCommitHorizontal,
  Copy,
  Trash2,
  RotateCcw,
} from "lucide-preact";
import DOMPurify from "dompurify";
import { marked } from "marked";
import { Buffer } from "buffer";
import { clean, type Change, type Link, type State } from "./repo";
import "./style.css";
const demo = import.meta.env.MODE === "demo";
if (demo) Object.assign(globalThis, { Buffer });
async function request(change?: Change, ref?: string): Promise<State> {
  if (demo) return (await import("./demo")).demo(change, ref);
  const res = await fetch(
    "/api/links" + (ref ? "?ref=" + ref : ""),
    change
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(change),
        }
      : {},
  );
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error("Session unavailable. Reload to sign in.");
  const result = (await res.json()) as State & { error?: string };
  if (!res.ok) throw Error(result.error);
  return result;
}
const tabs = ["All", "Unread", "Starred", "Tags", "History"];
const blank = (): Link => ({
  id: crypto.randomUUID(),
  title: "",
  url: "",
  note: "",
  tags: [],
  starred: false,
  unread: false,
  created: "",
  updated: "",
});
const host = (l: Link) => new URL(l.url).hostname.replace(/^www\./, "");
function matches(l: Link, q: string) {
  return q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((t) => {
      if (t.startsWith("-#")) return !l.tags.includes(t.slice(2));
      if (t.startsWith("#")) return l.tags.includes(t.slice(1));
      if (t.startsWith("domain:")) return host(l).includes(t.slice(7));
      if (t.startsWith("before:")) return l.created.slice(0, 10) < t.slice(7);
      if (t.startsWith("after:")) return l.created.slice(0, 10) > t.slice(6);
      if (t === "is:unread") return l.unread;
      if (t === "is:starred") return l.starred;
      return [l.title, l.url, l.note, ...l.tags]
        .join(" ")
        .toLowerCase()
        .includes(t);
    });
}
function download(name: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function App() {
  const [data, set] = useState<State>({ links: [], head: "", history: [] });
  const [tab, select] = useState("All"),
    [query, search] = useState(""),
    [sort, order] = useState("Newest");
  const [busy, wait] = useState(true),
    [err, error] = useState(""),
    [notice, tell] = useState("");
  const [panel, show] = useState(""),
    [link, edit] = useState<Link>(blank),
    [tags, tag] = useState("");
  const [past, view] = useState<State>(),
    [cursor, focus] = useState(-1);
  const input = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const { links, head, history } = data;
  const rows = links.filter(
    (l) =>
      (tab !== "Starred" || l.starred) &&
      (tab !== "Unread" || l.unread) &&
      matches(l, query),
  );
  if (sort === "Oldest") rows.reverse();
  if (sort === "Title") rows.sort((a, b) => a.title.localeCompare(b.title));
  function open(l = blank()) {
    edit(l);
    tag(l.tags.join(" "));
    show(l.created ? "Edit link" : "Add link");
  }
  function go(t: string, q = "") {
    select(t);
    search(q);
    focus(-1);
    view(undefined);
    show("");
  }
  function close() {
    show("");
    error("");
  }
  function flash(s: string) {
    tell(s);
    setTimeout(() => tell(""), 2600);
  }
  async function handle(fn: () => Promise<void>) {
    wait(true);
    error("");
    try {
      await fn();
    } catch (e: any) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  function save(l: Link, remove = false) {
    if (busy) return;
    handle(async () => {
      const d = await request({ base: head, link: l, remove });
      set(d);
      close();
      if (past || (!link.created && panel === "Add link")) go("All");
      flash(remove ? "Deleted" : "Committed · " + d.head.slice(0, 7));
    });
  }
  useEffect(() => {
    const load = () =>
      handle(async () => {
        const d = await request();
        set(d);
        const p = new URLSearchParams(
          location.hash.slice(1) || location.search,
        );
        if (p.has("url")) open(sharedLink(p, d.links, blank()));
        else if (p.has("q")) go("All", p.get("q") || "");
        else if (p.has("add")) open();
        else if (p.get("tab") === "Unread") go("Unread");
        if (p.size) window.history.replaceState(null, "", "/");
      });
    load();
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || panel || busy) return;
      if (e.target === input.current) {
        if (e.key === "Escape") {
          search("");
          input.current?.blur();
        }
        return;
      }
      const l = rows[cursor];
      if (e.key === "/") {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === "n") open();
      if (e.key === "?") show("Shortcuts");
      if (tab === "Tags" || tab === "History") return;
      if (["j", "k"].includes(e.key)) {
        const i = Math.min(
          rows.length - 1,
          Math.max(0, cursor + (e.key === "j" ? 1 : -1)),
        );
        focus(i);
        document
          .getElementById("row" + i)
          ?.scrollIntoView({ block: "nearest" });
      }
      if (!l) return;
      if (e.key === "e") open(l);
      if (e.key === "s") save({ ...l, starred: !l.starred });
      if (e.key === "r") save({ ...l, unread: !l.unread });
      if (e.key === "y") copy(l.url);
      if (e.key === "Enter" && e.target === document.body)
        window.open(l.url, "_blank", "noopener");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const copy = (s: string) =>
    navigator.clipboard.writeText(s).then(
      () => flash("Copied"),
      () => error("Clipboard unavailable"),
    );
  const bookmarklet =
    "javascript:(()=>{window.open('" +
    location.origin +
    "/#url='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(document.title)+'&note='+encodeURIComponent(String(getSelection())),'_blank','noopener')})()";
  const alert = err && (
    <div role="alert">
      {err}
      <button onClick={() => handle(async () => set(await request()))}>
        Refresh
      </button>
    </div>
  );
  const counts = new Map<string, number>();
  for (const l of rows)
    for (const t of l.tags) counts.set(t, (counts.get(t) || 0) + 1);
  const importFile = async (f: File) => {
    let items;
    if (f.name.endsWith(".html")) {
      const doc = new DOMParser().parseFromString(await f.text(), "text/html");
      items = Array.from(doc.querySelectorAll("a[href]"), (a) => ({
        ...blank(),
        title: a.textContent,
        url: a.getAttribute("href"),
      }));
    } else {
      const json = JSON.parse(await f.text());
      items = json.links || json;
    }
    if (!Array.isArray(items)) throw Error("Expected a bookmark array");
    const incoming = items.map((l) =>
      clean({
        ...blank(),
        ...l,
        created: new Date().toISOString(),
        updated: new Date().toISOString(),
      }),
    );
    if (
      !confirm(
        "Import " +
          incoming.length +
          " entries? Existing IDs and URLs will be skipped.",
      )
    )
      return;
    let latest = data;
    for (const l of incoming) {
      if (latest.links.some((x) => x.url === l.url || x.id === l.id)) continue;
      latest = await request({ base: latest.head, link: l });
      set(latest);
    }
    close();
    go("All");
    flash("Import complete");
  };
  return (
    <main>
      <header>
        <h1>
          <span>&gt;_</span> keepsaked
        </h1>
        <button
          class="gear"
          aria-label="Settings"
          onClick={() => show("Settings")}
        >
          <Settings />
        </button>
        <button class="primary" disabled={busy} onClick={() => open()}>
          <Plus /> Add link
        </button>
      </header>
      <nav>
        {tabs.map((t) => (
          <button class={tab === t ? "on" : ""} onClick={() => go(t)}>
            {t}
            {t === "All" && <small>{links.length}</small>}
          </button>
        ))}
      </nav>
      {tab !== "History" && (
        <section class="tools">
          <label class="search">
            <Search />
            <input
              ref={input}
              type="search"
              aria-label="Search"
              placeholder="Search links, notes or #tags"
              value={query}
              onInput={(e) => {
                search(e.currentTarget.value);
                focus(-1);
              }}
            />
            <kbd>/</kbd>
          </label>
          <label class="sort">
            <select
              aria-label="Sort order"
              value={sort}
              onChange={(e) => order(e.currentTarget.value)}
            >
              <option>Newest</option>
              <option>Oldest</option>
              <option>Title</option>
            </select>
            <ChevronDown />
          </label>
        </section>
      )}
      {!panel && alert}
      {tab === "Tags" ? (
        <div class="cloud">
          {[...counts].sort().map(([t, n]) => (
            <button onClick={() => go("All", "#" + t)}>
              #{t} <small>{n}</small>
            </button>
          ))}
          {!counts.size && "No matching tags"}
        </div>
      ) : tab === "History" ? (
        <>
          {past ? (
            <>
              <button class="back" onClick={() => view(undefined)}>
                ← History / {past.head.slice(0, 7)}
              </button>
              {past.links.map((l) => (
                <article>
                  <strong>{l.title}</strong>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Restore this version as a new commit?"))
                        save(l);
                    }}
                  >
                    <RotateCcw />
                    Restore
                  </button>
                </article>
              ))}
              {!past.links.length && "Empty revision"}
            </>
          ) : (
            history.map((h) => (
              <article>
                <GitCommitHorizontal />
                <button
                  class="commit"
                  onClick={() =>
                    handle(async () => view(await request(undefined, h.sha)))
                  }
                >
                  {h.message}
                </button>
                <code>{h.sha.slice(0, 7)}</code>
                <time>{h.date.slice(0, 10)}</time>
              </article>
            ))
          )}
          {!history.length && "No commits yet"}
        </>
      ) : (
        <>
          {rows.map((l, i) => (
            <article
              id={"row" + i}
              key={l.id}
              class={i === cursor ? "selected" : ""}
            >
              <button
                class={"star " + (l.starred ? "lit" : "")}
                aria-label={l.starred ? "Unstar" : "Star"}
                disabled={busy}
                onClick={() => save({ ...l, starred: !l.starred })}
              >
                <Star fill={l.starred ? "currentColor" : "none"} />
              </button>
              <div class="entry">
                <a target="_blank" rel="noreferrer" href={l.url}>
                  {l.title}
                  <ArrowUpRight />
                </a>
                <div class="meta">
                  <button onClick={() => go("All", "domain:" + host(l))}>
                    {host(l)}
                  </button>
                  {l.tags.map((t) => (
                    <button class="tag" onClick={() => go("All", "#" + t)}>
                      #{t}
                    </button>
                  ))}
                </div>
                {l.note && (
                  <div
                    class="note"
                    dangerouslySetInnerHTML={{
                      __html: DOMPurify.sanitize(
                        marked.parse(l.note, { async: false }),
                        {
                          ALLOWED_TAGS: [
                            "p",
                            "strong",
                            "em",
                            "code",
                            "br",
                            "ul",
                            "li",
                            "pre",
                            "blockquote",
                          ],
                        },
                      ),
                    }}
                  />
                )}
              </div>
              {l.unread && <Clock class="clock" aria-label="Unread" />}
              <time>{l.created.slice(0, 10)}</time>
              <button
                class="more"
                aria-label={"Edit " + l.title}
                onClick={() => open(l)}
              >
                <MoreHorizontal />
              </button>
            </article>
          ))}
          {!rows.length && (
            <div class="empty">
              {busy
                ? "Reading Git…"
                : query
                  ? "No matching links"
                  : links.length
                    ? "Nothing here yet"
                    : "Save your first link"}
              <button onClick={() => (query ? go("All") : open())}>
                {query ? "Clear search" : "+ Add link"}
              </button>
            </div>
          )}
        </>
      )}
      <footer>
        <span>
          {busy
            ? "Working…"
            : notice || (
                <>
                  {head && <Check />}
                  {head ? "Committed · " + head.slice(0, 7) : "No commits"}
                </>
              )}
        </span>
        <span>
          {demo ? "Browser Git · " : ""}
          <GitBranch /> main
        </span>
        <button onClick={() => show("Shortcuts")}>?</button>
      </footer>
      <dialog ref={dialog} onCancel={close}>
        <div class="heading">
          <h2>{panel}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {panel && alert}
        {panel === "Settings" ? (
          <div class="settings">
            <p>
              {demo
                ? "Private preview. Git commits stay in this browser. Export before clearing site data."
                : "Cloudflare Artifacts · main"}
            </p>
            <a href="/docs/ios/" target="_blank">
              iPhone &amp; Share Sheet setup
            </a>
            <button onClick={() => copy(location.origin + "/#url=")}>
              Copy iOS shortcut prefix
            </button>
            <button onClick={() => copy(bookmarklet)}>
              <Copy />
              Copy bookmarklet
            </button>
            <button
              onClick={() =>
                download("keepsaked.json", JSON.stringify(data, null, 2))
              }
            >
              Export JSON
            </button>
            <button
              onClick={() => {
                const esc = (s: string) =>
                  s
                    .replaceAll("&", "&amp;")
                    .replaceAll('"', "&quot;")
                    .replaceAll("<", "&lt;");
                download(
                  "bookmarks.html",
                  '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<meta charset="utf-8"><DL>' +
                    links
                      .map(
                        (l) =>
                          '<DT><A HREF="' +
                          esc(l.url) +
                          '">' +
                          esc(l.title) +
                          "</A>",
                      )
                      .join("\n") +
                    "</DL>",
                );
              }}
            >
              Export browser HTML
            </button>
            <label>
              Import JSON or HTML
              <input
                type="file"
                accept=".json,.html"
                disabled={busy}
                onChange={(e) => {
                  const f = e.currentTarget.files?.[0];
                  if (f) handle(() => importFile(f));
                }}
              />
            </label>
            <a href="/docs/" target="_blank">
              <BookOpen /> Documentation
            </a>
            {!demo && <a href="/cdn-cgi/access/logout">Sign out</a>}
          </div>
        ) : panel === "Shortcuts" ? (
          <p class="short">
            / &nbsp; Search
            <br />n &nbsp; New link
            <br />j k &nbsp; Select next / previous
            <br />
            Enter &nbsp; Open selected link
            <br />e &nbsp; Edit
            <br />s &nbsp; Toggle star
            <br />r &nbsp; Toggle read
            <br />y &nbsp; Copy URL
            <br />
            Ctrl / ⌘ + Enter &nbsp; Save
            <br />
            Esc &nbsp; Close
          </p>
        ) : (
          panel && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save({ ...link, tags: tags.split(/[\s,]+/) });
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter")
                  e.currentTarget.requestSubmit();
              }}
            >
              <label>
                URL
                <input
                  required
                  autofocus
                  type="url"
                  placeholder="https://"
                  value={link.url}
                  onInput={(e) => edit({ ...link, url: e.currentTarget.value })}
                />
              </label>
              <label>
                Title
                <input
                  placeholder="Defaults to domain"
                  value={link.title}
                  onInput={(e) =>
                    edit({ ...link, title: e.currentTarget.value })
                  }
                />
              </label>
              <label>
                Tags
                <input
                  placeholder="#web #docs"
                  value={tags}
                  onInput={(e) => tag(e.currentTarget.value)}
                />
              </label>
              <label>
                Note
                <textarea
                  placeholder="Markdown supported"
                  value={link.note}
                  onInput={(e) =>
                    edit({ ...link, note: e.currentTarget.value })
                  }
                />
              </label>
              <div class="flags">
                {(["unread", "starred"] as const).map((k) => (
                  <label>
                    <input
                      type="checkbox"
                      checked={link[k]}
                      onChange={() => edit({ ...link, [k]: !link[k] })}
                    />
                    {k === "unread" ? "Read later" : "Starred"}
                  </label>
                ))}
              </div>
              <div class="actions">
                {link.created && (
                  <button
                    type="button"
                    aria-label="Delete"
                    disabled={busy}
                    onClick={() =>
                      confirm("Delete this bookmark? History will remain.") &&
                      save(link, true)
                    }
                  >
                    <Trash2 />
                  </button>
                )}
                <button class="primary" disabled={busy}>
                  {busy ? "Saving…" : "Save & commit"}
                </button>
              </div>
            </form>
          )
        )}
      </dialog>
    </main>
  );
}
render(<App />, document.getElementById("app")!);

if ("serviceWorker" in navigator && !import.meta.env.DEV)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("Offline page unavailable"));
