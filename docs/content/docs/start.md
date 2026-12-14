---
title: First bookmark
description: Try the browser edition and check the first Git commit.
weight: 1
icon: bookmark
---
## Try the preview

Open **Add link**, enter a complete URL, add tags separated by spaces and choose **Save & commit**. Check the short SHA in the footer. Open **History** and select the top commit to inspect the collection at that point.

The browser edition starts with eight examples. It stores a Git repository in IndexedDB on this device, scoped to this origin and browser profile. Private browsing, site-data cleanup or changing domains can hide or remove the collection. Use **Settings → Export JSON** before leaving the preview. Only use sample links here.

## Run locally

Install Node 24 and npm. In the repository root run the following commands.

```sh
npm ci
npm run dev
```

Open the printed localhost address. This development command selects browser storage. It has no login and requires a secure context or localhost for Web Locks. Keep it on loopback. For authenticated use follow [Cloudflare deployment](../deployment/).

## What a commit means

In production the API verifies the new remote head before returning success. Browser Git confirms a local commit only. Both editions share the same Markdown format. Deletion leaves old revisions in history.
