# Changelog

## 1.0.3 (2026-12-10)

- Updated: Published from GitHub Actions with npm provenance: the package page on npmjs.com links the commit
  and the workflow run that built this version. The code is the same as in 1.0.2.

## 1.0.2 (2026-12-09)

The first release on npm. The GitHub tag v1.0.0 marks an earlier state of this work and was never published
to npm; everything since the start of the package is listed here.

- Added: the components `RichText` (rich text as Solid elements, no `innerHTML`; your link, embed and custom-tag
  components) and `ExpImage` (an image alias with width, height, srcset, sizes, lazy loading), written without JSX so
  they need no compiler of their own; tested in the browser build and with `renderToString` of the server build.
- Updated: README follows the package standard (install, quick start, API reference, configuration, errors,
  runtime compatibility with what CI really tests, security, related packages, documentation, contributing).
- Updated: The license expression is `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`, in that order everywhere.
  LICENSING.md explains the choice, the texts are in the root (LICENSE-*) and in LICENSES/ with REUSE.toml, so
  GitHub and npm both detect the licenses.
- Added: CONTRIBUTING.md, and the release workflow: a tag `v<version>` on main publishes the package to npm with
  provenance after the release gates (metadata, license, docs, npm pack contents, publint, Are the types wrong?).
- Updated: `withCacheTagHeaders()` never makes a response more public than it is: a response that sets a cookie is
  made private like a preview, a response whose `event.response.status` is not 2xx is not tagged, and a preview or
  private response loses every CDN cache header (`CDN-Cache-Control`, `Surrogate-Control` ...) and gets
  `Vary: Cookie`.
- Updated: The tests and examples run against the current client and rich text packages.
- Updated: documentation: a guide per topic (getting started, installation, configuration, authentication, errors,
  caching, SSR/streaming/edge, languages, testing, security, performance, troubleshooting, FAQ, upgrading, maintainers,
  glossary), deep dives on queries, server functions, routes, rich text and images, an API reference generated from
  TSDoc, and 9 runnable examples; CI type-checks every code block of the documentation and runs the examples.
- Added: `createExponentialQuery()`: a query as a Solid resource whose source is the variables, the request before
  aborted, the cache tags of the answer as a signal; `exponentialFetcher()` for the same logic without Solid.
- Added: `exponentialWebhookRoute()`, `exponentialPreviewRoute()`, `exponentialPreviewExitRoute()` and
  `previewTokenOf()`: SolidStart routes on the client's webhook receiver and preview handlers.
- Added: `withCacheTagHeaders()`: the CDN tag header of a response, joined over several calls, and never on a preview.
- Added: `richTextHtml()` and `imageProps()`: safe HTML of a rich text for `innerHTML` and the props of an image alias.
