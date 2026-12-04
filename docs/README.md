# Documentation of @exponentialcms/solid

**What this is.** The map of every page about `@exponentialcms/solid`, the SolidJS and SolidStart integration of
Exponential, with reading paths for each kind of reader. **When to use it.** Start here.

Quick example:

```ts
import { createClient } from '@exponentialcms/client';
import { createRoot } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';

const site = createClient({ url: 'https://www.example.com', siteaccess: 'site' });
createRoot(() => {
  const page = createExponentialQuery<{ siteaccess: { name: string } }>(site, '{ siteaccess { name } }');
  return () => page.data()?.siteaccess.name;
});
```

## Start here

| You are | Read, in this order |
|---|---|
| **new to Exponential or Solid** | [getting-started.md](getting-started.md), [exponential-background.md](exponential-background.md), [queries.md](queries.md), [examples 01 to 04](../examples/README.md), [glossary.md](glossary.md) |
| **a framework developer** (SolidStart apps, routes, CDNs) | [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md), [server-functions.md](server-functions.md), [routes.md](routes.md), [caching.md](caching.md), [rich-text-and-images.md](rich-text-and-images.md), [testing.md](testing.md) |
| **operations** (deploying, CDN, the CMS side) | [installation.md](installation.md), [security.md](security.md), [performance.md](performance.md), [caching.md](caching.md), [troubleshooting.md](troubleshooting.md) |
| **a maintainer** of this package | [maintainers.md](maintainers.md), [api-reference.md](api-reference.md), [upgrading.md](upgrading.md), [testing.md](testing.md) |

## All pages

| Page | What it covers |
|---|---|
| [getting-started.md](getting-started.md) | from an empty SolidStart app to a page, its cache tags, revalidation and previews |
| [installation.md](installation.md) | package managers, peers, runtimes, the Solid build conditions |
| [configuration.md](configuration.md) | every option of every function, with type, default and example |
| [queries.md](queries.md) | deep dive: `createExponentialQuery()` and `exponentialFetcher()` |
| [server-functions.md](server-functions.md) | deep dive: `withCacheTagHeaders()` in server functions and pages |
| [routes.md](routes.md) | deep dive: the webhook route and the preview routes |
| [rich-text-and-images.md](rich-text-and-images.md) | deep dive: `richTextHtml()` and `imageProps()` |
| [guide.md](guide.md) | a one-page tour of everything above |
| [authentication.md](authentication.md) | which client signs in where |
| [errors-and-retries.md](errors-and-retries.md) | errors in resources, routes and helpers; retries |
| [caching.md](caching.md) | cache tags from query to CDN to purge |
| [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) | SSR, streaming, prerendering, edge presets, the browser |
| [i18n.md](i18n.md) | languages and siteaccesses in Solid apps |
| [testing.md](testing.md) | the mock site, testing resources, routes and headers |
| [security.md](security.md) | what the package guards and what you must |
| [performance.md](performance.md) | requests, aborts, caching |
| [troubleshooting.md](troubleshooting.md), [faq.md](faq.md) | help |
| [api-reference.md](api-reference.md) | every export, generated from TSDoc |
| [exponential-background.md](exponential-background.md) | the server: end point, keys, siteaccesses, content model, cache tags, events, webhooks |
| [glossary.md](glossary.md), [upgrading.md](upgrading.md), [maintainers.md](maintainers.md) | terms, policy, development |

Every TypeScript and TSX block on these pages is compiled in CI against the built package, with Solid's JSX types.
Short blocks use a few ambient names (`client`, `request`, `cdn`, `PAGE`, `DOCUMENT`) declared in
`scripts/doc-globals.d.ts`.
