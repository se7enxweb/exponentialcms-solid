# Performance

**What this is.** What makes Exponential-backed Solid pages fast or slow, and what this package does about it.
**When to use it.** Pages feel slow, the CMS is busy, or you plan a CDN.

Quick example, the cheapest public page: a persisted query in a server function, tagged for the CDN.

```ts
import { query } from '@solidjs/router';
import { getRequestEvent } from 'solid-js/web';
import { withCacheTagHeaders } from '@exponentialcms/solid';

export const loadArticles = query(async () => {
  'use server';
  const result = await client.persisted<{ children: { nodes: { name: string }[] } }>('articles', { limit: 10 });
  const event = getRequestEvent();
  if (event) withCacheTagHeaders(event, result.cacheTags, 'cloudflare');
  return result.data;
}, 'articles');
```

## What this package does

- **Aborts stale requests**: a changed variable cancels the request before, so fast typing or navigation does not
  queue requests at the CMS.
- **Holds queries back** while variables are `null`/`false`: no request with an incomplete key.
- **No extra work**: the helpers are thin; there is no client-side cache and no schema parsing.

## What you do, in order of effect

1. **Cache at the CDN** by tag, purge by webhook ([caching.md](caching.md)): a cached page costs the CMS nothing.
2. **Persisted queries** for public pages (`client.persisted()` in server functions): the CMS answers them from its
   response cache in about a millisecond. `createExponentialQuery()` always sends query text (`execute()`).
3. **One query per page**: aliases and fragments fetch page, menu and footer at once; the CMS batches it.
4. **Ask for what you render**; leave out `totalCount` unless shown; small `limit`s on nested lists.
5. **Image aliases you use** only: `variations(aliases: [...])`.
6. **Do not create a query per list item**: query the list with its fields once.
7. **Mind the anonymous rate limit** (120 requests a minute per IP): every server render from one host shares it.
   Cache, persist, or use a key on the server.

## Hydration

With SSR, the answer is serialized into the page and reused when hydrating: no second request. A query created only
in the browser (`onMount`, client-only routes) costs one request per visit.

## Measuring

The client's `middleware` (`onResponse`: `durationMs`, `X-GraphQL-Cache`) measures every request. In the browser,
the Network panel shows aborted requests as cancelled: that is the abort logic working.
