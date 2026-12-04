// The SolidStart POST route of Exponential's webhooks.
import assert from 'node:assert/strict';
import { signWebhook } from '@exponentialcms/client';
import { exponentialWebhookRoute, type APIEventLike } from '@exponentialcms/solid';
import { show } from '../_mock/site.js';

const purged: string[][] = [];
// src/routes/api/revalidate.ts
const POST = exponentialWebhookRoute({
  secret: 's3cret',
  tagPrefix: 'blog_',
  invalidate: (tags) => {
    purged.push(tags);
  },
});

async function delivery(deliveryId: string, secret = 's3cret'): Promise<APIEventLike> {
  const body = JSON.stringify({
    data: { contentEvent: { id: 'e1', event: 'publish', time: '2026-10-30T09:15:02Z', objectId: 312, nodeIds: [868], parentNodeIds: [556] } },
    extensions: { schema: 'exp-graphql-webhook/1', webhook: 'front', delivery: deliveryId, attempt: 1 },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  return {
    request: new Request('https://front.example.com/api/revalidate', {
      method: 'POST',
      body,
      headers: { 'X-Exponential-Timestamp': timestamp, 'X-Exponential-Delivery': deliveryId, 'X-Exponential-Signature': await signWebhook(secret, timestamp, body) },
    }),
  };
}

const first = await POST(await delivery('d1'));
show(first.status, purged[0]);
assert.equal(first.status, 204);
assert.deepEqual(purged[0], ['blog_c312', 'blog_l868', 'blog_pl556', 'blog_l556', 'blog_p556', 'blog_dq']);

assert.equal((await POST(await delivery('d1'))).status, 200, 'a repeated delivery');
assert.equal((await POST(await delivery('d2', 'wrong'))).status, 401, 'a bad signature');
assert.equal(purged.length, 1);
assert.throws(() => exponentialWebhookRoute({ secret: '', invalidate: () => undefined }), TypeError);
