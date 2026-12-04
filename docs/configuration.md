# Configuration reference

**What this is.** Every parameter and option of every function of `@exponentialcms/solid`, with type, default and an
example. **When to use it.** Whenever you set an option and want to know exactly what it does. The client's own
options (`createClient`) are in the `@exponentialcms/client` documentation.

Quick example, a query with every option:

```ts
import { createRoot } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';

createRoot(() =>
  createExponentialQuery<{ node: { name: string } | null }, { alias: string }>(
    client,
    'query Page($alias: String) { node(urlAlias: $alias) { name } }',
    () => ({ alias: 'about' }),
    {
      requestOptions: { operationName: 'Page', headers: { 'X-Front-End': 'solid' }, method: 'GET' },
      resource: { initialValue: { node: null }, ssrLoadFrom: 'server', deferStream: true, name: 'page' },
    },
  ),
);
```

## createExponentialQuery(client, document, variables?, options?)

| Parameter | Type | Default | Description |
|---|---|---|---|
| `client` | `QueryClient` (`{ execute }`) | (required) | An `ExponentialClient`, or anything with its `execute()` |
| `document` | `TypedDocument<TData, TVariables> \| string` | (required) | The query text |
| `variables` | `TVariables \| Accessor<TVariables \| false \| null \| undefined>` | `undefined` (no variables) | A value, or an accessor: the resource's source |
| `options.requestOptions` | `Omit<RequestOptions, 'signal'>` | `{}` | Options of every request: `operationName`, `headers`, `method`, `allowPartial`, `mutation` |
| `options.resource.initialValue` | `TData` | none | Passed to `createResource`: what `data()` returns before the first answer |
| `options.resource.ssrLoadFrom` | `'initial' \| 'server'` | Solid's default (`server`) | Hydration: reuse the server's answer, or start from `initialValue` |
| `options.resource.deferStream` | `boolean` | `false` | Streaming SSR: hold the response until this resource resolved (needed for status codes and headers) |
| `options.resource.name` | `string` | none | A name for Solid's dev tools |

Values of the `variables` accessor:

| Returns | Effect |
|---|---|
| an object | sends the query with it, aborting the request before |
| `null` or `false` | holds the query back: aborts the request on its way, `cacheTags()` becomes `[]` |
| `undefined` | sends the query without variables |

Return value (`ExponentialQuery<TData>`): `data` (Solid `Resource`: `data()`, `.loading`, `.error`, `.state`,
`.latest`), `cacheTags()` (`string[]`), `refetch()`.

## exponentialFetcher(client, document, requestOptions?)

| Parameter | Type | Default | Description |
|---|---|---|---|
| `client` | `QueryClient` | (required) | As above |
| `document` | `TypedDocument \| string` | (required) | The query text |
| `requestOptions` | `Omit<RequestOptions, 'signal'>` | `{}` | Options of every request |

Returns `{ fetch(variables), isLatest(result), abort() }`.

## exponentialWebhookRoute(options)

`options` is the client's `WebhookReceiverOptions`:

| Option | Type | Default | Description |
|---|---|---|---|
| `secret` | `string` | (required) | The end point's signing secret; empty throws `TypeError` |
| `invalidate` | `(tags, event) => void \| Promise<void>` | (required) | Purge these tags from your caches |
| `tagPrefix` | `string` | `''` | Prefix of every tag; must match `withCacheTagHeaders`' `prefix` |
| `onEvent` | `(event, info) => void \| Promise<void>` | none | After `invalidate` |
| `toleranceSeconds` | `number` | `300` | Replay window |
| `rememberDeliveries` | `number` | `1000` | Delivery ids remembered per server process |
| `maxBodyBytes` | `number` | `1048576` | Largest body (current client) |

```ts
import { exponentialWebhookRoute } from '@exponentialcms/solid';

export const POST = exponentialWebhookRoute({
  secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me',
  invalidate: (tags) => cdn.purgeTags(tags),
  tagPrefix: 'blog_',
  rememberDeliveries: 5000,
});
```

## exponentialPreviewRoute(options)

`options` is the client's `PreviewHandlerOptions`:

| Option | Type | Default | Description |
|---|---|---|---|
| `client` | `Pick<ExponentialClient, 'request'>` | (required) | Checks the token (`preview(token:)`); no sign-in needed |
| `maxAgeSeconds` | `number` | `600` | Cookie lifetime |
| `cookieName` | `string` | `exp_preview` | `__Host-exp_preview` on shared domains |
| `secure` | `boolean` | `true` on `https:` | Set `true` behind a TLS-terminating proxy |
| `path` | `string` | `/` | The cookie's path |

## exponentialPreviewExitRoute(options?)

| Option | Type | Default |
|---|---|---|
| `cookieName` | `string` | `exp_preview` |
| `path` | `string` | `/` |

## previewTokenOf(event, cookieName?)

| Parameter | Type | Default |
|---|---|---|
| `event` | `{ request: { headers: Headers } }` | (required) |
| `cookieName` | `string` | `exp_preview` |

## withCacheTagHeaders(event, tags, cdn?, options?)

| Parameter | Type | Default | Description |
|---|---|---|---|
| `event` | `RequestEventLike` | (required) | `getRequestEvent()` of a server function or page |
| `tags` | `Iterable<string>` | (required) | `ClientResult.cacheTags` |
| `cdn` | `'cloudflare' \| 'fastly' \| 'netlify' \| 'akamai' \| 'exponential'` | `exponential` | Header: `Cache-Tag`, `Surrogate-Key`, `Netlify-Cache-Tag`, `Edge-Cache-Tag`, `X-Exponential-Cache-Tags` |
| `options.prefix` | `string` | `''` | Letters, digits, `_ . -`, at most 200 characters; else `TypeError` |
| `options.previewCookie` | `string` | `exp_preview` | A request with this cookie (any value) is made `private, no-store` |
| `options.overflowCacheControl` | `string` | `no-store` | `Cache-Control` when the tags do not fit one header |

## richTextHtml(xmlOrDocument, options?)

`options` is the rich text `RenderOptions`:

| Option | Type | Default | Description |
|---|---|---|---|
| `resolveLink` | `(attributes: LinkAttributes) => string \| null \| undefined` | none | The address of an internal link (`nodeId`, `objectId`, `urlId` ...); `null`/`undefined` keeps the text without a link |
| `renderEmbed` | `(attributes: EmbedAttributes, inline: boolean) => string \| null \| undefined` | none | HTML for an embedded object; inserted as it is |
| `renderCustom` | `(name, attributes, childrenHtml, inline) => string` | none | HTML for a custom tag; inserted as it is |
| `headingOffset` | `number` | `0` | Added to heading levels (1 makes `<h1>` an `<h2>`) |

## imageProps(image, alias, options?)

| Option | Type | Default | Description |
|---|---|---|---|
| `srcSetAliases` | `string[]` | `[]` | Aliases for `srcset`, each with its width |
| `sizes` | `string` | none | `sizes`, only with a `srcset` |
| `alt` | `string` | `''` | Fallback for an image without alternative text |
| `loading` | `'lazy' \| 'eager'` | `lazy` | Use `eager` for the largest image above the fold |

Every result also has `decoding: 'async'`.
