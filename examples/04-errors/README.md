# 04: Errors

**Shows:** a failing query in `createExponentialQuery()`: `data.error` holds the client's `ExponentialError`,
`data.state` is `errored`, `cacheTags()` is `[]`.

```bash
npm run build && npm run examples -- 04
```

In a component, show errors with Solid's `<ErrorBoundary>` (reading `data()` of an errored resource throws) or check
`data.error` yourself. Decide by the error's `kind` and `codes`, never by its message. A query that reads content the
user may not see does not fail: its field is `null`.
