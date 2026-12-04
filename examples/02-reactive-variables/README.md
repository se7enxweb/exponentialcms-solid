# 02: Reactive variables

**Shows:** the `variables` accessor of `createExponentialQuery()`: a change aborts the request before, `null` (or
`false`) holds the query back and clears the tags, disposing the owner aborts the request on its way.

```bash
npm run build && npm run examples -- 02
```

| The accessor returns | What happens |
|---|---|
| an object | the query is sent with it; a request on its way is aborted |
| `null` or `false` | nothing is sent; a request on its way is aborted; `cacheTags()` becomes `[]` |
| `undefined` | the query is sent without variables |

Typical use: `() => (params.path ? { alias: params.path } : null)` waits for a route parameter.
