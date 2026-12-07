# @exponentialcms/solid

[![CI](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md) ![npm: not published yet](https://img.shields.io/badge/npm-not%20published%20yet-lightgrey)

SolidJS and SolidStart integration for the [Exponential CMS](https://github.com/se7enxweb/exponential): a query
resource that aborts stale requests and exposes the cache tags of its answer, the webhook and preview routes of
SolidStart, cache-tag headers for server functions, and safe rich text and image helpers. TypeScript, ESM and
CommonJS, Node 20+, no runtime dependencies.

> Status: 1.0.0, not published yet. Peers: `solid-js` 1.8 or later, `@exponentialcms/client`, `@exponentialcms/richtext`.

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

```sh
npm install @exponentialcms/client @exponentialcms/richtext @exponentialcms/solid
```

## Quick start

```tsx
// src/lib/exponential.ts
import { createClient } from '@exponentialcms/client';
export const client = createClient({ url: 'https://www.example.com', siteaccess: 'site' });

// src/routes/[...path].tsx
import { useParams } from '@solidjs/router';
import { Show } from 'solid-js';
import { createExponentialQuery, imageProps, richTextHtml } from '@exponentialcms/solid';
import { client } from '~/lib/exponential';

const PAGE = 'query ($alias: String) { node(urlAlias: $alias) { name body { xml } image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } } } }';

export default function Page() {
  const params = useParams();
  const page = createExponentialQuery<{ node: PageData | null }>(client, PAGE, () => ({ alias: params.path ?? '' }));
  return (
    <Show when={page.data()?.node}>
      {(node) => (
        <article>
          <h1>{node().name}</h1>
          <Show when={imageProps(node().image, 'i1200', { srcSetAliases: ['i480', 'i1200'], sizes: '100vw' })}>{(p) => <img {...p()} />}</Show>
          <div innerHTML={richTextHtml(node().body.xml, { resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined) })} />
        </article>
      )}
    </Show>
  );
}
```

```ts
// src/routes/api/revalidate.ts
import { exponentialWebhookRoute } from '@exponentialcms/solid';
export const POST = exponentialWebhookRoute({ secret: process.env.EXPONENTIAL_WEBHOOK_SECRET!, invalidate: (tags) => cdn.purgeTags(tags) });

// src/routes/api/preview.ts: /api/preview?token=<preview token>&to=/news/a
import { exponentialPreviewRoute } from '@exponentialcms/solid';
export const GET = exponentialPreviewRoute({ client });
```

## API

| Export | What it does |
|---|---|
| `createExponentialQuery(client, document, variables?, options?)` | `{ data, cacheTags, refetch }`: a `createResource` whose source is the variables (a value or an accessor; `false`/`null` waits); the request before is aborted |
| `exponentialFetcher(client, document)` | the framework-free part: `fetch()` aborts the one before, `isLatest()`, `abort()` |
| `exponentialWebhookRoute(options)` | a SolidStart `POST` route of Exponential's webhooks (signature over the raw body, duplicates dropped) |
| `exponentialPreviewRoute({ client })` | a `GET` route that checks a preview token, keeps it in an HttpOnly cookie and redirects on this site only |
| `exponentialPreviewExitRoute()` | a `GET` route that ends the preview |
| `previewTokenOf(event)` | the preview token of the request's cookie, or undefined |
| `withCacheTagHeaders(event, tags, cdn?, options?)` | writes or joins the CDN tag header (`cloudflare`, `fastly`, `netlify`, `akamai`, `exponential`) on `getRequestEvent()`'s response; a preview request is made `private, no-store` instead, and tags too long for one header give no tag header and `no-store` (option `overflowCacheControl`) |
| `richTextHtml(xmlOrDocument, options?)` | safe HTML of a rich text for `innerHTML` |
| `imageProps(image, alias, options?)` | the props of an `<img>` of one image alias, or null |

The SolidStart types are structural (`{ request: Request }`, `{ response: { headers } }`): nothing of SolidStart is
imported.

## Why no JSX components

Solid's JSX is compiled by Solid's own compiler, and a library that ships JSX ties its users to one build setup. This
package ships functions instead: `richTextHtml()` gives a string for `innerHTML`, and `imageProps()` gives props to
spread on `<img>`.

## Security

- `richTextHtml()` escapes every text and attribute and keeps links with a safe scheme only, so its output is safe for
  `innerHTML`. HTML of your own `renderEmbed` or `renderCustom` is inserted as it is: escape what you put in it.
- `imageProps()` returns null for a `javascript:` or `data:` address.
- The webhook route reads the raw body and checks the HMAC before anything is purged.
- The preview route sets an HttpOnly, SameSite=Lax cookie, answers `no-store` and redirects to paths of this site
  only. A request with the preview cookie is never tagged for a CDN: `withCacheTagHeaders()` makes it
  `private, no-store`.
- Values travel as GraphQL variables. In the browser, use an anonymous client: an API key in a bundle is public.

More in [docs/guide.md](docs/guide.md).

## Features

- **Queries as Solid resources** (`createExponentialQuery`): reactive variables, the request before aborted on every
  change, queries held back while variables are `null`, the cache tags of the latest answer as a signal, SSR and
  hydration through `createResource`.
- **A framework-free fetcher** (`exponentialFetcher`) with abort and "latest answer" tracking, for `query()` of
  `@solidjs/router` or any code.
- **SolidStart routes**: the webhook route (signature over the raw body, duplicates dropped, cache tags purged) and the
  preview enter and exit routes (HttpOnly cookie, on-site redirects, `no-store`).
- **Cache tags for CDNs** from server functions (`withCacheTagHeaders`): Cloudflare, Fastly, Netlify, Akamai; joined
  per request, previews made private, overflows handled.
- **Safe rich text and images** without JSX components: `richTextHtml()` for `innerHTML`, `imageProps()` to spread on
  `<img>`.

## Compatibility

| | Supported | Tested in CI |
|---|---|---|
| Node.js | 20, 22, 24 | yes |
| `solid-js` | 1.8 or later | 1.9 (browser and server builds) |
| SolidStart | 1.x (structural types; any router that hands a Web `Request`) | no (stand-ins) |
| Presets: node, Vercel, Netlify, Cloudflare, Deno, Bun | current | no (Web APIs only) |
| Module formats | ESM and CommonJS, typed | yes |
| Exponential | 6.0 and later, GraphQL API on | through the client's contract tests |

## Documentation

Start at **[docs/README.md](docs/README.md)**: reading paths for beginners, framework developers, operations and
maintainers.

| | |
|---|---|
| [Getting started](docs/getting-started.md), [Installation](docs/installation.md), [Configuration](docs/configuration.md) | set up and every option |
| [Queries](docs/queries.md), [Server functions](docs/server-functions.md), [Routes](docs/routes.md), [Rich text and images](docs/rich-text-and-images.md) | deep dives |
| [API reference](docs/api-reference.md) | every export, generated from the source |
| [Caching](docs/caching.md), [SSR, streaming and the edge](docs/rendering-ssr-ssg-edge.md), [Errors](docs/errors-and-retries.md), [Authentication](docs/authentication.md) | guides |
| [Testing](docs/testing.md), [Security](docs/security.md), [Performance](docs/performance.md), [Languages](docs/i18n.md) | guides |
| [Troubleshooting](docs/troubleshooting.md), [FAQ](docs/faq.md), [Glossary](docs/glossary.md), [Exponential background](docs/exponential-background.md) | help |
| [Upgrading](docs/upgrading.md), [Maintainers](docs/maintainers.md) | policy and development |
| [Examples](examples/README.md) | 9 runnable programs |

## Development

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run check:cjs && npm run docs:check && npm run examples
```

## License

Available under the MIT License, the GNU Lesser General Public License v2.1 or later, or the GNU General Public
License v2.0 or later, at your choice: `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`.

Copyright (c) 2026 7x (se7enx.com); Copyright (C) Exponential Foundation and 7x. See [LICENSING.md](LICENSING.md)
and the license texts [LICENSE-MIT](LICENSE-MIT), [LICENSE-LGPL-2.1-or-later](LICENSE-LGPL-2.1-or-later) and
[LICENSE-GPL-2.0-or-later](LICENSE-GPL-2.0-or-later).
