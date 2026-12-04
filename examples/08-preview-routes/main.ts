// Draft previews: the enter and exit routes, and the token in a server function.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { exponentialPreviewExitRoute, exponentialPreviewRoute, previewTokenOf } from '@exponentialcms/solid';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    ExponentialPreviewCheck: (request) =>
      request.variables?.['token'] === 'exp1.valid'
        ? { data: { preview: { id: 59338 } } }
        : { data: { preview: null }, errors: [{ message: 'The preview token is not valid.', extensions: { code: 'FORBIDDEN' } }] },
    Draft: () => ({ data: { node: { name: 'News (draft)' } } }),
  },
});
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch, retry: false });

// src/routes/api/preview.ts and src/routes/api/preview/exit.ts
const GET = exponentialPreviewRoute({ client, maxAgeSeconds: 600 });
const EXIT = exponentialPreviewExitRoute();

const entered = await GET({ request: new Request('https://www.example.com/api/preview?token=exp1.valid&to=/news') });
show(entered.status, entered.headers.get('Location'), entered.headers.get('Set-Cookie'));
assert.equal(entered.status, 307);
assert.equal(entered.headers.get('Location'), '/news');
assert.match(entered.headers.get('Set-Cookie') ?? '', /^exp_preview=exp1\.valid; Path=\/; HttpOnly; SameSite=Lax; Max-Age=600; Secure$/);

assert.equal((await GET({ request: new Request('https://www.example.com/api/preview?token=exp1.forged') })).status, 401);
assert.equal((await GET({ request: new Request('https://www.example.com/api/preview?token=exp1.valid&to=//evil.example') })).headers.get('Location'), '/');

// a server function of the page: the draft while the cookie is there
const request = new Request('https://www.example.com/news', { headers: { Cookie: 'exp_preview=exp1.valid' } });
const token = previewTokenOf({ request });
assert.equal(token, 'exp1.valid');
const draft = token
  ? await client.request<{ node: { name: string } | null }>('query Draft($token: String!) { node: preview(token: $token) { name } }', { token })
  : null;
assert.equal(draft?.node?.name, 'News (draft)');

const left = EXIT({ request: new Request('https://www.example.com/api/preview/exit?to=/news') });
assert.equal(left.status, 307);
assert.match(left.headers.get('Set-Cookie') ?? '', /Max-Age=0/);
