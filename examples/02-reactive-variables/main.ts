// Variables as an accessor: a change aborts the request before, null holds it back, disposing aborts.
import assert from 'node:assert/strict';
import { createClient, type RequestOptions } from '@exponentialcms/client';
import { createRoot, createSignal } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    // slow answers, so a newer request overtakes an older one
    Page: (request) =>
      new Promise((resolve) =>
        setTimeout(() => resolve({ data: { node: { name: `Page ${String(request.variables?.['alias'])}` } }, cacheTags: [`c${String(request.variables?.['alias']).length}`] }), 30),
      ),
  },
});
const signals: AbortSignal[] = [];
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch });
const recording = {
  execute: <T>(document: string, variables?: Record<string, unknown>, options?: RequestOptions) => {
    if (options?.signal) signals.push(options.signal);
    return client.execute<T>(document, variables, options);
  },
};
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

await createRoot(async (dispose) => {
  const [alias, setAlias] = createSignal<string | null>(null);
  const page = createExponentialQuery<{ node: { name: string } | null }, { alias: string }>(
    recording,
    'query Page($alias: String) { node(urlAlias: $alias) { name } }',
    () => {
      const value = alias();
      return value === null ? null : { alias: value }; // null: hold the request back
    },
  );
  await wait(10);
  assert.equal(site.requests.length, 0, 'held back while the alias is null');

  setAlias('news');
  await wait(5);
  setAlias('about'); // aborts the request for "news"
  await wait(60);
  show(page.data()?.node?.name, page.cacheTags(), signals.map((s) => s.aborted));
  assert.equal(page.data()?.node?.name, 'Page about');
  assert.deepEqual(page.cacheTags(), ['c5']);
  assert.equal(signals[0]?.aborted, true, 'the stale request was aborted');

  // back to null: the request on its way is aborted and the tags are cleared
  setAlias(null);
  await wait(5);
  assert.deepEqual(page.cacheTags(), []);

  setAlias('contact');
  await wait(5);
  dispose(); // unmount: the request on its way is aborted
  assert.equal(signals.at(-1)?.aborted, true);
});
