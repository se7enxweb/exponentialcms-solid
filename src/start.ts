/**
 * SolidStart helpers: API routes (src/routes/api/...) receive an APIEvent with the Web Request, and server functions
 * reach the response headers through getRequestEvent(). The types are structural, so nothing of SolidStart is imported.
 */

import {
  CDN_CACHE_CONTROL_HEADERS,
  CDN_TAG_HEADERS,
  CacheTagOverflowError,
  PREVIEW_COOKIE,
  cdnCacheTagHeaders,
  createPreviewExitHandler,
  createPreviewHandler,
  createWebhookReceiver,
  previewTokenFromRequest,
  readCookie,
  webhookResponse,
  type CdnName,
  type PreviewHandlerOptions,
  type WebhookReceiverOptions,
} from '@exponentialcms/client';

/**
 * What the route helpers read of SolidStart's `APIEvent`: its Web `request`. Structural, so nothing of SolidStart is
 * imported and any object with a `request` fits (tests, other routers).
 *
 * @example
 * ```ts
 * import { exponentialPreviewExitRoute, type APIEventLike } from '@exponentialcms/solid';
 *
 * const event: APIEventLike = { request: new Request('https://www.example.com/api/preview/exit?to=/news') };
 * const response = exponentialPreviewExitRoute()(event); // 307 to /news, cookie dropped
 * ```
 */
export interface APIEventLike {
  request: Request;
}

/**
 * What {@link withCacheTagHeaders} needs of response headers: `get`, `set`, `delete`. A Web `Headers` fits, and so
 * does SolidStart's `event.response.headers`.
 *
 * @example
 * ```ts
 * import type { HeadersLike } from '@exponentialcms/solid';
 *
 * const headers: HeadersLike = new Headers({ 'Cache-Control': 'public, s-maxage=300' });
 * headers.set('Cache-Tag', 'c58,l60');
 * ```
 */
export interface HeadersLike {
  get(name: string): string | null;
  set(name: string, value: string): void;
  delete(name: string): void;
}

/**
 * What {@link withCacheTagHeaders} reads of the event of `getRequestEvent()`: the request's headers (for the
 * preview cookie; optional) and the response's headers (written).
 *
 * @example
 * ```ts
 * import { withCacheTagHeaders, type RequestEventLike } from '@exponentialcms/solid';
 *
 * const event: RequestEventLike = {
 *   request: { headers: new Headers() },
 *   response: { headers: new Headers({ 'Cache-Control': 'public, s-maxage=300' }) },
 * };
 * withCacheTagHeaders(event, ['c58', 'l60'], 'fastly'); // { 'Surrogate-Key': 'c58 l60' }
 * ```
 */
export interface RequestEventLike {
  request?: { headers: Headers };
  /** The response stub of the event: its headers, and its status when the page or function set one. */
  response: { headers: HeadersLike; status?: number | undefined };
}

/**
 * The `POST` route of Exponential's webhooks for SolidStart (`src/routes/api/revalidate.ts`): the client's
 * `createWebhookReceiver()` and `webhookResponse()` around the event's request. It reads the raw body, checks the
 * signature and the timestamp, drops a repeated delivery and hands the cache tags of the event to `invalidate`.
 * Answers 204, 200 (duplicate), 400, 401, 405 or 413; a failing `invalidate` throws (500), so the site retries.
 *
 * @param options - The client's `WebhookReceiverOptions` (`secret`, `invalidate`, `tagPrefix`, `onEvent` ...).
 * @throws TypeError when the secret is empty.
 *
 * @example
 * ```ts
 * // src/routes/api/revalidate.ts
 * import { exponentialWebhookRoute } from '@exponentialcms/solid';
 *
 * export const POST = exponentialWebhookRoute({
 *   secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me',
 *   invalidate: async (tags) => {
 *     await cdn.purgeTags(tags);
 *   },
 * });
 * ```
 */
export function exponentialWebhookRoute(options: WebhookReceiverOptions): (event: APIEventLike) => Promise<Response> {
  const receive = createWebhookReceiver(options);
  return async (event) => webhookResponse(await receive(event.request));
}

