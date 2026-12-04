import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoot, createSignal } from 'solid-js';
import { signWebhook, type ClientResult, type RequestOptions } from '@exponentialcms/client';
import {
  createExponentialQuery,
  exponentialFetcher,
  exponentialPreviewExitRoute,
  exponentialPreviewRoute,
  exponentialWebhookRoute,
  imageProps,
  previewTokenOf,
  richTextHtml,
  withCacheTagHeaders,
  type QueryClient,
} from '../src/index.js';

interface Call {
  variables: Record<string, unknown> | undefined;
  signal: AbortSignal | undefined;
  resolve: (data: unknown, tags?: string[]) => void;
  reject: (error: unknown) => void;
}

/** A client whose answers the test hands out by hand, in any order. */
function manualClient() {
  const calls: Call[] = [];
  const client = {
    execute: <TData>(_document: string, variables?: Record<string, unknown>, options?: RequestOptions) =>
      new Promise<ClientResult<TData>>((resolve, reject) => {
        calls.push({
          variables,
          signal: options?.signal,
          resolve: (data, tags = ['ez-all']) => resolve({ data: data as TData, cacheTags: tags } as ClientResult<TData>),
          reject,
        });
      }),
  } as QueryClient;
  return { client, calls };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

test('the fetcher aborts the request before and knows the latest answer', async () => {
  const { client, calls } = manualClient();
  const f = exponentialFetcher(client, 'q');
  const first = f.fetch({ id: 1 });
  const second = f.fetch({ id: 2 });
  assert.equal(calls[0]?.signal?.aborted, true);
  assert.equal(calls[1]?.signal?.aborted, false);
  calls[1]?.resolve({ n: 2 });
  calls[0]?.resolve({ n: 1 });
  assert.equal(f.isLatest(await second), true);
  assert.equal(f.isLatest(await first), false);
  const third = f.fetch(undefined);
  f.abort();
  assert.equal(calls[2]?.signal?.aborted, true);
  assert.equal(calls[2]?.variables, undefined);
  calls[2]?.resolve({ n: 3 });
  assert.equal(f.isLatest(await third), false, 'after abort() no answer is the latest');
});

test('createExponentialQuery follows the variables accessor and exposes the cache tags', async () => {
  const { client, calls } = manualClient();
  const [id, setId] = createSignal(1);
  let dispose: () => void = () => undefined;
  const q = createRoot((d) => {
    dispose = d;
    return createExponentialQuery<{ n: number }>(client, 'query ($id: Int) { node(id: $id) { id } }', () => ({ id: id() }));
  });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0]?.variables, { id: 1 });
  assert.equal(q.data.loading, true);

  setId(2);
  assert.equal(calls.length, 2);
  assert.equal(calls[0]?.signal?.aborted, true, 'the request before is aborted');
  calls[1]?.resolve({ n: 2 }, ['ez-all', 'c2']);
  await tick();
  calls[0]?.resolve({ n: 1 }, ['ez-all', 'c1']);
  await tick();
  assert.deepEqual(q.data(), { n: 2 }, 'the stale answer does not win');
  assert.deepEqual(q.cacheTags(), ['ez-all', 'c2']);

  q.refetch();
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[2]?.variables, { id: 2 });
  dispose();
  assert.equal(calls[2]?.signal?.aborted, true, 'disposing the owner aborts the request');
});

test('false holds the query back, and no variables send none', async () => {
  const { client, calls } = manualClient();
  const [ready, setReady] = createSignal(false);
  createRoot(() => createExponentialQuery(client, 'q', () => (ready() ? { id: 1 } : false)));
  assert.equal(calls.length, 0);
  setReady(true);
  assert.equal(calls.length, 1);
  const q = createRoot(() => createExponentialQuery<{ ok: boolean }>(client, '{ siteaccess { name } }'));
  assert.equal(calls.length, 2);
  assert.equal(calls[1]?.variables, undefined);
  calls[1]?.reject(new Error('boom'));
  await tick();
  assert.equal((q.data.error as Error).message, 'boom');
});

