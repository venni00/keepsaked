---
title: Development and API
description: Test changes, customize the UI and build Lotus Docs.
weight: 8
icon: code
---
## Project map

The Preact interface in src/main.tsx calls the Hono Worker in server/worker.ts. Both the browser preview and the Worker use src/repo.ts. The preview substitutes LightningFS for the remote. The production Worker uses a new memory filesystem per operation. src/share.ts handles editor links.

## REST interface

All endpoints require Access. Never put API credentials in a bookmarklet. An authenticated GET /api/links returns head, links and history. Supply ref as a full lowercase 40-character SHA to read an older revision. A refresh query value of 1 bypasses D1.

POST /api/links takes JSON. Supply the previously returned head in base and the complete link object. Use an empty base only when there is no commit. This example assumes a new empty repository.

```json
{
  "base":"",
  "link":{
    "id":"a733a38f-a037-4bd4-8db8-f3d4c4ac3853",
    "title":"Example",
    "url":"https://example.org/",
    "tags":["web"],
    "note":"Read later",
    "starred":false,
    "unread":true
  }
}
```

Reuse the ID to edit. Add remove set to true alongside link to delete. The server assigns timestamps. A 409 indicates a duplicate, conflict or validation error. A 503 leaves the result uncertain. Re-read the collection before retrying.

## Build and test

Use Linux with Git, Node 24, npm, bash, curl, tar, sha256sum and Hugo Extended 0.147.9. Run npm ci, npm run check and npm test. The integration test uses git http-backend on loopback. The backup test replaces the upload endpoint and verifies decryption. Neither test provisions cloud resources.

Run npm run docs to fetch a pinned Lotus Docs archive, verify its checksum and compile with Bootstrap from the npm lockfile. The output is docs/public. To host the manual separately on Cloudflare Pages, use the repository root, build command npm ci && npm run docs, output docs/public and HUGO_VERSION set to 0.147.9 with the extended build. The root redirects to /docs/. For the combined deployment npm run build embeds the manual under /docs/.

## Customize

Change --bg, --panel, --line, --text, --muted and --green in src/style.css. Keep visible focus and readable text at narrow widths. Match the manifest theme color and HTML theme-color meta tag. For the manual edit docs/hugo.toml and docs/assets/docs/js/darkmode-init.js. Avoid editing downloaded theme files.

## Release 0.1.0

Initial personal edition with Git writes, Access authentication, optional cache and encrypted snapshots, browser preview, PWA installation and share links. Test against a disposable Artifacts repository before adopting it for irreplaceable data.
