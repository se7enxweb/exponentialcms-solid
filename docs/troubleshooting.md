# Troubleshooting

**What this is.** Symptoms, causes and fixes for `@exponentialcms/solid`. **When to use it.** Something does not work
and the error alone does not explain it.

Quick example, check the basics from a server function:

```ts
const who = await client.execute<{ siteaccess: { name: string }; currentUser: { signedInBy: string } }>('{ siteaccess { name } currentUser { signedInBy } }');
console.log(who.data, who.requestId, who.cacheTags);
```

| Symptom | Cause | Fix |
|---|---|---|
| the query never runs | the variables accessor returns `null`/`false`, or reads a signal not set yet | return an object once the values exist |
| the query runs on every unrelated change | the accessor builds a new object each time and reads other signals | read only what the variables need; memo with `equals` ([queries.md](queries.md)) |
| `cacheTags()` is always `[]` in tests | Node ran Solid's server build | `node --conditions=browser` |
| `cacheTags()` is `[]` on the server | expected: the server build does not re-run computations | tag responses with `withCacheTagHeaders()` in server functions |
| `cacheTags()` is `[]` in the browser on another host | CORS does not expose `X-Exponential-Cache-Tags` | add it to `ExposedHeaders[]` of the siteaccess |
| tags missing on a page response | the server function ran during client navigation (its own request) or after streaming began | load with `deferStream: true` or in `preload` |
| a draft appears in the CDN | the response was cached before tagging, or other CDN cache headers stay | make preview responses private before anything else; remove CDN cache headers |
| `TypeError: a tag prefix holds letters, digits ...` | a prefix with spaces or other characters | letters, digits, `_ . -` |
| webhook always 401 `bad_signature` | wrong secret, or a proxy changed the body | check the secret; do not let a proxy re-encode JSON |
| webhook 400 "no event" | the end point sends a persisted query's answer | `Payload=event` |
| preview route 401 | the token expired or the CMS's secret key rotated | create a new token |
| preview route 503 | the CMS could not be reached | check the client's URL from the server |
| `XmlParseError` breaks a page | malformed rich text | parse in `try` ([rich-text-and-images.md](rich-text-and-images.md)) |
| image not shown | the alias was not asked for, or the URL is unsafe | add it to `variations(aliases:)` |
| `ExponentialRateLimitError` during SSR | all anonymous server renders share one IP budget | CDN cache, persisted queries, a server key |

Collect for a report: package versions (solid, client, richtext, solid-js), runtime and preset, the `requestId`, the
error's `kind` and `codes`.
