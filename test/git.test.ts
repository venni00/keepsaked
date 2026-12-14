import test from "node:test";
import assert from "node:assert/strict";
import { Volume, createFsFromVolume } from "memfs";
import { Repo, clean, encode, decode } from "../src/repo";
import worker, { backup, collection } from "../server/worker";
import { mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import {
  generateIdentity,
  identityToRecipient,
  Decrypter,
} from "age-encryption";
const link = {
  id: crypto.randomUUID(),
  title: "Example",
  url: "https://example.org/",
  tags: ["test"],
  note: "**Markdown**\n\nA note.",
  starred: false,
  unread: false,
  created: new Date().toISOString(),
  updated: new Date().toISOString(),
};
test("format and URL policy", () => {
  assert.deepEqual(decode(encode(link)), link);
  for (const url of [
    "javascript:void(0)",
    "https://x:y@test.local",
    "file:///",
  ])
    assert.throws(() => clean({ ...link, url }));
});
test("add, reject duplicate and stale edit, delete and restore", async () => {
  const r = new Repo(createFsFromVolume(new Volume()));
  await r.init();
  const base = await r.change({ base: "", link });
  await assert.rejects(r.change({ base: "", link }), /changed/);
  await assert.rejects(
    r.change({ base, link: { ...link, id: crypto.randomUUID() } }),
    /already saved/,
  );
  const del = await r.change({ base, link, remove: true });
  assert.equal((await r.read()).links.length, 0);
  await r.change({ base: del, link: (await r.read(base)).links[0] });
  assert.equal((await r.read()).history.length, 3);
});
test("no Access assertion fails closed", async () => {
  const r = await worker.fetch(
    new Request("https://example.org/api/links"),
    {},
  );
  assert.equal(r.status, 401);
});
test("encrypted snapshot decrypts offline", async () => {
  const key = await generateIdentity();
  const state = { links: [link], head: "abc", history: [] };
  const original = globalThis.fetch;
  let bytes: Uint8Array | undefined;
  try {
    globalThis.fetch = async (req: any) => {
      bytes = new Uint8Array(await req.arrayBuffer());
      return new Response("ok");
    };
    await backup(
      {
        AGE_RECIPIENT: await identityToRecipient(key),
        S3_URL: "https://example.org/archive",
        S3_REGION: "us-east-1",
        S3_KEY: "test",
        S3_SECRET: "test",
      } as any,
      state,
    );
  } finally {
    globalThis.fetch = original;
  }
  const d = new Decrypter();
  d.addIdentity(key);
  assert.deepEqual(JSON.parse(await d.decrypt(bytes!, "text")), state);
});
test("two pushes to an actual Git HTTP remote", async (t) => {
  const dir = mkdtempSync("/tmp/keepsaked-");
  execFileSync("git", ["init", "--bare", "-b", "main", dir + "/data.git"]);
  execFileSync("git", [
    "-C",
    dir + "/data.git",
    "config",
    "http.receivepack",
    "true",
  ]);
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const u = new URL(req.url!, "http://localhost");
    const body = Buffer.concat(chunks);
    const out = execFileSync("git", ["http-backend"], {
      input: body,
      env: {
        ...process.env,
        GIT_PROJECT_ROOT: dir,
        GIT_HTTP_EXPORT_ALL: "1",
        PATH_INFO: u.pathname,
        QUERY_STRING: u.search.slice(1),
        REQUEST_METHOD: req.method,
        CONTENT_TYPE: req.headers["content-type"] || "",
        CONTENT_LENGTH: String(body.length),
      },
    });
    const idx = out.indexOf("\r\n\r\n");
    for (const line of out.subarray(0, idx).toString().split("\r\n")) {
      const i = line.indexOf(":");
      res.setHeader(line.slice(0, i), line.slice(i + 1).trim());
    }
    res.end(out.subarray(idx + 4));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const remote =
    "http://127.0.0.1:" + (server.address() as any).port + "/data.git";
  const env: any = {
    ARTIFACTS: {
      get: async () => ({
        [Symbol.dispose]() {},
        log: async () => {
          const hash = execFileSync("git", [
            "-C",
            dir + "/data.git",
            "branch",
            "--format=%(objectname)",
          ])
            .toString()
            .trim();
          return hash ? [{ hash }] : [];
        },
        info: async () => ({ remote }),
        createToken: async () => ({ plaintext: "test" }),
      }),
    },
  };
  const first = await collection(env, { base: "", link });
  const next = await collection(env, {
    base: first.head,
    link: { ...link, starred: true },
  });
  assert.equal(next.history.length, 2);
  assert.equal((await collection(env)).links[0].starred, true);
  assert.equal(
    (await collection(env, undefined, first.head)).links[0].starred,
    false,
  );
});
import { sharedLink } from "../src/share";
test("Safari share accepts encoded text and preserves an existing note", () => {
  const url = "https://example.com/?q=x%20y&d=c+#section";
  const note = "a + b & café #1\n中文";
  const p = new URLSearchParams(
    "url=" +
      encodeURIComponent(url) +
      "&description=" +
      encodeURIComponent(note),
  );
  const result = sharedLink(p, [], link);
  assert.equal(result.url, url);
  assert.equal(result.note, note);
  assert.equal(
    sharedLink(p, [{ ...result, note: "original" }], link).note,
    "original",
  );
  assert.throws(() =>
    sharedLink(new URLSearchParams("url=javascript:1"), [], link),
  );
});