async function signed(body: string, secret = 's') {
  const ts = String(Math.floor(Date.now() / 1000));
  return new Request('https://x/api/revalidate', {
    method: 'POST',
    body,
    headers: { 'X-Exponential-Timestamp': ts, 'X-Exponential-Signature': await signWebhook(secret, ts, body), 'X-Exponential-Delivery': 'd1' },
  });
}

test('the webhook route checks the signature over the raw body and purges the tags of the event', async () => {
  const dropped: string[][] = [];
  const post = exponentialWebhookRoute({ secret: 's', invalidate: (tags) => void dropped.push(tags) });
  const body = JSON.stringify({ data: { contentEvent: { id: '1', time: 't', event: 'publish', objectId: 12, nodeIds: [14], parentNodeIds: [2] } }, extensions: {} });
  assert.equal((await post({ request: await signed(body) })).status, 204);
  assert.deepEqual(dropped, [['c12', 'l14', 'pl2', 'l2', 'p2', 'dq']]);
  assert.equal((await post({ request: await signed(body) })).status, 200, 'a repeated delivery is dropped');
  assert.equal((await post({ request: await signed(body, 'wrong') })).status, 401, 'a forged event is refused');
  assert.equal((await post({ request: new Request('https://x/api/revalidate') })).status, 405);
  assert.equal(dropped.length, 1);
});

test('the preview route keeps a checked token in an HttpOnly cookie and redirects on this site only', async () => {
  const client = { request: async <T>(_q: unknown, v?: Record<string, unknown>) => ({ preview: v?.['token'] === 'good.token' ? { id: 1 } : null }) as T };
  const get = exponentialPreviewRoute({ client });
  const ok = await get({ request: new Request('https://x/api/preview?token=good.token&to=/news/a') });
  assert.equal(ok.status, 307);
  assert.equal(ok.headers.get('Location'), '/news/a');
  assert.match(ok.headers.get('Set-Cookie') ?? '', /^exp_preview=good\.token; Path=\/; HttpOnly; SameSite=Lax; Max-Age=600; Secure$/);
  assert.equal(ok.headers.get('Cache-Control'), 'no-store');
  const away = await get({ request: new Request('https://x/api/preview?token=good.token&to=//evil.example') });
  assert.equal(away.headers.get('Location'), '/', 'never another host');
  assert.equal((await get({ request: new Request('https://x/api/preview?token=bad') })).status, 401);
  assert.equal((await get({ request: new Request('https://x/api/preview') })).status, 400);
  const exit = exponentialPreviewExitRoute()({ request: new Request('https://x/api/preview/exit?to=https://evil.example') });
  assert.equal(exit.headers.get('Location'), '/');
  assert.match(exit.headers.get('Set-Cookie') ?? '', /Max-Age=0/);
});

test('previewTokenOf reads only a well-formed token of the cookie', () => {
  const event = (cookie: string) => ({ request: new Request('https://x/', { headers: { Cookie: cookie } }) });
  assert.equal(previewTokenOf(event('a=1; exp_preview=abc.DEF-1')), 'abc.DEF-1');
  assert.equal(previewTokenOf(event('exp_preview=<script>')), undefined);
  assert.equal(previewTokenOf(event('other=1')), undefined);
  assert.equal(previewTokenOf(event('mine=t1'), 'mine'), 't1');
});

test('withCacheTagHeaders joins the tags of several calls in the CDN header', () => {
  const response = { headers: new Headers() };
  withCacheTagHeaders({ request: new Request('https://x/'), response }, ['ez-all', 'c1'], 'cloudflare');
  const out = withCacheTagHeaders({ response }, ['ez-all', 'l2', 'bad tag', 'x:y'], 'cloudflare');
  assert.equal(response.headers.get('Cache-Tag'), 'ez-all,c1,l2');
  assert.deepEqual(out, { 'Cache-Tag': 'ez-all,c1,l2' });
  const fastly = { headers: new Headers() };
  withCacheTagHeaders({ response: fastly }, ['ez-all', 'c1'], 'fastly', { prefix: 'site_' });
  assert.equal(fastly.headers.get('Surrogate-Key'), 'site_ez-all site_c1');
  const plain = { headers: new Headers() };
  withCacheTagHeaders({ response: plain }, ['c9']);
  assert.equal(plain.headers.get('X-Exponential-Cache-Tags'), 'c9');
  assert.deepEqual(withCacheTagHeaders({ response: { headers: new Headers() } }, []), {}, 'no tags, no header');
});

