# Cache tags in server functions (deep dive)

**What this is.** `withCacheTagHeaders()`: tagging the response of a SolidStart server function or page with the
purge tags of the content it shows, safely, so a CDN can cache it and a webhook can purge exactly it. **When to use
it.** Any SolidStart app behind a CDN that purges by tag.

Quick example:

```ts
import { query } from '@solidjs/router';
import { getRequestEvent } from 'solid-js/web';
import { withCacheTagHeaders } from '@exponentialcms/solid';

export const loadPage = query(async (alias: string) => {
  'use server';
  const result = await client.execute(PAGE, { alias });
  const event = getRequestEvent();
  if (event) withCacheTagHeaders(event, result.cacheTags, 'cloudflare');
  return result.data;
}, 'page');
```

## What it does, step by step

1. Picks the CDN's header: `Cache-Tag` (cloudflare), `Surrogate-Key` (fastly), `Netlify-Cache-Tag` (netlify),
   `Edge-Cache-Tag` (akamai), `X-Exponential-Cache-Tags` (exponential, the default).
2. Validates the `prefix` (letters, digits, `_ . -`, up to 200 characters) or throws `TypeError`.
3. If the **request** carries the preview cookie (any value): sets `Cache-Control: private, no-store`, removes the
   tag header, returns `{}`.
4. If the response's `Cache-Control` already says `private` or `no-store`, or its tags overflowed earlier in this
   request: returns `{}` and changes nothing.
5. Joins the tags already in the header with the new ones (prefixed), through the client's `cdnCacheTagHeaders()`
   (which drops tags that are not plain names and de-duplicates).
6. If the result is longer than one header (16 000 characters): removes the tag header, sets
   `overflowCacheControl` (default `no-store`), and remembers the overflow for the rest of the request.
7. Otherwise writes the header and returns it.

## Order with Cache-Control

Set `Cache-Control` **before** tagging. A response that becomes private afterwards keeps its tag header: delete it
yourself.

```ts
import { getRequestEvent } from 'solid-js/web';
import { withCacheTagHeaders } from '@exponentialcms/solid';

const event = getRequestEvent();
if (event) {
  event.response.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=60');
  withCacheTagHeaders(event, ['c58', 'l60'], 'cloudflare');
}
```

## Several sites in one CDN zone

Prefix the tags here and in the webhook route alike:

```ts
import { exponentialWebhookRoute, withCacheTagHeaders } from '@exponentialcms/solid';
import { getRequestEvent } from 'solid-js/web';

const PREFIX = 'blog_';
const event = getRequestEvent();
if (event) withCacheTagHeaders(event, ['c58'], 'fastly', { prefix: PREFIX });
export const POST = exponentialWebhookRoute({ secret: 'set-me', tagPrefix: PREFIX, invalidate: (tags) => cdn.purgeTags(tags) });
```

## Results

| Situation | Headers after | Returns |
|---|---|---|
| first call | tag header with the tags | the header |
| second call, same request | tag header with both sets, de-duplicated | the joined header |
| preview cookie on the request | `Cache-Control: private, no-store`, no tag header | `{}` |
| response already private / no-store | unchanged | `{}` |
| overflow | no tag header, `Cache-Control: <overflowCacheControl>` | `{}` |
| any later call after an overflow | unchanged | `{}` |

## Limits compared with the client's applyCacheTags()

`withCacheTagHeaders()` is simpler than the client's `applyCacheTags()`. Know the differences:

| Case | `withCacheTagHeaders()` | client `applyCacheTags()` |
|---|---|---|
| response with `Set-Cookie` | tagged | made private, untagged |
| non-2xx status | tagged (it does not know the status) | skipped |
| preview / private | removes only its own tag header; other CDN cache headers (`CDN-Cache-Control` ...) stay; no `Vary: Cookie` | removes every CDN cache and tag header, adds `Vary: Cookie` |
| tags already in another CDN's header | not touched | not touched |

So: do not tag error pages or responses that set cookies; if you set CDN-specific cache headers, remove them yourself
on private responses, or use `applyCacheTags()` and `makePrivate()` of the client on `event.response.headers`
directly.

## Where to call it

- **Server functions** (`'use server'`, `query()` with `'use server'`): the response of the request that ran them.
  A server function called by client-side navigation answers its own fetch request, not a page: its tags tag that
  answer only.
- **Page renders** (a route's preload on the server): the page response.
- **API routes**: use the client's `applyCacheTags()` on the `Response` you build.
