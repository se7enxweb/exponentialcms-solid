# Getting started

**What this is.** A guided first hour with `@exponentialcms/solid` in a SolidStart app: a client module, a page that
queries content, cache tags for the CDN, a webhook that purges them, and draft previews. **When to use it.** You know
Solid and want Exponential content in it. Each step builds on the one before; stop when you have what you need.

Quick example, a page in five lines of logic:

```tsx
import { useParams } from '@solidjs/router';
import { createExponentialQuery } from '@exponentialcms/solid';
import { client } from '~/lib/exponential';

export default function Page() {
  const params = useParams();
  const page = createExponentialQuery<{ node: { name: string } | null }>(client, 'query ($alias: String) { node(urlAlias: $alias) { name } }', () => ({ alias: params['path'] ?? '' }));
  return <h1>{page.data()?.node?.name}</h1>;
}
```

## Before you start

| You need | Check |
|---|---|
| Node.js 20 or later | `node --version` |
| `solid-js` 1.8 or later (SolidStart for the routes) | `npm ls solid-js` |
| An Exponential 6 site with the GraphQL API on | `curl -s https://<host>/api/graphql -H 'Content-Type: application/json' -d '{"query":"{siteaccess{name}}"}'` |

No site yet? The examples run against a mock site ([testing.md](testing.md)).

## Step 1: install

```bash
npm install @exponentialcms/client @exponentialcms/richtext @exponentialcms/solid
```

## Step 2: one client module

```ts
// src/lib/exponential.ts
import { createClient } from '@exponentialcms/client';

export const client = createClient({
  url: import.meta.env['VITE_EXPONENTIAL_URL'] ?? 'https://www.example.com',
  siteaccess: 'site',
});
```

Anonymous (no `auth`) is right for code that runs in the browser. Keys belong in server-only modules
([authentication.md](authentication.md)).

## Step 3: a page that queries content

```tsx
// src/routes/[...path].tsx
import { useParams } from '@solidjs/router';
import { Show } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';
import { client } from '~/lib/exponential';

const PAGE_QUERY = 'query ($alias: String) { node(urlAlias: $alias) { name } }';

export default function Page() {
  const params = useParams();
  const page = createExponentialQuery<{ node: { name: string } | null }, { alias: string }>(
    client,
    PAGE_QUERY,
    () => ({ alias: params['path'] ?? '' }),
  );
  return (
    <Show when={page.data()?.node} fallback={<p>{page.data.loading ? 'Loading' : 'Not found'}</p>}>
      {(node) => <h1>{node().name}</h1>}
    </Show>
  );
}
```

When the route parameter changes, the request before is aborted and the new one sent. Details: [queries.md](queries.md).

## Step 4: rich text and an image

```tsx
import { Show } from 'solid-js';
import { imageProps, richTextHtml } from '@exponentialcms/solid';
import type { ImageValueLike } from '@exponentialcms/client';

export function Body(props: { xml: string | null; image: ImageValueLike | null }) {
  return (
    <>
      <Show when={imageProps(props.image, 'i1200', { srcSetAliases: ['i480', 'i1200'], sizes: '100vw' })}>{(p) => <img {...p()} />}</Show>
      <div innerHTML={richTextHtml(props.xml, { headingOffset: 1 })} />
    </>
  );
}
```

Ask for the fields in the query: `body { xml } image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }`.

## Step 5: cache tags for the CDN

Load data in a server function and tag the response:

```ts
import { query } from '@solidjs/router';
import { getRequestEvent } from 'solid-js/web';
import { withCacheTagHeaders } from '@exponentialcms/solid';

export const loadPage = query(async (alias: string) => {
  'use server';
  const result = await client.execute(PAGE, { alias });
  const event = getRequestEvent();
  if (event) withCacheTagHeaders(event, result.cacheTags, 'cloudflare');
  return result.data;
}, 'page');
```

## Step 6: purge on publish

```ts
// src/routes/api/revalidate.ts
import { exponentialWebhookRoute } from '@exponentialcms/solid';

export const POST = exponentialWebhookRoute({
  secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me',
  invalidate: async (tags) => {
    await cdn.purgeTags(tags);
  },
});
```

On the site: `./console exp:graphql:webhooks --add=front --url=https://www.example.com/api/revalidate --events=publish,update,move,hide,reveal,trash,delete,clear --apply`.

## Step 7: previews

```ts
// src/routes/api/preview.ts
import { exponentialPreviewRoute } from '@exponentialcms/solid';
export const GET = exponentialPreviewRoute({ client });
```

```ts
// src/routes/api/preview/exit.ts
import { exponentialPreviewExitRoute } from '@exponentialcms/solid';
export const GET = exponentialPreviewExitRoute();
```

Then read `previewTokenOf(getRequestEvent()!)` in the server function and query `preview(token:)`. See [routes.md](routes.md).

## Where next

| You want to | Read |
|---|---|
| understand every option | [configuration.md](configuration.md) |
| render on the server, stream, prerender | [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) |
| test your pages | [testing.md](testing.md) |
| copy whole programs | [examples/](../examples/README.md) |