test('a preview request is private and never tagged', () => {
  const response = { headers: new Headers({ 'Cache-Tag': 'ez-all' }) };
  const request = new Request('https://x/', { headers: { Cookie: 'exp_preview=tok' } });
  assert.deepEqual(withCacheTagHeaders({ request, response }, ['c1'], 'cloudflare'), {});
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(response.headers.get('Cache-Tag'), null, 'a tag set before is dropped');
  const later = withCacheTagHeaders({ response }, ['c2'], 'cloudflare');
  assert.deepEqual(later, {}, 'a private response gets no tags later either');
  assert.equal(response.headers.get('Cache-Tag'), null);
});

test('richTextHtml escapes text and drops unsafe links; it takes XML or a tree', () => {
  const xml = '<section><paragraph>a &lt;script&gt;alert(1)&lt;/script&gt; <link href="javascript:alert(1)">x</link> <link node_id="5">y</link></paragraph></section>';
  const html = richTextHtml(xml, { resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined) });
  assert.doesNotMatch(html, /<script/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<a href="\/node\/5">y<\/a>/);
  assert.equal(richTextHtml({ type: 'document', children: [{ type: 'paragraph', children: [{ type: 'text', value: '<b>' }] }] }), '<p>&lt;b&gt;</p>');
  assert.equal(richTextHtml(null), '');
});

test('imageProps gives safe <img> props or null', () => {
  const image = {
    alt: 'A cat',
    variations: [
      { alias: 'small', url: '/var/small.jpg', width: 480, height: 320 },
      { alias: 'large', url: 'https://cdn.example.com/large.jpg', width: 1200, height: 800 },
      { alias: 'evil', url: 'javascript:alert(1)', width: 1, height: 1 },
    ],
  };
  assert.deepEqual(imageProps(image, 'large', { srcSetAliases: ['small', 'large', 'evil'], sizes: '100vw', loading: 'eager' }), {
    src: 'https://cdn.example.com/large.jpg',
    alt: 'A cat',
    width: 1200,
    height: 800,
    srcset: '/var/small.jpg 480w, https://cdn.example.com/large.jpg 1200w',
    sizes: '100vw',
    loading: 'eager',
    decoding: 'async',
  });
  assert.equal(imageProps(image, 'evil'), null);
  assert.equal(imageProps(null, 'large'), null);
  assert.equal(imageProps(image, 'small')?.loading, 'lazy');
});

test('too many tags for one header: no tag header, no-store or the chosen Cache-Control', () => {
  const tags = Array.from({ length: 3000 }, (_, i) => `c${i + 1}`);
  const response = { headers: new Headers({ 'Cache-Tag': 'ez-all' }) };
  assert.deepEqual(withCacheTagHeaders({ response }, tags, 'cloudflare'), {});
  assert.equal(response.headers.get('Cache-Tag'), null);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(withCacheTagHeaders({ response }, ['c1'], 'cloudflare'), {}, 'later calls add nothing');
  assert.equal(response.headers.get('Cache-Tag'), null);
  const short = { headers: new Headers() };
  withCacheTagHeaders({ response: short }, tags, 'cloudflare', { overflowCacheControl: 'public, max-age=60' });
  assert.equal(short.headers.get('Cache-Control'), 'public, max-age=60');
  withCacheTagHeaders({ response: short }, ['c1'], 'cloudflare');
  assert.equal(short.headers.get('Cache-Tag'), null, 'an overflowed response stays untagged');
  assert.throws(() => withCacheTagHeaders({ response: { headers: new Headers() } }, ['c1'], 'cloudflare', { prefix: 'a b' }), /prefix/);
  const set = { headers: new Headers({ 'Cache-Control': 'private' }) };
  assert.deepEqual(withCacheTagHeaders({ response: set }, ['c1'], 'cloudflare'), {}, 'a private response is never tagged');
});

