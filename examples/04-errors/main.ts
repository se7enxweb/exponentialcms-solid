// A failing query: the resource's error, the state, and the tags cleared.
import assert from 'node:assert/strict';
import { createClient, ExponentialGraphQLError } from '@exponentialcms/client';
import { createRoot, createSignal } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    Page: (request) =>
      request.variables?.['alias'] === 'secret'
        ? { data: { node: null }, errors: [{ message: 'Not allowed', extensions: { code: 'FORBIDDEN' } }] }
        : { data: { node: { name: 'News' } }, cacheTags: ['ez-all', 'c70', 'l80'] },
  },
});
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch, retry: false });
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

await createRoot(async (dispose) => {
  const [alias, setAlias] = createSignal('news');
  const page = createExponentialQuery<{ node: { name: string } | null }, { alias: string }>(
    client,
    'query Page($alias: String) { node(urlAlias: $alias) { name } }',
    () => ({ alias: alias() }),
  );
  await tick();
  assert.deepEqual(page.cacheTags(), ['ez-all', 'c70', 'l80']);

  setAlias('secret');
  await tick();
  const error: unknown = page.data.error;
  show(page.data.state, error instanceof ExponentialGraphQLError ? error.codes : error);
  assert.equal(page.data.state, 'errored');
  assert.ok(error instanceof ExponentialGraphQLError && error.hasCode('FORBIDDEN'));
  assert.deepEqual(page.cacheTags(), [], 'no tags of an answer the page does not show');

  setAlias('news');
  await tick();
  assert.equal(page.data.state, 'ready');
  dispose();
});
