# Errors and retries

**What this is.** What fails where in `@exponentialcms/solid`, what each failure looks like, and what is retried.
**When to use it.** Writing error handling for pages, server functions and routes.

Quick example, an error boundary around a page:

```tsx
import { ErrorBoundary, Suspense } from 'solid-js';
import { ExponentialGraphQLError } from '@exponentialcms/client';
import { createExponentialQuery } from '@exponentialcms/solid';

function Title() {
  const page = createExponentialQuery<{ node: { name: string } | null }>(client, '{ node(urlAlias: "about") { name } }');
  return <h1>{page.data()?.node?.name}</h1>;
}

export default function Page() {
  return (
    <ErrorBoundary fallback={(error: unknown) => <p>{error instanceof ExponentialGraphQLError ? error.codes.join(', ') : 'The site is not reachable.'}</p>}>
      <Suspense fallback={<p>Loading</p>}>
        <Title />
      </Suspense>
    </ErrorBoundary>
  );
}
```

## Where errors come from

| Source | Error | Where you see it |
|---|---|---|
| a query of `createExponentialQuery()` | the client's `ExponentialError` (`graphql`, `http`, `rate-limited`, `network`, `timeout` ...) | `data.error`, `data.state === 'errored'`, thrown by `data()` in a reading scope |
| a query replaced by a newer one | `ExponentialAbortError` | nowhere: Solid ignores a replaced fetch |
| `exponentialFetcher().fetch()` | the client's errors; `ExponentialAbortError` when replaced | the rejected promise |
| `withCacheTagHeaders()` | `TypeError` for a bad prefix | thrown |
| `richTextHtml()` | `XmlParseError` for malformed XML | thrown while rendering |
| `exponentialWebhookRoute()` | `TypeError` for an empty secret (at start-up); your `invalidate`'s error (per request) | thrown: 500 |
| `exponentialPreviewRoute()` | none thrown; answers 400, 401, 405, 503 | the response |

## The client's errors

| `kind` | When | What to show |
|---|---|---|
| `graphql` | the answer had `errors` (`codes`: `FORBIDDEN`, `NOT_FOUND`, `BAD_USER_INPUT` ...) | a message per code |
| `http` | a non-2xx answer without a GraphQL body (a proxy error) | "try again" |
| `rate-limited` | 429 (`retryAfterMs`) | "try again in ..." |
| `shield-challenge` | the request shield wants a browser check | ask the site to exempt `/api/**` |
| `network`, `timeout` | no answer | "the site is not reachable" |
| `aborted` | your signal or a newer request | nothing |
| `invalid-response` | the URL does not reach `/api/graphql` | a configuration error |

Decide by `kind` and `codes`, never by `message` (translated, may change). Content the user may not read is not an
error: the field is `null`. Show your 404 on `node === null`.

## Retries

The client retries queries by itself before the resource sees a failure: network errors, timeouts, 502/503/504, and
429 with a `Retry-After` of at most `maxDelayMs`; three attempts by default, with backoff. Mutations are never retried.
Configure it on the client (`retry`, `timeoutMs`). `refetch()` sends the query once more on demand.

## Status codes of SSR pages

With streaming SSR, set the status of a missing page before the stream starts: load the data in a server function
(or with `deferStream: true`) and set `getRequestEvent().response.status = 404` when `node` is `null`.
