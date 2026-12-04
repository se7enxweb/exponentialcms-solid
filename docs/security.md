# Security

**What this is.** What `@exponentialcms/solid` guards for you and what remains your job in a Solid or SolidStart app.
**When to use it.** Before production, and in every review of code that renders HTML, handles keys, previews or
webhooks.

Quick example, the three rules:

```ts
// 1. keys only in server-only modules (never imported by a component)
// 2. rich text only through richTextHtml(); your renderEmbed/renderCustom escape what they insert
import { richTextHtml } from '@exponentialcms/solid';
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const html = richTextHtml('<section><paragraph>Hi</paragraph></section>', {
  renderCustom: (name, attributes, childrenHtml) => `<aside class="${escape(name)}">${childrenHtml}</aside>`,
});
// 3. values as GraphQL variables, never interpolated into query text
```

## What the package does

| Risk | Guard |
|---|---|
| HTML injection through rich text | `richTextHtml()` escapes every text and attribute and drops unsafe link schemes |
| `javascript:` / `data:` image addresses | `imageProps()` returns `null` for unsafe URLs |
| forged or replayed webhooks | HMAC-SHA-256 over the raw body, 300 s timestamp window, duplicate deliveries dropped |
| oversized webhook bodies | the client's body limit (current client): 413 |
| open redirects from preview routes | paths of this site only |
| preview tokens readable by scripts | `HttpOnly`, `SameSite=Lax`, `Secure` on https |
| drafts in a CDN | a request with the preview cookie is made `private, no-store` and untagged |
| header injection through tags | only plain tag names reach CDN headers; a bad prefix throws |
| stale requests | aborted, so an old answer never replaces a new one |

## Your job

- **Keys:** a module that a component imports is in the browser bundle. Keep `apiKey()` clients in
  `*.server.ts` modules used only by `'use server'` functions and API routes. `VITE_*` variables are public.
- **innerHTML:** use it only with `richTextHtml()` output; never with strings from elsewhere.
- **Custom renderers:** escape everything your `renderEmbed` and `renderCustom` put into HTML.
- **CDN headers on private responses:** `withCacheTagHeaders()` removes only its own tag header on previews. If you
  set `CDN-Cache-Control`, `Surrogate-Control` or similar, remove them on private responses, or use the client's
  `makePrivate()` on `event.response.headers`.
- **Responses that set cookies:** do not tag them; the helper cannot tell.
- **Shared domains:** use the `__Host-exp_preview` cookie name everywhere.
- **TLS proxies:** `secure: true` on the preview route.

Report vulnerabilities privately to the maintainers (see the repository's security policy), not in a public issue.
