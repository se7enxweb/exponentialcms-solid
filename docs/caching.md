# Caching and revalidation

**What this is.** How Exponential's cache tags travel through a SolidStart app: from the answer of a query, into the
response's CDN header, and out again when a webhook purges them. **When to use it.** Any SolidStart site behind a CDN
or with a cache of its own.

Quick example, the whole loop in two files:

```ts
// a server function: tag the response with what it shows
import { query } from '@solidjs/router';
import { getRequestEvent } from 'solid-js/web';
import { withCacheTagHeaders } from '@exponentialcms/solid';

export const loadPage = query(async (alias: string) => {
  'use server';
  const result = await client.execute(PAGE, { alias });
  const event = getRequestEvent();
  if (event) {
    event.response.headers.set('Cache-Control', 'public, s-maxage=600');
    withCacheTagHeaders(event, result.cacheTags, 'cloudflare');
  }
  return result.data;
}, 'page');
```

```ts
// src/routes/api/revalidate.ts: purge what an event concerns
import { exponentialWebhookRoute } from '@exponentialcms/solid';
export const POST = exponentialWebhookRoute({ secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me', invalidate: (tags) => cdn.purgeTags(tags) });
```

## The tags

Every answer names what it shows in `X-Exponential-Cache-Tags`; `ClientResult.cacheTags` has them:

| Tag | Named for |
|---|---|
| `ez-all` | every answer |
| `c<object>`, `ct<class>`, `s<section>` | a content object, its class, its section |
| `l<node>`, `pl<parent>`, `p<node>` | the location, its parent (and lists below it), every node of the path |
| `dq` | a search |

A webhook event becomes `c<objectId>`, `l<nodeId>`, `pl<parent>`, `l<parent>`, `p<parent>` and `dq`; `clear` becomes `ez-all`.

## The three places a cache can be

| Cache | Tag it with | Purge it with |
|---|---|---|
| a CDN in front of SolidStart | `withCacheTagHeaders()` in server functions and page renders | the CDN's purge API in `invalidate` |
| your own server cache (a `Map`, Redis, KV) | store the answer under `result.cacheTags` | delete by tag in `invalidate` |
| the browser | nothing to tag; `createExponentialQuery()` asks the site each time it runs | `refetch()`, or navigation |

`createExponentialQuery().cacheTags()` exposes the tags in the browser, for your own client-side cache or for
debugging. On the server it stays `[]`; use server functions there.

## A server-side cache with tags

```ts
import type { ClientResult } from '@exponentialcms/client';
import { exponentialWebhookRoute } from '@exponentialcms/solid';

const entries = new Map<string, { data: unknown; tags: string[] }>();
async function cached<T>(key: string, run: () => Promise<ClientResult<T>>): Promise<T> {
  const hit = entries.get(key);
  if (hit) return hit.data as T;
  const result = await run();
  entries.set(key, { data: result.data, tags: result.cacheTags });
  return result.data;
}
export const POST = exponentialWebhookRoute({
  secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me',
  invalidate: (tags) => {
    for (const [key, entry] of entries) if (entry.tags.some((t) => tags.includes(t))) entries.delete(key);
  },
});
await cached('home', () => client.execute('{ node(urlAlias: "/") { name } }'));
```

On serverless presets each instance has its own memory: use a shared store (KV, Redis).

## Rules

- Set `Cache-Control` and the status before `withCacheTagHeaders()`: it never tags a private response, one that sets
  a cookie, or one whose status is not 2xx, and strips every CDN cache header from a private one.
- Previews are made private automatically (no CDN cache or tag header, `Vary: Cookie`) when the request has the
  preview cookie.
- Prefix tags per site in a shared CDN zone, with the same prefix in the webhook route (`tagPrefix`).
- Always keep a fallback lifetime (`s-maxage`): a missed webhook must not mean stale forever.
- Pages built from a search are tagged `dq`; purge `dq` on every event, or keep their lifetime short.
