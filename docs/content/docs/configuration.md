---
title: Configuration
description: Understand every runtime binding and how authentication fails closed.
weight: 3
icon: tune
---
## Application settings

The runtime reads Wrangler JSONC. TOML is used inside bookmarks. Copy the template to wrangler.local.jsonc and keep the local copy private.

| Key | Purpose |
|---|---|
| name | Worker deployment name. Use a separate name for staging. |
| main | TypeScript entry point server/worker.ts. |
| compatibility_date | Pinned Workers behavior. Test changes in staging. |
| compatibility_flags | nodejs_compat supplies Node APIs required by Git and the temporary filesystem. |
| routes | Replace bookmarks.example.com with a dedicated custom domain protected by Access. |
| workers_dev and preview_urls | Both disabled to limit alternate entry points. |
| assets | Serve dist after the authentication middleware. Keep run_worker_first enabled. |
| artifacts | Set the namespace for the ARTIFACTS binding. |
| vars.REPO | Name of the private data repository in that namespace. |
| vars.OWNER | Exact email claim accepted after signature verification. |
| vars.ACCESS_TEAM | Team slug only. For teamname.cloudflareaccess.com use teamname. |
| vars.ACCESS_AUD | Audience tag from the Access application details. |
| d1_databases | Optional DB binding for a rebuildable snapshot. |
| triggers, secrets_store_secrets | Optional scheduling and vault bindings described in [backups](../backups/). |

## Session boundary

The Worker requires the Access assertion header on every request, including HTML. It uses the team's published keys to check RS256 signatures, issuer, audience and expiration, then compares the email with OWNER. A missing assertion or bad configuration produces 401. A verified identity outside the allowlist produces 403.

Writes require application/json and an Origin matching the request URL. Browser sessions are managed by Access. Use **Settings → Sign out** when leaving a shared workstation. Generic direct OIDC and local password accounts are outside this release.

## Keep credentials separate

Artifacts issues short-lived read or write credentials inside the Worker. No Git token is sent to the frontend. Never place S3 secrets, Access tokens, private keys or personal exports in public source files, Vite variables or build logs. Protect the data repository, D1 and exports as private records.
