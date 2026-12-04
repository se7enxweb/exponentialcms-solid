/**
 * SolidStart helpers: API routes (src/routes/api/...) receive an APIEvent with the Web Request, and server functions
 * reach the response headers through getRequestEvent(). The types are structural, so nothing of SolidStart is imported.
 */

import {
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

/** What the helpers read of SolidStart's APIEvent. */
export interface APIEventLike {
  request: Request;
}

/** What withCacheTagHeaders() needs of response headers (a Headers fits). */
export interface HeadersLike {
  get(name: string): string | null;
  set(name: string, value: string): void;
  delete(name: string): void;
}

/** What withCacheTagHeaders() reads of the event of getRequestEvent(). */
export interface RequestEventLike {
  request?: { headers: Headers };
  response: { headers: HeadersLike };
}

/**
 * The POST route of Exponential's webhooks: checks the signature over the raw body, drops a repeated delivery and hands
 * the cache tags of the event to your cache.
 *
 *   // src/routes/api/revalidate.ts
 *   export const POST = exponentialWebhookRoute({
 *     secret: process.env.EXPONENTIAL_WEBHOOK_SECRET!,
 *     invalidate: (tags) => cdn.purgeTags(tags),
 *   });
 */
export function exponentialWebhookRoute(options: WebhookReceiverOptions): (event: APIEventLike) => Promise<Response> {
  const receive = createWebhookReceiver(options);
  return async (event) => webhookResponse(await receive(event.request));
}

/**
 * The GET route of draft previews: /api/preview?token=<preview token>&to=/path. It checks the token with the site,
 * keeps it in an HttpOnly cookie and redirects to a path of this site only; every answer is no-store.
 *
 *   // src/routes/api/preview.ts
 *   export const GET = exponentialPreviewRoute({ client });
 */
export function exponentialPreviewRoute(options: PreviewHandlerOptions): (event: APIEventLike) => Promise<Response> {
  const handle = createPreviewHandler(options);
  return (event) => handle(event.request);
}

/**
 * The GET route that ends a preview: drops the cookie and redirects to a path of this site.
 *
 *   // src/routes/api/preview/exit.ts
 *   export const GET = exponentialPreviewExitRoute();
 */
export function exponentialPreviewExitRoute(options: { cookieName?: string; path?: string } = {}): (event: APIEventLike) => Response {
  const handle = createPreviewExitHandler(options);
  return (event) => handle(event.request);
}

/**
 * The preview token of the request's cookie (well-formed tokens only), or undefined.
 *
 *   const token = previewTokenOf(getRequestEvent()!);
 *   const data = token
 *     ? await client.request('query ($token: String!) { preview(token: $token) { name } }', { token })
 *     : await client.request(DOCUMENT, vars);
 */
export function previewTokenOf(event: { request: { headers: Headers } }, cookieName = PREVIEW_COOKIE): string | undefined {
  return previewTokenFromRequest(event.request, cookieName);
}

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

/**
 * Tags the response of a server function or a page with the purge tags of the answers it shows, in the header of
 * your CDN. Called several times in one request, it joins the tags. A request with the preview cookie gets
 * `Cache-Control: private, no-store` and no tag header, so a shared cache never keeps a draft.
 *
 * Tags that do not fit into one header of the CDN (CacheTagOverflowError of the client) drop the tag header and set
 * `Cache-Control` to `overflowCacheControl` (default no-store): an untagged page in a CDN could never be purged.
 *
 * Order with `private`: a response whose Cache-Control is already private or no-store gets no tags, so set
 * `Cache-Control: private` before calling this. Setting it afterwards leaves the tag header in place; delete it then.
 *
 *   const loadPage = query(async (alias: string) => {
 *     'use server';
 *     const result = await client.execute(DOCUMENT, { alias });
 *     withCacheTagHeaders(getRequestEvent()!, result.cacheTags, 'cloudflare');
 *     return result.data;
 *   }, 'page');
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
  if (cookie !== undefined) {
    headers.set('Cache-Control', 'private, no-store');
    headers.delete(name);
    return {};
  }
  const control = headers.get('Cache-Control') ?? '';
  if (overflowed.has(headers) || /\b(private|no-store)\b/i.test(control)) {
    // a response kept out of shared caches (or untagged after an overflow) has nothing to purge there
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
    headers.delete(name);
    headers.set('Cache-Control', options.overflowCacheControl ?? 'no-store');
    return {};
  }
  for (const [key, value] of Object.entries(joined)) {
    headers.set(key, value);
  }
  return joined;
}
