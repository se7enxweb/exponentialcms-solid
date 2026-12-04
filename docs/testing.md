# Testing with the mock

**What this is.** How to test Solid components, server functions and routes that use `@exponentialcms/solid` without a
running site: the mock site of the examples, `createRoot`, Solid's build conditions, and fake request events. **When
to use it.** Unit tests and CI.

Quick example, a resource against the mock:

```ts
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { createRoot } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';
import { mockSite } from '../examples/_mock/site.js';

const site = mockSite({ operations: { Home: () => ({ data: { node: { name: 'Home' } }, cacheTags: ['c58'] }) } });
const mocked = createClient({ url: 'https://test.invalid', fetch: site.fetch });
await createRoot(async (dispose) => {
  const page = createExponentialQuery<{ node: { name: string } }>(mocked, 'query Home { node(id: 2) { name } }');
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(page.data()?.node.name, 'Home');
  dispose();
});
```

## Run with the browser condition

`solid-js` resolves to its server build in plain Node, where computations run once. Run tests of reactive code with
`node --conditions=browser` (this package's `npm test` does; Vitest's `solid` plugin sets it for you). Server-render
tests run without it.

## The mock site

[`examples/_mock/site.ts`](../examples/_mock/site.ts) answers by operation name, records every request (headers,
variables, method), sends the headers of a real answer (`X-Exponential-Cache-Tags`, `X-Request-Id`), honors abort
signals, and can fail on demand (`errors`, `status`, `fail`, slow promises). Copy it into your tests.

| To test | Do |
|---|---|
| a variable change aborts the old request | answer slowly; record the `signal`s via a wrapping `execute`; check `aborted` (example 02) |
| errors | return `{ errors: [...] }`; check `data.error` and `cacheTags()` (example 04) |
| held-back queries | return `null` from the accessor; check that `site.requests` stays empty |
| server-side render | `renderToStringAsync` with `<Suspense>`, without the browser condition (example 05) |

## Server functions

`withCacheTagHeaders()` takes any `{ request?, response: { headers } }`: pass plain `Headers` (example 06). Test the
preview cookie, a private response, a prefix and an overflow.

## Routes

The routes take `{ request: Request }`: build a `Request`, sign webhook bodies with the client's `signWebhook()`
(example 07), and assert status codes and headers (example 08).

## Contract tests

The mock does not validate queries against a schema. Run your page queries once against a test site (never
production), or generate types with `@exponentialcms/codegen`.
