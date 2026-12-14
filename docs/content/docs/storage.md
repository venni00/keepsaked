---
title: Git storage
description: Inspect Markdown files, conflicts, history and recovery.
weight: 4
icon: history
---
## File layout

Each bookmark lives at bookmarks/YYYY/MM/UUID.md. The creation month is UTC. IDs are random UUIDs. Moving or renaming a file independently of its metadata breaks validation. The body contains the note. The header uses TOML with quoted ISO timestamps.

```toml
+++
id = "a733a38f-a037-4bd4-8db8-f3d4c4ac3853"
url = "https://example.org/"
title = "Reading list"
tags = ["docs", "web"]
starred = true
unread = false
created = "2026-12-14T18:30:00.000Z"
updated = "2026-12-14T18:30:00.000Z"
+++

Revisit the **deployment** section.
```

URLs require HTTP or HTTPS without embedded credentials. URL length is limited to 4096 characters, title to 500 and note to 20000. Each of up to 50 tags may contain 64 characters. The app lowercases tags, strips a leading hash and deduplicates them. Duplicate detection compares serialized URLs including fragments and query strings.

## Concurrent edits

Each request supplies the last observed main SHA. The Worker clones main in a temporary memory filesystem, checks the base, stages the file and creates a commit. It pushes without force, then reads back the remote head. An unrelated concurrent update can also cause a conflict. Refresh, compare the revision and reapply your change. A timeout after a successful push is possible. Check history before repeating the operation.

## Recover one entry

Select **History**, open the revision before the unwanted change and select **Restore** beside the link. This writes a new commit on top of the current branch. It leaves other entries in place. Restoring a deleted ID assigns a new creation time. The UI displays the latest 50 commits. To inspect older data, clone the private repository using a read token and run these commands inside it.

```sh
git log --oneline -- bookmarks/
git show REVISION:bookmarks/YYYY/MM/UUID.md
```

## Operating limits

The current version targets small personal collections. Writes clone the whole branch and read all bookmarks. Memory, CPU and Git transfer costs grow with history. Search runs in the browser. Keep binaries and webpage archives out of this repository. Deletion does not purge Git objects, backup copies or existing clones.
