import { Hono } from "hono";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { Volume, createFsFromVolume } from "memfs";
import git from "isomorphic-git";
import http from "isomorphic-git/http/web";
import { Repo, Invalid, type Change, type State } from "../src/repo";
import { AwsClient } from "aws4fetch";
import { Encrypter } from "age-encryption";
type Secret = string | { get(): Promise<string> };
type Env = {
  ARTIFACTS: Artifacts;
  REPO: string;
  ACCESS_TEAM: string;
  ACCESS_AUD: string;
  OWNER: string;
  ASSETS: Fetcher;
  DB?: D1Database;
  S3_URL?: string;
  S3_REGION: string;
  S3_KEY: Secret;
  S3_SECRET: Secret;
  AGE_RECIPIENT: string;
};
const app = new Hono<{ Bindings: Env }>();
app.use("*", async (c, next) => {
  const { ACCESS_TEAM: team, ACCESS_AUD: audience, OWNER } = c.env;
  const token = c.req.header("Cf-Access-Jwt-Assertion");
  if (!team || !audience || !OWNER || !token || !/^[a-z0-9-]+$/.test(team))
    return c.text("Access required", 401);
  const issuer = "https://" + team + ".cloudflareaccess.com";
  try {
    const { payload } = await jwtVerify(
      token,
      createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs")),
      {
        issuer,
        audience,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "email"],
      },
    );
    if (payload.email !== OWNER) return c.text("Forbidden", 403);
  } catch {
    return c.text("Invalid Access session", 401);
  }
  if (
    c.req.method === "POST" &&
    (c.req.header("Origin") !== new URL(c.req.url).origin ||
      c.req.header("Content-Type") !== "application/json")
  )
    return c.text("Forbidden", 403);
  await next();
  c.header("Cache-Control", "private, no-store");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Content-Type-Options", "nosniff");
  if (!c.req.path.startsWith("/docs/"))
    c.header(
      "Content-Security-Policy",
      "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
});
export async function collection(
  env: Env,
  change?: Change,
  ref?: string,
  refresh = false,
): Promise<State> {
  using remote = await env.ARTIFACTS.get(env.REPO);
  const current = async () =>
    (await remote.log({ ref: "refs/heads/main", limit: 1 }))[0]?.hash || "";
  const head = await current();
  if (!change && !ref && !refresh && head && env.DB) {
    const hit = await env.DB.prepare(
      "SELECT data FROM snapshot WHERE id=1 AND sha=?",
    )
      .bind(head)
      .first<string>("data")
      .catch(() => null);
    if (hit) return JSON.parse(hit);
  }
  const repo = new Repo(createFsFromVolume(new Volume()));
  const url = (await remote.info()).remote;
  const token = await remote.createToken(change ? "write" : "read", 180);
  const options = {
    ...repo.ctx,
    url,
    http,
    onAuth: () => ({ username: "x", password: token.plaintext.split("?")[0] }),
  };
  if (head)
    await git.clone({
      ...options,
      ref: "main",
      singleBranch: true,
      noTags: true,
    });
  else await repo.init();
  if (change) {
    const sha = await repo.change(change);
    const push = await git.push({ ...options, ref: "main", force: false });
    if (!push.ok || push.error || (await current()) !== sha)
      throw new Error("Git confirmation failed");
  }
  const state = await repo.read(ref);
  if (!ref && env.DB)
    await env.DB.prepare(
      "INSERT OR REPLACE INTO snapshot(id,sha,data) VALUES(1,?,?)",
    )
      .bind(state.head, JSON.stringify(state))
      .run()
      .catch(() => console.warn("Index refresh failed"));
  return state;
}
app.get("/api/links", async (c) => {
  const ref = c.req.query("ref");
  if (ref && !/^[0-9a-f]{40}$/.test(ref)) throw new Invalid("Invalid commit");
  return c.json(
    await collection(c.env, undefined, ref, c.req.query("refresh") === "1"),
  );
});
app.post("/api/links", async (c) => {
  const body = await c.req.text();
  if (body.length > 100000) throw new Invalid("Request too large");
  const change = JSON.parse(body);
  if (!change?.link || typeof change.base !== "string")
    throw new Invalid("Missing bookmark or revision");
  return c.json(await collection(c.env, change));
});
app.all("/api/*", (c) => c.text("Unknown API route", 404));
app.get("*", (c) => c.env.ASSETS.fetch(c.req.raw));
app.onError((e, c) =>
  e instanceof Invalid
    ? c.json({ error: e.message }, 409)
    : c.json(
        {
          error:
            "Git operation could not be verified. Refresh before retrying.",
        },
        503,
      ),
);
const secret = async (v: Secret) => (typeof v === "string" ? v : v.get());
export async function backup(env: Env, state: State) {
  if (!env.S3_URL || !env.AGE_RECIPIENT || !env.S3_REGION)
    throw new Error("Missing backup configuration");
  const url = new URL(env.S3_URL);
  if (url.protocol !== "https:") throw new Error("HTTPS required");
  url.pathname =
    url.pathname.replace(/\/$/, "") +
    "/" +
    new Date().toISOString().slice(0, 10) +
    "-" +
    state.head +
    ".json.age";
  const enc = new Encrypter();
  enc.addRecipient(env.AGE_RECIPIENT);
  const body = await enc.encrypt(JSON.stringify(state));
  const client = new AwsClient({
    accessKeyId: await secret(env.S3_KEY),
    secretAccessKey: await secret(env.S3_SECRET),
    region: env.S3_REGION,
    service: "s3",
  });
  const res = await client.fetch(url, {
    method: "PUT",
    redirect: "error",
    body: new Blob([Uint8Array.from(body)]),
  });
  if (!res.ok) throw new Error("S3 upload failed: " + res.status);
}
export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env) {
    if (env.S3_URL)
      await backup(env, await collection(env, undefined, undefined, true));
  },
};
