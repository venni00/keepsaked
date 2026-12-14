---
title: Cloudflare deployment
description: Configure Access, Artifacts and a single production Worker.
weight: 2
icon: cloud
---
## Prepare an isolated deployment

Use an account with access to Workers, Artifacts and Zero Trust. Choose a hostname in a zone you control. The app and API share a hostname so browser sessions, CSRF checks and the bookmarklet work together. The Worker serves the Vite output with Workers Static Assets. Publishing dist to Pages alone would omit the API. Pages can host the [manual](../development/) independently.

1. Create an Artifacts namespace and a dedicated private repository named **keepsaked-data**. Use main as its default branch. Initialize it with a README on main for the first installation. Do not reuse the source repository. Keep the data namespace separate from code or automation because the binding can manage repositories in that namespace.
2. In Zero Trust, add a self-hosted Access application covering the whole hostname, including the API and assets. Set an Allow policy for your exact email and require your chosen identity provider. Avoid bypass rules. Copy the application audience and the team subdomain.
3. Run the commands below. Replace the placeholder values using the [configuration table](../configuration/). The checked-in file is a template. Keep local configuration out of commits.

```sh
npm ci
cp wrangler.jsonc wrangler.local.jsonc
npx wrangler login
# Edit wrangler.local.jsonc before continuing
npm run check
npm test
npm run build
npx wrangler deploy -c wrangler.local.jsonc --dry-run
npm run deploy
```

The production build needs Hugo Extended on PATH. The deployment script rebuilds to avoid publishing the development bundle. Review your Cloudflare plan before provisioning. A dry run checks bundling and configuration syntax. Only an authenticated remote save tests the actual namespace, account and runtime limits.

## Acceptance test

Open a private window. Verify the hostname challenges for sign-in. Check that a different account cannot read /api/links. With the permitted account, save a disposable URL. Compare the footer SHA with main in Artifacts. Open a second browser and verify the entry. Edit a tag, delete the entry and restore it from the commit before deletion. Expect four separate commits.

## Optional cache

Create a dedicated database with the following command.

```sh
npx wrangler d1 create keepsaked-cache
```

Add this top-level property to the local configuration.

```json
"d1_databases": [{"binding":"DB","database_name":"keepsaked-cache","database_id":"YOUR_ID"}]
```

Initialize it before deploying again.

```sh
npx wrangler d1 execute keepsaked-cache -c wrangler.local.jsonc --remote --file schema.sql
```

The cache holds a plaintext JSON snapshot of personal data. Omit the binding if you prefer one copy. It is only used for the matching head. An authenticated GET to /api/links?refresh=1 rebuilds it. A large collection can exceed the single-row limit and fall back to Git reads.