/**
 * The `GET` route of draft previews for SolidStart (`/api/preview?token=<token>&to=/path`): the client's
 * `createPreviewHandler()`. It checks the token with the site, keeps it in an HttpOnly, SameSite=Lax cookie and
 * redirects (307) to a path of this site only; every answer is `no-store`.
 *
 * @param options - The client's `PreviewHandlerOptions` (`client`, `maxAgeSeconds`, `cookieName`, `secure`, `path`).
 *
 * @example
 * ```ts
 * // src/routes/api/preview.ts
 * import { exponentialPreviewRoute } from '@exponentialcms/solid';
 *
 * export const GET = exponentialPreviewRoute({ client, maxAgeSeconds: 600 });
 * ```
 */
export function exponentialPreviewRoute(options: PreviewHandlerOptions): (event: APIEventLike) => Promise<Response> {
  const handle = createPreviewHandler(options);
  return (event) => handle(event.request);
}

/**
 * The `GET` route that ends a preview (`/api/preview/exit?to=/path`): drops the cookie and redirects (307) to a path
 * of this site.
 *
 * @param options - `cookieName` and `path`, as given to {@link exponentialPreviewRoute}.
 *
 * @example
 * ```ts
 * // src/routes/api/preview/exit.ts
 * import { exponentialPreviewExitRoute } from '@exponentialcms/solid';
 *
 * export const GET = exponentialPreviewExitRoute();
 * ```
 */
export function exponentialPreviewExitRoute(options: { cookieName?: string; path?: string } = {}): (event: APIEventLike) => Response {
  const handle = createPreviewExitHandler(options);
  return (event) => handle(event.request);
}

/**
 * The preview token of the request's cookie (well-formed tokens only), or `undefined`. Pass `getRequestEvent()` in a
 * server function, or the `APIEvent` of a route.
 *
 * @param event - Anything with `request.headers`.
 * @param cookieName - Default `exp_preview`.
 *
 * @example
 * ```ts
 * import { previewTokenOf } from '@exponentialcms/solid';
 *
 * const token = previewTokenOf({ request });
 * const data = token
 *   ? await client.request('query ($token: String!) { node: preview(token: $token) { name } }', { token })
 *   : await client.request('query ($alias: String) { node(urlAlias: $alias) { name } }', { alias: 'news' });
 * ```
 */
export function previewTokenOf(event: { request: { headers: Headers } }, cookieName = PREVIEW_COOKIE): string | undefined {
  return previewTokenFromRequest(event.request, cookieName);
}

/**
 * The options of {@link withCacheTagHeaders}: a tag `prefix`, the `previewCookie` name, and the
 * `overflowCacheControl` of a response whose tags do not fit one header.
 *
 * @example
 * ```ts
 * import type { CacheTagHeaderOptions } from '@exponentialcms/solid';
 *
 * const options: CacheTagHeaderOptions = { prefix: 'site_', previewCookie: 'exp_preview', overflowCacheControl: 'public, max-age=60' };
 * ```
 */
export interface CacheTagHeaderOptions {
  /** Put in front of every tag (several sites in one CDN zone). */
  prefix?: string;
  /** The preview cookie (default exp_preview): a response to a request with it is private and gets no tags. */
  previewCookie?: string;
  /**
   * The Cache-Control of a response whose tags do not fit into one header of the CDN (default no-store; a short
   * `public, max-age=60` lets the CDN keep it for a while without a purge).
   */
  overflowCacheControl?: string;
}

/** The tag header of each CDN (the names of cdnCacheTagHeaders()). */
const TAG_HEADER: Record<CdnName, string> = {
  cloudflare: 'Cache-Tag',
  fastly: 'Surrogate-Key',
  netlify: 'Netlify-Cache-Tag',
  akamai: 'Edge-Cache-Tag',
  exponential: 'X-Exponential-Cache-Tags',
};

const PLAIN = /^[A-Za-z0-9_.-]{1,200}$/;

/** Responses whose tags overflowed once: they get no tag header for the rest of the request. */
const overflowed = new WeakSet<object>();

/** Drops every CDN cache header and every tag header: nothing may keep or purge-tag a private answer. */
function dropSharedCacheHeaders(headers: HeadersLike): void {
  for (const header of [...CDN_CACHE_CONTROL_HEADERS, ...CDN_TAG_HEADERS]) {
    headers.delete(header);
  }
}

