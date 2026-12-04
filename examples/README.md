# Examples

**What this is.** Runnable programs, one feature each, covering every export of `@exponentialcms/solid`. Each runs in
CI against the mock site in [`_mock/site.ts`](_mock/site.ts) and asserts its results. **When to use it.** Copy the
closest one.

Quick example:

```bash
npm ci && npm run build && npm run examples
```

| # | Example | Shows |
|---|---|---|
| 01 | [query-resource](01-query-resource/) | `createExponentialQuery()`, `data`, `loading`, `state`, `cacheTags()`, `refetch()` |
| 02 | [reactive-variables](02-reactive-variables/) | accessor variables, abort on change, `null` holds back, dispose aborts |
| 03 | [fetcher](03-fetcher/) | `exponentialFetcher()`, `isLatest()`, `abort()`, `QueryClient` |
| 04 | [errors](04-errors/) | `data.error`, `errored` state, tags cleared |
| 05 | [ssr](05-ssr/) | server rendering with `renderToStringAsync` and `<Suspense>` |
| 06 | [server-cache-tags](06-server-cache-tags/) | `withCacheTagHeaders()`, prefix, preview, private, overflow, `HeadersLike` |
| 07 | [webhook-route](07-webhook-route/) | `exponentialWebhookRoute()`, `APIEventLike` |
| 08 | [preview-routes](08-preview-routes/) | `exponentialPreviewRoute()`, `exponentialPreviewExitRoute()`, `previewTokenOf()` |
| 09 | [rich-text-and-images](09-rich-text-and-images/) | `richTextHtml()`, `imageProps()`, `ImageProps` |

The examples are plain TypeScript (what JSX compiles to), so they run without Solid's compiler. Examples run with
`--conditions=browser` (Solid's reactive build); 05 runs with the server build.
