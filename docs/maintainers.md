# Maintainer guide

**What this is.** How `@exponentialcms/solid` is built, tested, documented and released. **When to use it.** Before a
pull request, and before every release.

Quick example, the full local check of CI:

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run check:cjs && npm run docs:check && npm run examples && npm pack --dry-run
```

## Architecture

```text
src/
  index.ts     the public API
  fetcher.ts   exponentialFetcher(): abort the request before, track the latest (no Solid)
  query.ts     createExponentialQuery(): createResource + fetcher + a cacheTags signal
  start.ts     SolidStart helpers: webhook and preview routes, previewTokenOf, withCacheTagHeaders
  render.ts    richTextHtml(), imageProps(): no JSX, so no Solid compiler needed
test/          node:test, run with --conditions=browser (Solid's reactive build)
examples/      runnable examples against examples/_mock; 05 runs with the server build
scripts/       build, CommonJS check, docs and examples tooling
```

Design rules:

- **No JSX in the package**: functions that return strings and props.
- **No SolidStart import**: route and event types are structural.
- **The client does the work**: routes and image/rich-text helpers wrap the client's and rich text package's
  framework-neutral functions; fix behavior there first.
- **Safe defaults**: previews private, untagged; stale requests aborted.

## Scripts

| Script | Does |
|---|---|
| `build` | ESM and CommonJS builds into `dist/` |
| `typecheck`, `lint` | `tsc --noEmit`; ESLint strict |
| `test` | compiles `test/` and runs it with `--conditions=browser` |
| `check:cjs` | loads the CommonJS build |
| `docs:api` | regenerates `docs/api-reference.md` from TSDoc |
| `docs:check` | fails on a stale API reference, an export without an `@example`, or an unclosed example fence; then compiles every TS/TSX block of the README, docs and example READMEs (Solid JSX via `scripts/doc-check.config.json`; ambient names in `scripts/doc-*.d.ts`) |
| `examples` | compiles and runs `examples/*/main.ts` (browser condition unless the file starts with `// node-conditions: server`) |

`docs:check` and `examples` import the package by its name, resolved to `dist/`: build first.

## CI

`.github/workflows/ci.yml` runs on Node 20, 22, 24: lint, typecheck, test, build, check:cjs, docs:check, examples,
pack --dry-run. `live.yml` runs a daily smoke test against a live Exponential 6 site.

## Adding things

- **An option**: add it with TSDoc (default stated), pass it through, test it, document it in
  [configuration.md](configuration.md), and add or extend an example.
- **A CDN**: the header names come from the client (`cdnCacheTagHeaders()`); add the CDN there first, then to
  `TAG_HEADER` in `start.ts` and to the tables.
- **A new helper**: export from `index.ts`, TSDoc with a ` ```ts ` `@example`, an example directory with README and
  assertions, a section in a guide, a `CHANGELOG.md` line.
- **A datatype or field**: nothing here: the package is schema-agnostic. Value formats belong to
  `@exponentialcms/datatypes`, generated types to `@exponentialcms/codegen`.
- **Regenerating from the schema**: not applicable; app types come from `@exponentialcms/codegen`.

## Known limits worth fixing

- `withCacheTagHeaders()` tags responses with `Set-Cookie` and non-2xx responses, and on previews removes only its
  own tag header (other CDN cache headers stay, no `Vary: Cookie`). The client's `applyCacheTags()`/`makePrivate()`
  do it fully; switching to them is a behavior change for a minor release with a changelog note.
- `createExponentialQuery()` cannot use persisted queries.
- The dev dependencies pin client 95b848d and richtext d40fa8c; bump them to current commits.

## Release checklist

A published version is permanent: never move a tag or re-publish.

1. Choose the version by [upgrading.md](upgrading.md); check existing tags (`git tag -l 'v*' --sort=version:refname`)
   and `npm view @exponentialcms/solid versions`.
2. Bump `package.json` and the `CHANGELOG.md` heading in one commit.
3. Full check on a clean checkout; CI green on `main`.
4. `npm pack` and inspect the tarball.
5. A maintainer tags, publishes and creates the GitHub release. Agents never publish or tag.