/** Makes a response private: `private, no-store`, no CDN cache or tag header, and `Vary: Cookie`. */
function makeResponsePrivate(headers: HeadersLike): void {
  headers.set('Cache-Control', 'private, no-store');
  dropSharedCacheHeaders(headers);
  const vary = headers.get('Vary');
  if (vary === '*') return;
  const names = (vary ?? '').split(',').map((n) => n.trim()).filter(Boolean);
  if (!names.some((n) => n.toLowerCase() === 'cookie')) names.push('Cookie');
  headers.set('Vary', names.join(', '));
}

/**
 * Tags the response of a server function or a page with the purge tags of the answers it shows, in the header of
 * your CDN; called several times in one request, it joins the tags and returns the header written. It never makes a
 * response more public than it is:
 * - a request with the preview cookie, or a response that sets a cookie, is made private: `Cache-Control: private,
 *   no-store`, no CDN cache header (`CDN-Cache-Control`, `Surrogate-Control` ...), no tag header, `Vary: Cookie`;
 * - a response that is already `private` or `no-store` loses every tag and CDN cache header;
 * - a response whose status is not 2xx (`event.response.status`) is left as it is, untagged;
 * - tags that do not fit one header drop the tag header and every CDN cache header and set
 *   `overflowCacheControl` (default `no-store`) for the rest of the request.
 *
 * @param event - The event of `getRequestEvent()` (or any {@link RequestEventLike}).
 * @param tags - The cache tags of one answer (`ClientResult.cacheTags`).
 * @param cdn - `cloudflare`, `fastly`, `netlify`, `akamai` or `exponential` (default).
 * @param options - See {@link CacheTagHeaderOptions}.
 * @throws TypeError for a prefix with characters other than letters, digits, `_ . -`.
 *
 * @example
 * ```ts
 * import { getRequestEvent } from 'solid-js/web';
 * import { withCacheTagHeaders } from '@exponentialcms/solid';
 *
 * async function loadPage(alias: string) {
 *   'use server';
 *   const result = await client.execute('query ($alias: String) { node(urlAlias: $alias) { name } }', { alias });
 *   const event = getRequestEvent();
 *   if (event) withCacheTagHeaders(event, result.cacheTags, 'cloudflare');
 *   return result.data;
 * }
 * ```
 */
export function withCacheTagHeaders(
  event: RequestEventLike,
  tags: Iterable<string>,
  cdn: CdnName = 'exponential',
  options: CacheTagHeaderOptions = {},
): Record<string, string> {
  const headers = event.response.headers;
  const name = TAG_HEADER[cdn];
  const prefix = options.prefix ?? '';
  if (prefix !== '' && !PLAIN.test(prefix)) {
    throw new TypeError('a tag prefix holds letters, digits, _ . and - only');
  }
  const cookie = event.request ? readCookie(event.request.headers.get('Cookie'), options.previewCookie ?? PREVIEW_COOKIE) : undefined;
  if (cookie !== undefined || headers.get('Set-Cookie') !== null) {
    // a preview, or an answer for one visitor: nothing shared may keep it
    makeResponsePrivate(headers);
    return {};
  }
  if (overflowed.has(headers)) {
    return {};
  }
  const control = headers.get('Cache-Control') ?? '';
  if (/(^|[\s,])(private|no-store)([\s,=]|$)/i.test(control)) {
    // a response kept out of shared caches has nothing to purge there, and no CDN may keep it on its own
    dropSharedCacheHeaders(headers);
    return {};
  }
  const status = event.response.status;
  if (status !== undefined && (status < 200 || status > 299)) {
    // an error page or a redirect is not tagged: a purge must never keep it alive
    return {};
  }
  const before = (headers.get(name) ?? '').split(/[\s,]+/).filter(Boolean);
  const added = [...tags].map((tag) => prefix + tag);
  let joined: Record<string, string>;
  try {
    joined = cdnCacheTagHeaders([...before, ...added], cdn);
  } catch (error) {
    if (!(error instanceof CacheTagOverflowError)) {
      throw error;
    }
    overflowed.add(headers);
    dropSharedCacheHeaders(headers);
    headers.set('Cache-Control', options.overflowCacheControl ?? 'no-store');
    return {};
  }
  for (const [key, value] of Object.entries(joined)) {
    headers.set(key, value);
  }
  return joined;
}
