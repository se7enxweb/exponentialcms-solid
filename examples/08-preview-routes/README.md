# 08: Preview routes

**Shows:** `exponentialPreviewRoute()`, `exponentialPreviewExitRoute()`, `previewTokenOf()`.

```bash
npm run build && npm run examples -- 08
```

1. An editor gets a token from the mutation `createPreviewToken` (`@exponentialcms/write`).
2. `/api/preview?token=<token>&to=/news` checks it with the site, sets the HttpOnly cookie and redirects (paths of this
   site only).
3. A server function reads `previewTokenOf(getRequestEvent()!)` and queries `node: preview(token:)` (the alias keeps the
   page's data shape), and `withCacheTagHeaders()` makes the response private.
4. `/api/preview/exit` drops the cookie.

Statuses of the enter route: 307 (entered), 400 (no or malformed token), 401 (refused), 405 (not GET/HEAD), 503 (the
site could not be asked; a current `@exponentialcms/client`).
