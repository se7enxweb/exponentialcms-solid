# 06: Cache tags of a server function

**Shows:** `withCacheTagHeaders()`, `CacheTagHeaderOptions`, `RequestEventLike`, `HeadersLike`.

```bash
npm run build && npm run examples -- 06
```

In SolidStart:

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

| Situation | Result |
|---|---|
| normal response | tags joined into the CDN's header |
| request with the preview cookie | `Cache-Control: private, no-store`, no CDN cache or tag header, `Vary: Cookie` |
| response sets a cookie | made private, as a preview |
| `Cache-Control` already `private` or `no-store` | no CDN cache or tag header, `{}` returned |
| `event.response.status` not 2xx | untouched, `{}` returned |
| more than one header of tags | tag header removed, `overflowCacheControl` (default `no-store`) set, for the rest of the request |
