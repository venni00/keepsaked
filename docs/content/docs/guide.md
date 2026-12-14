---
title: Everyday use
description: Search, organize, capture and transfer links.
weight: 7
icon: search
---
## Capture

Use the plus button for manual entry. A blank title falls back to the hostname. No server-side page fetch is performed. To capture titles automatically, copy the bookmarklet in Settings and paste it as the address of a browser bookmark. Run it on a normal webpage. It passes the URL, document title and selected text into a new draft. Some pages prohibit bookmarklets. Use [the iOS shortcut](../ios/) on mobile.

The star toggles favourites. A small clock indicates an unread bookmark. The three-dot menu edits a link or deletes it after confirmation. Opening a link leaves its unread flag unchanged.

## Search

Terms are case-insensitive and combined with AND. Click a hostname or tag to start a filter. The sort selector changes the order without modifying the repository.

| Query | Results |
|---|---|
| freebsd jail | Both words across URL, title, note or tags |
| #unix -#work | Exact unix tag without work |
| domain:github.com | Hostname contains github.com |
| is:unread is:starred | Flagged reading list |
| after:2026-01-01 before:2026-02-01 | UTC creation dates strictly between those days |

## Keyboard

Press / to search or n to add. Use j and k to select a row. Enter opens the selection, e edits, s stars, r toggles unread and y copies the URL. In the editor press Command or Control plus Enter to commit. Escape closes the dialog. Use ? for help.

## Transfer

Export JSON for bookmarks with tags and notes. HTML export preserves titles and links for browsers. Import accepts keepsaked JSON or browser HTML with a lowercase .html extension. Each accepted row makes a separate commit. Imports are sequential and can be partially complete after a failure. Check History, correct the source and retry. The importer skips known IDs and URLs and resets timestamps.
