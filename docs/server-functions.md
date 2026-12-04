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
3. If the **request** carries the preview cookie (any value), or the **response** sets a cookie (`Set-Cookie`): makes
   the response private (`Cache-Control: private, no-store`, every CDN cache header such as `CDN-Cache-Control`,
   `Surrogate-Control` or `Cloudflare-CDN-Cache-Control` removed, every tag header removed, `Vary: Cookie` added) and
   returns `{}`.
4. If its tags overflowed earlier in this request: returns `{}` and changes nothing.
5. If the response's `Cache-Control` already says `private` or `no-store`: removes every CDN cache and tag header
   (no CDN may keep it on its own) and returns `{}`.
6. If `event.response.status` is set and is not 2xx (a redirect, a 404, a 500): returns `{}` and changes nothing, so a
   purge never keeps an error page alive.
7. Joins the tags already in the header with the new ones (prefixed), through the client's `cdnCacheTagHeaders()`
   (which drops tags that are not plain names and de-duplicates).
8. If the result is longer than one header (16 000 characters): removes the tag header and every CDN cache header,
   sets `overflowCacheControl` (default `no-store`), and remembers the overflow for the rest of the request.
9. Otherwise writes the header and returns it.

## Order with Cache-Control

Set `Cache-Control` and the status **before** tagging: the function reads them to decide whether the response may be
tagged at all. A response that becomes private only after its last call keeps the tags written earlier, so decide
first and tag last.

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
| preview cookie on the request | `Cache-Control: private, no-store`, no CDN cache or tag header, `Vary: Cookie` | `{}` |
| response sets a cookie | as a preview: private, no CDN cache or tag header, `Vary: Cookie` | `{}` |
| response already private / no-store | no CDN cache or tag header; `Cache-Control` unchanged | `{}` |
| status not 2xx | unchanged | `{}` |
| overflow | no tag or CDN cache header, `Cache-Control: <overflowCacheControl>` | `{}` |
| any later call after an overflow | unchanged | `{}` |

## Compared with the client's applyCacheTags()

`withCacheTagHeaders()` follows the same rules as the client's `applyCacheTags()`: it never makes a response more
public than it is. It works on SolidStart's response stub (any object with `get`, `set` and `delete`), reads the
status from `event.response.status`, and also makes a preview request private, which `applyCacheTags()` cannot see.
Tags already in another CDN's header are not touched by either.

## Where to call it

- **Server functions** (`'use server'`, `query()` with `'use server'`): the response of the request that ran them.
  A server function called by client-side navigation answers its own fetch request, not a page: its tags tag that
  answer only.
- **Page renders** (a route's preload on the server): the page response.
- **API routes**: use the client's `applyCacheTags()` on the `Response` you build.
