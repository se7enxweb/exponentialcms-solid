# Authentication

**What this is.** Which client signs in where in a Solid or SolidStart app. `@exponentialcms/solid` does no signing
in of its own: every request goes through the `@exponentialcms/client` you pass it. **When to use it.** Before
showing anything the role *Anonymous* may not read, and before deploying.

Quick example, two client modules:

```ts
// src/lib/exponential.ts: anonymous, safe in the browser
import { createClient } from '@exponentialcms/client';
export const publicClient = createClient({ url: 'https://www.example.com', siteaccess: 'site' });
```

```ts
// src/lib/exponential.server.ts: a key, imported only by server functions and API routes
import { apiKey, createClient } from '@exponentialcms/client';
export const serverClient = createClient({
  url: 'https://www.example.com',
  siteaccess: 'site',
  auth: apiKey(process.env['EXPONENTIAL_API_KEY'] ?? 'expk_missing'),
});
```

## Where each runs

| Code | Runs on | Client to use |
|---|---|---|
| a component with `createExponentialQuery()` | server (SSR) **and** browser | anonymous, or a visitor's OAuth token |
| a `'use server'` function | server only | anonymous or a key |
| an API route (`src/routes/api/*`) | server only | anonymous or a key |
| `exponentialPreviewRoute()` | server only | anonymous is enough: a preview token is its own permission |
| `exponentialWebhookRoute()` | server only | no client; the signing secret authenticates the CMS |

A component's code ends up in the browser bundle. **Never import a client with a personal API key into a component**,
not even one that "only renders on the server": the import alone puts the key in the bundle.

## Keys

- Personal API keys (`expk_...`, scope `graphql:read`, `graphql:write` for mutations) only in server-only modules.
  `process.env` is not available in the browser bundle anyway; `import.meta.env.VITE_*` variables **are** public.
- A public read key (read-only, limited siteaccesses, its own rate limit) may be used in the browser.
- Visitors who sign in use OAuth tokens: `bearerToken(() => session.token, refresh)` in a client made per visitor on
  the server, or in the browser.

## Who sees what

Every request runs as one user and reads that user's content. A page rendered with a key shows what the key's owner
may see; if that page is cached by a CDN, every visitor sees it. Rule: pages that a CDN caches are rendered
anonymously (or with a key whose owner has the anonymous policies).

## Previews

The preview routes need no key: `preview(token:)` answers for anybody who holds a valid token. Creating tokens
(`createPreviewToken`) needs an editor's credentials, in the CMS or a server-side tool (`@exponentialcms/write`).

## Webhooks

The webhook route trusts a request only when its HMAC matches the end point's secret. Keep the secret in server
environment variables (never `VITE_*`).