test('cacheTags is emptied after a failure and while the query is held back', async () => {
  const { client, calls } = manualClient();
  const [vars, setVars] = createSignal<{ id: number } | false>({ id: 1 });
  const q = createRoot(() => createExponentialQuery(client, 'q', vars));
  calls[0]?.resolve({ n: 1 }, ['ez-all', 'c1']);
  await tick();
  assert.deepEqual(q.cacheTags(), ['ez-all', 'c1']);
  setVars({ id: 2 });
  calls[1]?.reject(new Error('boom'));
  await tick();
  assert.deepEqual(q.cacheTags(), [], 'no tags after a failure');
  setVars({ id: 3 });
  calls[2]?.resolve({ n: 3 }, ['ez-all', 'c3']);
  await tick();
  assert.deepEqual(q.cacheTags(), ['ez-all', 'c3']);
  setVars({ id: 4 });
  setVars(false);
  assert.equal(calls[3]?.signal?.aborted, true, 'holding back aborts the request on its way');
  assert.deepEqual(q.cacheTags(), [], 'no tags while held back');
});

test('withCacheTagHeaders never tags a response that sets a cookie, and makes it private', () => {
  const response = { headers: new Headers({ 'Cache-Control': 'public, s-maxage=300', 'CDN-Cache-Control': 'max-age=600', 'Set-Cookie': 'session=1' }) };
  assert.deepEqual(withCacheTagHeaders({ response }, ['c1'], 'cloudflare'), {});
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(response.headers.get('Cache-Tag'), null);
  assert.equal(response.headers.get('CDN-Cache-Control'), null);
  assert.equal(response.headers.get('Vary'), 'Cookie');
});

test('withCacheTagHeaders leaves a response that is not 2xx untagged', () => {
  for (const status of [301, 404, 500]) {
    const response = { status, headers: new Headers({ 'Cache-Control': 'public, s-maxage=300' }) };
    assert.deepEqual(withCacheTagHeaders({ response }, ['c1'], 'cloudflare'), {}, `status ${status}`);
    assert.equal(response.headers.get('Cache-Tag'), null);
  }
  const ok = { status: 200, headers: new Headers() };
  assert.deepEqual(withCacheTagHeaders({ response: ok }, ['c1'], 'cloudflare'), { 'Cache-Tag': 'c1' });
});

test('a preview response loses every CDN cache and tag header and varies by cookie', () => {
  const request = new Request('https://x/', { headers: { Cookie: 'exp_preview=good.token' } });
  const response = {
    headers: new Headers({
      'Cache-Control': 'public, s-maxage=300',
      'CDN-Cache-Control': 'max-age=600',
      'Surrogate-Control': 'max-age=600',
      'Surrogate-Key': 'c1',
      'Cache-Tag': 'c1',
      Vary: 'Accept-Encoding',
    }),
  };
  assert.deepEqual(withCacheTagHeaders({ request, response }, ['c2'], 'cloudflare'), {});
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  for (const name of ['CDN-Cache-Control', 'Surrogate-Control', 'Surrogate-Key', 'Cache-Tag']) {
    assert.equal(response.headers.get(name), null, name);
  }
  assert.equal(response.headers.get('Vary'), 'Accept-Encoding, Cookie');
});

test('a private response keeps no CDN cache header either', () => {
  const response = { headers: new Headers({ 'Cache-Control': 'private', 'CDN-Cache-Control': 'max-age=600', 'Cache-Tag': 'c1' }) };
  assert.deepEqual(withCacheTagHeaders({ response }, ['c2'], 'cloudflare'), {});
  assert.equal(response.headers.get('CDN-Cache-Control'), null);
  assert.equal(response.headers.get('Cache-Tag'), null);
});
