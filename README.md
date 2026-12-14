# keepsaked

A single-user bookmark manager that commits one Markdown file to Git on each save. Inspired by Betula and Espial.

Search titles, URLs, notes and tags. Star favourites, keep a reading list, inspect earlier revisions and restore individual entries. Capture links using a bookmarklet or the [iOS Share Sheet](docs/content/docs/ios.md).

## Try it

With Node 24 and Git installed, run the following locally.

```sh
npm ci
npm run dev
```

This runs the sample collection in browser Git. It has no application login or remote sync. Keep the development server on loopback.

## Host it

Follow the [deployment guide](docs/content/docs/deployment.md) to configure Cloudflare Access and a private Artifacts repository. The production build combines Workers Static Assets and a Hono API at one origin. Keep all personal data separate from this public source tree.

- [Configuration](docs/content/docs/configuration.md)
- [Storage and conflicts](docs/content/docs/storage.md)
- [Encrypted S3 backups](docs/content/docs/backups.md)
- [Using keepsaked](docs/content/docs/guide.md)
- [API, tests and Hugo Lotus Docs](docs/content/docs/development.md)

Version 0.1 targets small collections. It clones main into memory for each write. Browser search operates on a full snapshot. D1 caching is optional. Test account limits and restore procedures with disposable data first.

## Documentation site

The [GitHub Pages manual](https://venni00.github.io/keepsaked/docs/) builds from the docs directory. The Publish documentation workflow publishes updates to main and can also run manually.

## Verify

Use Hugo Extended 0.147.9 on Linux for the manual and combined builds.

```sh
npm run check
npm test
npm run build
npx wrangler deploy --dry-run
```

Report security issues privately to the maintainer. Never include personal URLs, tokens or exports in public issues.
