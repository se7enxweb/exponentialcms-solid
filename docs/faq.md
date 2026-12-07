# FAQ

**What this is.** Short answers to common questions about `@exponentialcms/solid`. **When to use it.** Before opening
an issue.

Quick example: *can I use it without SolidStart?* Yes, `createExponentialQuery()` needs only `solid-js`:

```ts
import { createRoot } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';

createRoot(() => createExponentialQuery(client, '{ siteaccess { name } }'));
```

**Why are there no `<RichText>` and `<Image>` components?** Solid's JSX needs Solid's compiler; functions work in
every setup. Use `innerHTML={richTextHtml(...)}` and `<img {...imageProps(...)} />`.

**Does it cache answers in the browser?** No. Each query run asks the site; Solid's hydration reuses the server's
answer once. Cache on the server or the CDN.

**Can two components share one query?** Create it once (in a parent or a context) and pass it down.

**Does it work with `@solidjs/router`'s `query()` and `createAsync()`?** Yes: call the client (or
`exponentialFetcher()`) inside the `query()` function; tag with `withCacheTagHeaders()` there.

**Why is `cacheTags()` empty on the server?** Solid's server build does not re-run computations. Use
`withCacheTagHeaders()`.

**Do the routes need SolidStart?** No. They take `{ request: Request }` and return a `Response`; any router that does
the same works.

**Subscriptions?** Not wrapped. Use `client.subscribe()` in `onMount` and abort it in `onCleanup`.

**Mutations?** Use the client or `@exponentialcms/write` in server functions with a key that has `graphql:write`.

**Which Exponential versions?** 6.0 and later, GraphQL API on.

**License?** MIT, GNU LGPL v2.1 or later, or GNU GPL v2.0 or later, at your choice (see [LICENSING.md](../LICENSING.md)).
