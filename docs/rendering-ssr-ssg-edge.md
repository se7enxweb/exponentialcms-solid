# SSR, streaming, prerendering and the edge

**What this is.** How `@exponentialcms/solid` behaves in each rendering mode of Solid and SolidStart: client-only,
server rendering, streaming, prerendering, and edge presets. **When to use it.** Choosing where queries run and how
pages are cached.

Quick example, a page whose data loads on the server with tags and streams the rest:

```tsx
import { createAsync, query } from '@solidjs/router';
import { getRequestEvent } from 'solid-js/web';
import { withCacheTagHeaders } from '@exponentialcms/solid';

const loadTitle = query(async () => {
  'use server';
  const result = await client.execute<{ node: { name: string } | null }>('{ node(urlAlias: "about") { name } }');
  const event = getRequestEvent();
  if (event) withCacheTagHeaders(event, result.cacheTags, 'cloudflare');
  return result.data;
}, 'title');

export default function About() {
  const data = createAsync(() => loadTitle(), { deferStream: true });
  return <h1>{data()?.node?.name}</h1>;
}
```

## The modes

| Mode | Where the query runs | Tags for a CDN | Use |
|---|---|---|---|
| client-only (`ssr: false`, SPA) | browser, `createExponentialQuery()` | none (no server response) | dashboards, signed-in tools |
| SSR (`renderToStringAsync`) | server, then hydrated | `withCacheTagHeaders()` in server functions | public pages behind a CDN |
| streaming SSR (SolidStart default) | server; the shell streams first | only before the stream starts: `deferStream: true` | most pages |
| prerendering (`server.prerender`) | at build time | none needed: the files are static | marketing pages, docs |
| edge presets (Cloudflare, Vercel Edge, Netlify Edge, Deno) | an edge isolate | as SSR | latency-sensitive pages |

## SSR and hydration

`createExponentialQuery()` inside `<Suspense>` is awaited on the server; the answer is serialized into the page and
reused when the browser hydrates (`ssrLoadFrom: 'server'`, the default), so the browser does not ask again. Example 05
renders this way. Two server differences: `cacheTags()` stays `[]`, and the abort-on-change logic is not needed (the
variables do not change during one render).

## Streaming and headers

Headers (tags, `Cache-Control`, status) can only be set before the first byte is sent. Load what decides them with
`deferStream: true` (on `createAsync`, or `resource: { deferStream: true }` on `createExponentialQuery()`), or in the
route's `preload`. A tag added after the stream started is lost.

## Prerendering

Prerendered pages call the CMS at build time. Rebuild on publish: point a webhook at a route that triggers your
host's build hook (verify the signature first: use `exponentialWebhookRoute()` with `invalidate` calling the hook).

## The edge

The package uses only Web APIs and `solid-js`, so every SolidStart preset works. On the edge:

- keys come from the platform's secrets (`process.env` or the platform's binding), never from `VITE_*`;
- the webhook route's duplicate memory lasts as long as one isolate;
- for an edge cache with tags at the CDN, `@exponentialcms/edge` adds a cache layer.

## The browser

`createExponentialQuery()` in the browser needs an anonymous client and CORS on the site (with
`X-Exponential-Cache-Tags` among `ExposedHeaders[]`, or `cacheTags()` stays empty there too).
