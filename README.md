# @exponentialcms/solid

[![CI](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md)

SolidJS and SolidStart integration for the [Exponential CMS](https://github.com/se7enxweb/exponential), for Solid
developers who build a site on its GraphQL API: a query resource that aborts stale requests and exposes the cache tags
of its answer, the webhook and preview routes of SolidStart, cache-tag headers for server functions, and the
`RichText` and `ExpImage` components. TypeScript, ESM and CommonJS, Node 20+, no runtime dependencies.

## Install

```bash
npm i @exponentialcms/solid @exponentialcms/client @exponentialcms/richtext solid-js
```

> Not on npm yet: until the first release, install from GitHub instead:
> `npm i github:se7enxweb/exponentialcms-solid github:se7enxweb/exponentialcms-client github:se7enxweb/exponentialcms-richtext solid-js`.

Peer dependencies: `solid-js` ^1.8.0, `@exponentialcms/client` ^1.0.0, `@exponentialcms/richtext` ^1.0.0. SolidStart
1.x for the routes (not a dependency: the types are structural). Exponential 6.0 or later with the GraphQL API
switched on. More: [docs/installation.md](docs/installation.md).

New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md)
runs Exponential 6 in a container and puts a typed query on a page.

## Quick start

```tsx
// src/lib/exponential.ts
import { createClient } from '@exponentialcms/client';
export const client = createClient({ url: 'https://www.example.com', siteaccess: 'site' });

// src/routes/[...path].tsx
import { useParams } from '@solidjs/router';
import { Show } from 'solid-js';
import { createExponentialQuery, ExpImage, RichText } from '@exponentialcms/solid';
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
          <ExpImage image={node().image} alias="i1200" srcSetAliases={['i480', 'i1200']} sizes="100vw" />
          <RichText xml={node().body.xml} headingOffset={1} resolveLink={(l) => (l.nodeId ? `/node/${l.nodeId}` : undefined)} />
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

### Components without a compiler of their own

`RichText` and `ExpImage` are written with `createComponent` and `Dynamic` of `solid-js/web` instead of JSX, so the
package needs no Solid compiler in your build and runs in the browser and in server rendering alike. They are the
Solid form of the `RichText` and `ExpImage` of `@exponentialcms/react`. Use them as JSX in your app, or without JSX:
`createComponent(RichText, { xml })`. `richTextHtml()` and `imageProps()` stay for code that wants plain values.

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
- **Rich text and image components**: `RichText` renders rich text as Solid elements (no `innerHTML`; links checked,
  your components for links, embeds and custom tags), `ExpImage` an image alias with width, height, srcset and lazy
  loading. Plain-value helpers too: `richTextHtml()` for `innerHTML`, `imageProps()` to spread on `<img>`.

## API reference

Every export with its signature and an example: [docs/api-reference.md](docs/api-reference.md) (generated from the
TSDoc of the source by `npm run docs:api`).

| Export | What it does |
|---|---|
| `createExponentialQuery(client, document, variables?, options?)` | `{ data, cacheTags, refetch }`: a `createResource` whose source is the variables (a value or an accessor; `false`/`null` waits); the request before is aborted |
| `exponentialFetcher(client, document)` | the framework-free part: `fetch()` aborts the one before, `isLatest()`, `abort()` |
| `exponentialWebhookRoute(options)` | a SolidStart `POST` route of Exponential's webhooks (signature over the raw body, duplicates dropped) |
| `exponentialPreviewRoute({ client })` | a `GET` route that checks a preview token, keeps it in an HttpOnly cookie and redirects on this site only |
| `exponentialPreviewExitRoute()` | a `GET` route that ends the preview |
| `previewTokenOf(event)` | the preview token of the request's cookie, or undefined |
| `withCacheTagHeaders(event, tags, cdn?, options?)` | writes or joins the CDN tag header (`cloudflare`, `fastly`, `netlify`, `akamai`, `exponential`) on `getRequestEvent()`'s response; a preview request is made `private, no-store` instead, and tags too long for one header give no tag header and `no-store` (option `overflowCacheControl`) |
| `RichText` (`RichTextProps`, `RichTextComponents`) | a component: rich text as Solid elements, no HTML string; your link, embed and custom-tag components |
| `ExpImage` (`ExpImageProps`) | a component: an `<img>` of one image alias with width, height, srcset, sizes, lazy loading |
| `richTextHtml(xmlOrDocument, options?)` | safe HTML of a rich text for `innerHTML` |
| `imageProps(image, alias, options?)` | the props of an `<img>` of one image alias, or null |

The SolidStart types are structural (`{ request: Request }`, `{ response: { headers } }`): nothing of SolidStart is
imported.

## Configuration

The main options; every option with its full description: [docs/configuration.md](docs/configuration.md).

| Function / component | Option | Type | Default |
|---|---|---|---|
| `createExponentialQuery` | `variables` | a value or an accessor; `false` / `null` waits | none |
| `exponentialWebhookRoute` | `secret`, `invalidate` | `string`, `(tags, event) => void \| Promise<void>` | (required) |
| `exponentialPreviewRoute` | `client` | `Pick<ExponentialClient, 'request'>` | (required) |
| `withCacheTagHeaders` | `cdn` | `'cloudflare' \| 'fastly' \| 'netlify' \| 'akamai' \| 'exponential'` | `exponential` |
| `withCacheTagHeaders` | `overflowCacheControl` | `string` | `no-store` |
| `RichText` | `xml` / `document` | `string \| null \| undefined` / `RichTextDocument` | none (renders nothing) |
| `RichText` | `resolveLink`, `links` | function, `RichTextLink[]` | the stored `href` |
| `RichText` | `link`, `embed`, `custom` | functions returning `JSX.Element` | `<a>`, nothing, a `data-custom` wrapper |
| `RichText` | `headingOffset` | `number` | `0` |
| `ExpImage` | `image`, `alias` | `ImageValueLike \| null \| undefined`, `string` | (required) |
| `ExpImage` | `srcSetAliases`, `sizes`, `class`, `alt` | `string[]`, `string`, `string`, `string` | `[]`, none, none, `''` |
| `ExpImage` | `loading` | `'lazy' \| 'eager'` | `'lazy'` |

## Errors

The package defines no error classes of its own. More: [docs/errors-and-retries.md](docs/errors-and-retries.md).

| Error | When | Where |
|---|---|---|
| client errors (`ExponentialError` subclasses) | a query failed | `page.data.error` (`page.data.state === 'errored'`); thrown by `page.data()` in a reading scope: use an `<ErrorBoundary>` |
| `ExponentialAbortError` | a newer request replaced the one before | nowhere: an aborted request never updates the resource |
| `TypeError` | building the webhook route with an empty secret; a `prefix` of `withCacheTagHeaders` with other characters than letters, digits, `_ . -` | when the route is created / when called |
| `401` / `405` / `413` | the webhook route: a bad signature or stale timestamp, another method, a body over the limit | the HTTP answer |
| `XmlParseError` (of `@exponentialcms/richtext`) | `RichText` or `richTextHtml()` got XML that does not parse | thrown while rendering: use an `<ErrorBoundary>` |

## Runtime compatibility

| Runtime | Supported | Tested in CI |
|---|---|---|
| Node.js 20, 22, 24 | yes | yes |
| `solid-js` 1.8 or later | yes | yes with 1.9: the browser build (components rendered into a linkedom document) and the server build (`renderToString`) |
| SolidStart 1.x | yes (structural types; any router that hands a Web `Request`) | not tested in CI: stand-ins of its events |
| Presets: node, Vercel, Netlify, Cloudflare, Deno, Bun | current | not tested in CI: Web APIs only |
| Module formats | ESM and CommonJS, typed | yes |
| Exponential | 6.0 and later, GraphQL API on | through the client's contract tests |

## Security

- **API keys stay on the server**: in the browser, use an anonymous client (an API key in a bundle is public); keep
  keys and the webhook secret in server functions and API routes.
- `RichText` builds Solid elements: every text is a text node, link addresses pass `safeHref` (unsafe ones become
  text), `target="_blank"` links get `rel="noopener noreferrer"`; `ExpImage` refuses `javascript:` and `data:`
  addresses and writes sizes only as positive integers.
- `richTextHtml()` escapes every text and attribute and keeps links with a safe scheme only, so its output is safe for
  `innerHTML`. HTML of your own `renderEmbed` or `renderCustom` is inserted as it is: escape what you put in it.
- `imageProps()` returns null for a `javascript:` or `data:` address.
- The webhook route reads the raw body and checks the HMAC before anything is purged.
- The preview route sets an HttpOnly, SameSite=Lax cookie, answers `no-store` and redirects to paths of this site
  only. A request with the preview cookie is never tagged for a CDN: `withCacheTagHeaders()` makes it
  `private, no-store`.
- Values travel as GraphQL variables. In the browser, use an anonymous client: an API key in a bundle is public.

More in [docs/security.md](docs/security.md) and [docs/guide.md](docs/guide.md).

## Related packages

- [@exponentialcms/client](https://github.com/se7enxweb/exponentialcms-client): the GraphQL client, cache tags, webhooks, previews.
- [@exponentialcms/richtext](https://github.com/se7enxweb/exponentialcms-richtext): the rich text parser and HTML renderer.
- [@exponentialcms/query](https://github.com/se7enxweb/exponentialcms-query): a query cache shared by components.
- [@exponentialcms/react](https://github.com/se7enxweb/exponentialcms-react): the same components for React.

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

Exponential itself: [doc.exponential.earth](https://doc.exponential.earth/) and
[github.com/se7enxweb/exponential](https://github.com/se7enxweb/exponential).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The checks CI runs:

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
