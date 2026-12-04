# Queries as resources (deep dive)

**What this is.** Everything about `createExponentialQuery()` and the framework-free `exponentialFetcher()`: how the
variables drive the resource, aborting, ordering, cache tags, errors, server rendering and hydration. **When to use
it.** Any component or route that reads Exponential content in the browser, or renders it on the server.

Quick example:

```tsx
import { createExponentialQuery } from '@exponentialcms/solid';

export function SiteName() {
  const site = createExponentialQuery<{ siteaccess: { name: string } }>(client, '{ siteaccess { name } }');
  return <span>{site.data()?.siteaccess.name}</span>;
}
```

## How it works

`createExponentialQuery()` is `createResource(source, fetcher)` with three additions:

1. **The source is your variables.** A plain object is fixed; an accessor is tracked, so a change of the signals it
   reads sends the query again.
2. **Aborting.** Each new request aborts the one before (an `AbortSignal` handed to the client), so the network and
   the CMS stop working on answers nobody will show. Disposing the owner (unmounting) aborts the request on its way.
3. **Cache tags.** `cacheTags()` is a signal with the purge tags of the latest answer that arrived, for your own
   caching or for debugging.

```text
variables accessor ──> source ──> createResource ──> fetcher.fetch(vars) ──> client.execute(doc, vars, { signal })
          │ changes                                       │ aborts the previous request
          └ null/false: abort, tags []                    └ isLatest(result) ? setCacheTags(result.cacheTags)
```

## The variables

```ts
import { createSignal } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';

const [page, setPage] = createSignal(0);
const list = createExponentialQuery<{ children: { nodes: { name: string }[] } }, { offset: number }>(
  client,
  'query ($offset: Int) { children(parentId: 2, limit: 10, offset: $offset) { nodes { name } } }',
  () => ({ offset: page() * 10 }),
);
setPage(1); // aborts the request for page 0 if it is still on its way, then sends page 1
```

| Accessor returns | Request | `cacheTags()` |
|---|---|---|
| a new object | sent; the one before aborted | the answer's tags once it arrives |
| the same values in a new object | sent again (Solid compares the source by identity) | as above |
| `null` or `false` | none; the one on its way aborted | `[]` |
| `undefined` | sent without variables | the answer's tags |

Create the variables object inside the accessor; return the same object (a memo) if you want to avoid a refetch on
unrelated signal changes:

```ts
import { createMemo } from 'solid-js';

declare const params: { path?: string };
const variables = createMemo(() => (params.path ? { alias: params.path } : null), undefined, {
  equals: (a, b) => a?.alias === b?.alias,
});
```

## Reading the resource

| Read | Gives |
|---|---|
| `data()` | the data, or `undefined` before the first answer (throws inside a reading scope when errored) |
| `data.loading` | `true` while a request is on its way |
| `data.error` | the latest error (an `ExponentialError` of the client) |
| `data.state` | `unresolved`, `pending`, `ready`, `refreshing`, `errored` |
| `data.latest` | the last good value, also while refreshing |
| `cacheTags()` | the tags of the latest answer, `[]` after a failure or while held back |
| `refetch()` | sends the query again with the current variables |

Inside `<Suspense>`, reading `data()` suspends until the answer arrives; outside, it returns `undefined`.

## Aborted and stale answers

An aborted request rejects with the client's `ExponentialAbortError`. Solid ignores the outcome of a fetch that was
replaced, so your component never sees it. `cacheTags()` is only set from the answer of the latest request
(`isLatest`), and a failure of the latest request clears it.

## Errors

A GraphQL error, a network failure or a timeout makes the resource `errored`, `data.error` holds the error, and
`cacheTags()` is `[]`. Use `<ErrorBoundary>` or check `data.error`. Queries are retried by the client first
(network errors, 502/503/504, short rate limits); see [errors-and-retries.md](errors-and-retries.md).

## Server rendering and hydration

On the server (Solid's server build), `createExponentialQuery()` runs once: inside `<Suspense>`,
`renderToStringAsync` or streaming waits for it, and the answer is serialized into the page so the browser hydrates
without asking again (`ssrLoadFrom: 'server'`, the default). Two things differ on the server:

- `cacheTags()` stays `[]` (computations do not re-run there). Tag responses in a server function with
  `withCacheTagHeaders()` ([server-functions.md](server-functions.md)).
- Credentials: the same client module runs on both sides. Keep it anonymous, or load through server functions with a
  server-only client.

Example 05 shows the server render.

## The fetcher on its own

`exponentialFetcher()` is the same abort-and-order logic without Solid, for `@solidjs/router`'s `query()`/
`createAsync()`, a search box, or another framework:

```ts
import { exponentialFetcher } from '@exponentialcms/solid';
import { ExponentialAbortError } from '@exponentialcms/client';

const search = exponentialFetcher<{ search: { totalCount: number } }, { text: string }>(
  client,
  'query ($text: String) { search(text: $text) { totalCount } }',
);
async function onInput(text: string): Promise<number | undefined> {
  try {
    const result = await search.fetch({ text });
    return search.isLatest(result) ? result.data.search.totalCount : undefined;
  } catch (error) {
    if (error instanceof ExponentialAbortError) return undefined; // a newer request replaced it
    throw error;
  }
}
```

| Member | Does |
|---|---|
| `fetch(variables)` | aborts the request before, sends this one, resolves with the client's `ClientResult` |
| `isLatest(result)` | `true` only for the result of the latest `fetch()`, and not after `abort()` |
| `abort()` | aborts the request on its way; any answer still arriving is no longer latest |

## Limits

- No caching between components: two components with the same query send two requests. Lift the query up, or use a
  server function with your own cache.
- No persisted queries: the helper uses `execute()` (ad-hoc text). For public pages, call `client.persisted()` from a
  server function instead ([performance.md](performance.md)).
- Subscriptions are not wrapped; use `client.subscribe()` in an `onMount` with an `AbortController` cleaned up in
  `onCleanup`.
