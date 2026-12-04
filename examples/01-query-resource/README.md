# 01: A query resource

**Shows:** `createExponentialQuery()` without variables, `ExponentialQuery` (`data()`, `data.loading`, `data.state`,
`cacheTags()`, `refetch()`).

```bash
npm run build && npm run examples -- 01
```

In a component you read `page.data()?.node?.name` in JSX, and Solid updates the DOM when the answer comes. Here the
example runs inside `createRoot()` and waits a tick, as a component would re-render.
