# @exponentialcms/solid

[![CI](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-solid/actions/workflows/live.yml)

SolidJS and SolidStart integration for the [Exponential CMS](https://github.com/se7enxweb/exponential): a query
resource that aborts stale requests and exposes the cache tags of its answer, the webhook and preview routes of
SolidStart, cache-tag headers for server functions, and safe rich text and image helpers. TypeScript, ESM and
CommonJS, Node 20+, no runtime dependencies.

> Status: 1.0.0, not published yet. Peers: `solid-js` 1.8 or later, `@exponentialcms/client`, `@exponentialcms/richtext`.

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

## License

GNU General Public License v2.0 or (at your option) any later version. Copyright (C) Exponential Foundation and 7x.
