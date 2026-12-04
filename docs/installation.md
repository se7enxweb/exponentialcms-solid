# Installation

**What this is.** How to add `@exponentialcms/solid` to a SolidJS or SolidStart project, its peers, the runtimes it
runs on, and the build conditions Solid needs. **When to use it.** Setting up a project.

Quick example:

```bash
npm install @exponentialcms/client @exponentialcms/richtext @exponentialcms/solid
```

## Package managers

| Tool | Command |
|---|---|
| npm | `npm install @exponentialcms/client @exponentialcms/richtext @exponentialcms/solid` |
| pnpm | `pnpm add @exponentialcms/client @exponentialcms/richtext @exponentialcms/solid` |
| Yarn | `yarn add @exponentialcms/client @exponentialcms/richtext @exponentialcms/solid` |
| Bun | `bun add @exponentialcms/client @exponentialcms/richtext @exponentialcms/solid` |
| Deno | `deno add npm:@exponentialcms/client npm:@exponentialcms/richtext npm:@exponentialcms/solid` |

### Before the first npm release

Until 1.0.0 is on the npm registry, install the three from GitHub. Each builds itself on install (`prepare`):

```bash
npm install github:se7enxweb/exponentialcms-client github:se7enxweb/exponentialcms-richtext github:se7enxweb/exponentialcms-solid
```

Pin commits for reproducible builds (`github:se7enxweb/exponentialcms-solid#<commit>`). Use a **current** client and
rich text package: the webhook route's body limit and raw-byte signature check, the preview route's 503, and
`imageProps()`'s width checks come from the client, and Markdown-safe link encoding from the rich text package.

## Peers

| Peer | Version | Used for |
|---|---|---|
| `solid-js` | 1.8 or later | `createResource`, signals, `onCleanup` |
| `@exponentialcms/client` | 1.x | the client, webhook receiver, preview handlers, CDN tag headers, image attributes |
| `@exponentialcms/richtext` | 1.x | `richTextHtml()` |

The package has no runtime dependencies of its own and imports nothing of SolidStart: its route and event types are
structural (`{ request: Request }`, `{ response: { headers } }`), so it also works with any router that hands you a
Web `Request`.

## Runtimes

| Runtime | Tested in CI | Notes |
|---|---|---|
| Node.js 20, 22, 24 | yes | tests and examples run with `--conditions=browser` (client build) and without it (server build, example 05) |
| SolidStart presets (node, Vercel, Netlify, Cloudflare, Deno, Bun) | no | uses only Web standard APIs and `solid-js` |
| Browsers | no (jsdom-free tests use Solid's browser build in Node) | anonymous client only |

## Solid's build conditions

`solid-js` ships a **browser** build (reactive) and a **server** build (renders once, no effects), chosen by the
package `exports` condition. Vite and SolidStart pick the right one. In plain Node (tests, scripts) the default is the
server build, where `createExponentialQuery()` renders once and `cacheTags()` stays `[]`; run client-side tests with
`node --conditions=browser`, as this package's tests do.

## Module formats

ESM (`dist/esm`) and CommonJS (`dist/cjs`), both typed, `sideEffects: false`. The CommonJS build is checked in CI
(`npm run check:cjs`).

## TypeScript

The types need `moduleResolution` `node16`, `nodenext` or `bundler`, and Solid's JSX settings in your app:

```json
{
  "compilerOptions": {
    "jsx": "preserve",
    "jsxImportSource": "solid-js",
    "moduleResolution": "bundler",
    "strict": true
  }
}
```

The package itself ships no JSX (Solid's JSX needs Solid's compiler), so it needs no JSX settings of its own.
