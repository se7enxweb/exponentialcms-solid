# Guide: Exponential with SolidJS and SolidStart

**What this is.** A one-page tour of everything `@exponentialcms/solid` does: setup, queries, server functions and
cache tags, revalidation, previews, rich text and images. **When to use it.** For an overview; each section links to
its deep dive ([queries.md](queries.md), [server-functions.md](server-functions.md), [routes.md](routes.md),
[rich-text-and-images.md](rich-text-and-images.md)).

Quick example:

```ts
import { createRoot } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';

createRoot(() => createExponentialQuery<{ siteaccess: { name: string } }>(client, '{ siteaccess { name } }'));
```

## Setup

One client per site and siteaccess, in a module of its own:

```ts
import { createClient } from '@exponentialcms/client';
export const client = createClient({ url: import.meta.env['VITE_EXPONENTIAL_URL'] ?? 'https://www.example.com', siteaccess: 'site' });
```

Code that runs in the browser uses an anonymous client (the default). A client with an API key belongs in server
code only (`'use server'` functions, API routes).

## Queries as resources

```ts
import { createExponentialQuery } from '@exponentialcms/solid';

declare const params: { path?: string }; // useParams() of @solidjs/router
const page = createExponentialQuery<{ node: { name: string } | null }>(
  client,
  'query ($alias: String) { node(urlAlias: $alias) { name } }',
  () => ({ alias: params.path ?? '' }),
);
page.data();          // the data, or undefined while loading
page.data.loading;    // true while a request is on its way
page.data.error;      // the error of the latest request
page.cacheTags();     // the purge tags of the latest answer ([] after a failure or while held back)
page.refetch();       // send it again
```

- The variables are the source of `createResource`: a plain object, or an accessor. When the accessor changes, the
  request before is aborted (`AbortSignal`) and the new one sent; Solid itself drops a stale answer.
- An accessor that returns `false` or `null` holds the request back (a parameter that is not there yet). `undefined`
  (or no variables at all) means a query without variables.
- `options.resource` passes `initialValue`, `ssrLoadFrom`, `deferStream` and `name` to `createResource`.
- Disposing the owner (the component unmounts) aborts the request on its way.

`exponentialFetcher()` is the same logic without Solid, for a `query()` of `@solidjs/router` or your own resource.

## Server functions and cache tags

In a server function, tag the response with the purge tags of the answers it used:

```ts
import { query } from '@solidjs/router';
import { getRequestEvent } from 'solid-js/web';
import { withCacheTagHeaders } from '@exponentialcms/solid';

export const loadPage = query(async (alias: string) => {
  'use server';
  const result = await client.execute(PAGE, { alias });
  withCacheTagHeaders(getRequestEvent()!, result.cacheTags, 'cloudflare');
  return result.data;
}, 'page');
```

Several calls in one request join their tags in one header. `prefix` (`{ prefix: 'site_' }`) separates several sites in
one CDN zone. A request that carries the preview cookie gets `Cache-Control: private, no-store` and no tag header, and
a response that is already private is never tagged.

- **Too many tags.** A page that shows a lot of content can carry more tags than one header of the CDN holds (the
  client throws `CacheTagOverflowError`). `withCacheTagHeaders()` then drops the tag header and sets
  `Cache-Control: no-store`, because a page in the CDN without its tags could never be purged. Pass
  `overflowCacheControl: 'public, max-age=60'` to let the CDN keep such a page for a short time instead. The response
  stays untagged for the rest of the request.
- **Order with `private`.** A response whose `Cache-Control` already says `private` or `no-store` gets no tags. Set
  `Cache-Control: private` before the call; if you set it afterwards, delete the tag header yourself.

## Revalidation with webhooks

```ts
// src/routes/api/revalidate.ts
import { exponentialWebhookRoute } from '@exponentialcms/solid';

export const POST = exponentialWebhookRoute({
  secret: process.env.EXPONENTIAL_WEBHOOK_SECRET!,
  invalidate: async (tags) => { await cdn.purgeTags(tags); },
  tagPrefix: 'site_', // when the tags were prefixed
});
```

Register the end point on the site (`./console exp:graphql:webhooks --add=front --url=https://front.example.com/api/revalidate --apply`).
The route answers 204 after the purge, 200 for a repeated delivery, 401 for a bad signature or a stale timestamp. The
body is read raw, as the signature needs it.

## Previews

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

An editor opens `/api/preview?token=<token>&to=/news/a` (the token comes from the mutation `createPreviewToken`,
`@exponentialcms/write`). The route checks the token with the site, keeps it in an HttpOnly cookie and redirects to the
path. In a server function:

```ts
import { getRequestEvent } from 'solid-js/web';
import { previewTokenOf } from '@exponentialcms/solid';

declare const alias: string;
const token = previewTokenOf(getRequestEvent()!);
const data = token
  ? await client.request('query ($token: String!) { node: preview(token: $token) { name } }', { token })
  : await client.request(PAGE, { alias });
```

Aliasing `preview` as `node` keeps one data shape for drafts and published pages.

## Rich text and images

```tsx
import { Show } from 'solid-js';
import { imageProps, richTextHtml } from '@exponentialcms/solid';
import type { ImageValueLike } from '@exponentialcms/client';

export function Body(props: { node: { body: { xml: string | null }; image: ImageValueLike | null } }) {
  return (
    <>
      <div innerHTML={richTextHtml(props.node.body.xml, { resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined), headingOffset: 1 })} />
      <Show when={imageProps(props.node.image, 'i1200', { srcSetAliases: ['i480', 'i1200'], sizes: '100vw' })}>{(p) => <img {...p()} />}</Show>
    </>
  );
}
```

`richTextHtml()` is `toHtml()` of `@exponentialcms/richtext`: every text escaped, links with a safe scheme only. Its
options are `resolveLink`, `renderEmbed`, `renderCustom` and `headingOffset`; HTML your renderers return is inserted
as it is.

## Troubleshooting

- The query never runs: the accessor returns `false` or `null`, or reads a signal that is not set yet.
- Tags are missing on a page: the server function ran in another request (a client-side navigation); tags belong to
  the full page response only.
- A draft shows up in the CDN: the page was rendered without the preview cookie check; use `withCacheTagHeaders()`
  for every tagged response, it makes preview requests private.
