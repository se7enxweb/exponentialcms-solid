/**
 * SolidStart helpers: API routes (src/routes/api/...) receive an APIEvent with the Web Request, and server functions
 * reach the response headers through getRequestEvent(). The types are structural, so nothing of SolidStart is imported.
 */

import {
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
}

/**
 * Tags the response of a server function or a page with the purge tags of the answers it shows, in the header of
 * your CDN. Called several times in one request, it joins the tags. A request with the preview cookie gets
 * `Cache-Control: private, no-store` and no tag header, so a shared cache never keeps a draft.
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
  const probe = cdnCacheTagHeaders(['ez-all'], cdn);
  const name = Object.keys(probe)[0] ?? 'X-Exponential-Cache-Tags';
  const cookie = event.request ? readCookie(event.request.headers.get('Cookie'), options.previewCookie ?? PREVIEW_COOKIE) : undefined;
  if (cookie !== undefined) {
    headers.set('Cache-Control', 'private, no-store');
    headers.delete(name);
    return {};
  }
  const control = headers.get('Cache-Control') ?? '';
  if (/\b(private|no-store)\b/i.test(control)) {
    // a response kept out of shared caches has nothing to purge there
    return {};
  }
  const before = (headers.get(name) ?? '').split(/[\s,]+/).filter(Boolean);
  const added = Object.values(cdnCacheTagHeaders(tags, cdn, options.prefix ?? ''))[0]?.split(/[\s,]+/) ?? [];
  const joined = cdnCacheTagHeaders([...before, ...added], cdn);
  for (const [key, value] of Object.entries(joined)) {
    headers.set(key, value);
  }
  return joined;
}
