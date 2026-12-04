# 03: The fetcher

**Shows:** `exponentialFetcher()`, `ExponentialFetcher` (`fetch()`, `isLatest()`, `abort()`), `QueryClient`.

```bash
npm run build && npm run examples -- 03
```

The same logic as `createExponentialQuery()`, without Solid: use it in a `query()` of `@solidjs/router`, a
`createAsync()`, or any code that sends a query again and again (a search box). An aborted `fetch()` rejects with the
client's `ExponentialAbortError`; ignore that error, it is not a failure.
