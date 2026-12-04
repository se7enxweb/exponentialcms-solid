# Webhook and preview routes (deep dive)

**What this is.** The SolidStart API routes of this package: `exponentialWebhookRoute()` (purge on publish),
`exponentialPreviewRoute()` and `exponentialPreviewExitRoute()` (draft previews), and `previewTokenOf()`. **When to use
it.** Revalidating a cached SolidStart site, and showing editors their drafts.

Quick example, three files:

```ts
// src/routes/api/revalidate.ts
import { exponentialWebhookRoute } from '@exponentialcms/solid';
export const POST = exponentialWebhookRoute({ secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me', invalidate: (tags) => cdn.purgeTags(tags) });
```

```ts
// src/routes/api/preview.ts
import { exponentialPreviewRoute } from '@exponentialcms/solid';
export const GET = exponentialPreviewRoute({ client });
```

```ts
// src/routes/api/preview/exit.ts
import { exponentialPreviewExitRoute } from '@exponentialcms/solid';
export const GET = exponentialPreviewExitRoute();
```

The routes take SolidStart's `APIEvent` (only its `request` is read) and return a Web `Response`. They are thin
wrappers of the client's framework-neutral handlers, so their behavior is the client's: use a **current**
`@exponentialcms/client`.

## The webhook route

`exponentialWebhookRoute(options)` = `createWebhookReceiver(options)` + `webhookResponse()`.

1. `POST` only (else 405).
2. Reads the raw body, at most `maxBodyBytes` (else 413).
3. Verifies `X-Exponential-Signature` (HMAC-SHA-256 over `<timestamp>.<body>`) and `X-Exponential-Timestamp` (within
   300 s); else 401 with `missing`, `stale_timestamp` or `bad_signature`.
4. Parses `data.contentEvent` (else 400).
5. A delivery id seen before in this process: 200 `duplicate`.
6. Computes the tags (`c<object>`, `l<node>`, `pl`/`l` of parents; `ez-all` for `clear` or an event with no ids),
   prefixes them with `tagPrefix`, awaits `invalidate(tags, event)`, then `onEvent`.
7. 204.

If `invalidate` throws, the route throws, SolidStart answers 500, and Exponential retries the delivery (30 s,
doubling, up to 8 times). The failed delivery is not remembered, so the retry is processed.

Set it up on the site:

```bash
./console exp:graphql:webhooks --add=front --url=https://www.example.com/api/revalidate \
    --events=publish,update,move,hide,reveal,trash,delete,clear --apply
./console exp:graphql:webhooks --test=front --apply
```

Deployment notes:

- Serverless presets run many instances: de-duplication is per instance. Purging twice is harmless.
- The route must be reachable from the CMS host and must not be cached or behind a login.
- Keep the secret in your platform's secrets; it is shown once by the CMS.

## The preview routes

`exponentialPreviewRoute(options)` = the client's `createPreviewHandler(options)`:

| Status | When |
|---|---|
| 307 | the token is valid: `Set-Cookie: exp_preview=<token>; Path=/; HttpOnly; SameSite=Lax; Max-Age=600` (`Secure` on https), `Location: <to>` (a path of this site, else `/`) |
| 400 | no token, or not a well-formed one |
| 401 | the site refused the token (expired, changed, secret rotated) |
| 405 | not GET or HEAD |
| 503 | the site could not be asked (network, 5xx, rate limit) |

Every answer is `Cache-Control: no-store`. `exponentialPreviewExitRoute()` drops the cookie (`Max-Age=0`) and
redirects to `?to=` (paths of this site only).

## Reading the draft

In a server function, check the cookie and query the draft; alias `preview` as `node` so the page keeps one data
shape:

```ts
import { query } from '@solidjs/router';
import { getRequestEvent } from 'solid-js/web';
import { previewTokenOf, withCacheTagHeaders } from '@exponentialcms/solid';

export const loadPage = query(async (alias: string) => {
  'use server';
  const event = getRequestEvent();
  const token = event ? previewTokenOf(event) : undefined;
  if (token) {
    if (event) withCacheTagHeaders(event, [], 'cloudflare'); // makes the response private, no-store
    return client.request<{ node: { name: string } | null }>('query ($token: String!) { node: preview(token: $token) { name } }', { token });
  }
  const result = await client.execute<{ node: { name: string } | null }>('query ($alias: String) { node(urlAlias: $alias) { name } }', { alias });
  if (event) withCacheTagHeaders(event, result.cacheTags, 'cloudflare');
  return result.data;
}, 'page');
```

`previewTokenOf()` returns only well-formed tokens; the site still decides whether it is valid. An expired token makes
`preview(token:)` fail with `FORBIDDEN`: catch it and send the visitor to `/api/preview/exit`.

## Hardening

- Behind a proxy that ends TLS, pass `secure: true`.
- On a domain whose subdomains you do not control, use `cookieName: '__Host-exp_preview'` in both routes, in
  `previewTokenOf()` and in `withCacheTagHeaders()`' `previewCookie`.
- Never cache `/api/*` in the CDN.
