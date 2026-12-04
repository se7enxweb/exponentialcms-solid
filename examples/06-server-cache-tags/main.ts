// withCacheTagHeaders(): tag the response of a server function for the CDN, safely.
import assert from 'node:assert/strict';
import { withCacheTagHeaders, type CacheTagHeaderOptions, type HeadersLike, type RequestEventLike } from '@exponentialcms/solid';
import { show } from '../_mock/site.js';

// what getRequestEvent() gives a server function in SolidStart
function event(cookie?: string, status?: number): RequestEventLike & { response: { headers: Headers } } {
  return {
    request: { headers: new Headers(cookie ? { Cookie: cookie } : {}) },
    response: { headers: new Headers({ 'Cache-Control': 'public, s-maxage=300', 'CDN-Cache-Control': 'max-age=600' }), status },
  };
}

// 1. two queries of one page: their tags are joined in one header
const page = event();
withCacheTagHeaders(page, ['ez-all', 'c58', 'l60'], 'cloudflare');
const written = withCacheTagHeaders(page, ['c312', 'l868'], 'cloudflare');
show(written);
assert.equal(page.response.headers.get('Cache-Tag'), 'ez-all,c58,l60,c312,l868');

// 2. a prefix per site (the webhook route then needs the same tagPrefix)
const options: CacheTagHeaderOptions = { prefix: 'blog_' };
const prefixed = event();
withCacheTagHeaders(prefixed, ['c58'], 'fastly', options);
assert.equal(prefixed.response.headers.get('Surrogate-Key'), 'blog_c58');
assert.throws(() => withCacheTagHeaders(event(), ['c1'], 'fastly', { prefix: 'bad prefix' }), TypeError);

// 3. a request with the preview cookie: private, no CDN cache or tag header, Vary: Cookie
const draft = event('exp_preview=exp1.abc');
withCacheTagHeaders(draft, ['c58'], 'cloudflare');
assert.equal(draft.response.headers.get('Cache-Control'), 'private, no-store');
assert.equal(draft.response.headers.get('Cache-Tag'), null);
assert.equal(draft.response.headers.get('CDN-Cache-Control'), null);
assert.equal(draft.response.headers.get('Vary'), 'Cookie');

// 4. a response that is already private is left untagged, and no CDN keeps it on its own
const account = event();
account.response.headers.set('Cache-Control', 'private, max-age=0');
assert.deepEqual(withCacheTagHeaders(account, ['c58'], 'cloudflare'), {});
assert.equal(account.response.headers.get('CDN-Cache-Control'), null);

// 4b. a response that sets a cookie is made private, like a preview
const signIn = event();
signIn.response.headers.set('Set-Cookie', 'session=1; HttpOnly');
assert.deepEqual(withCacheTagHeaders(signIn, ['c58'], 'cloudflare'), {});
assert.equal(signIn.response.headers.get('Cache-Control'), 'private, no-store');

// 4c. an error page or a redirect is never tagged
const missing = event(undefined, 404);
assert.deepEqual(withCacheTagHeaders(missing, ['c58'], 'cloudflare'), {});
assert.equal(missing.response.headers.get('Cache-Tag'), null);

// 5. too many tags for one header: no tag header, overflowCacheControl, remembered for the request
const huge = event();
const many = Array.from({ length: 4000 }, (_, i) => `c${i}`);
withCacheTagHeaders(huge, many, 'cloudflare', { overflowCacheControl: 'public, max-age=60' });
assert.equal(huge.response.headers.get('Cache-Tag'), null);
assert.equal(huge.response.headers.get('Cache-Control'), 'public, max-age=60');
assert.deepEqual(withCacheTagHeaders(huge, ['c1'], 'cloudflare'), {}, 'still untagged');

// HeadersLike: any object with get/set/delete works
const plain = new Map<string, string>();
const headersLike: HeadersLike = {
  get: (n) => plain.get(n.toLowerCase()) ?? null,
  set: (n, v) => void plain.set(n.toLowerCase(), v),
  delete: (n) => void plain.delete(n.toLowerCase()),
};
withCacheTagHeaders({ response: { headers: headersLike } }, ['c1'], 'netlify');
assert.equal(plain.get('netlify-cache-tag'), 'c1');
