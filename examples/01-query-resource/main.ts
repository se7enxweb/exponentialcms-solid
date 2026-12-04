// A query as a Solid resource: data, loading, cache tags, refetch.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { createRoot } from 'solid-js';
import { createExponentialQuery } from '@exponentialcms/solid';
import { mockSite, show } from '../_mock/site.js';

let version = 1;
const site = mockSite({
  operations: {
    Home: () => ({ data: { siteaccess: { name: 'site' }, node: { name: `Home v${version}` } }, cacheTags: ['ez-all', 'c58', 'l60'] }),
  },
});
const client = createClient({ url: 'https://cms.example.com', siteaccess: 'site', fetch: site.fetch });

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

await createRoot(async (dispose) => {
  // no variables: the query runs at once
  const home = createExponentialQuery<{ node: { name: string } | null }>(client, 'query Home { node(urlAlias: "/") { name } }');
  // read through functions, so TypeScript does not narrow the resource for the rest of the block
  const loading = (): boolean => home.data.loading;
  assert.equal(loading(), true);
  assert.equal(home.data(), undefined);
  await tick();
  show(home.data()?.node?.name, home.cacheTags());
  assert.equal(loading(), false);
  assert.equal(home.data.state, 'ready');
  assert.equal(home.data()?.node?.name, 'Home v1');
  assert.deepEqual(home.cacheTags(), ['ez-all', 'c58', 'l60']);

  // refetch() sends it again with the same variables
  version = 2;
  home.refetch();
  await tick();
  assert.equal(home.data()?.node?.name, 'Home v2');
  assert.equal(site.requests.length, 2);
  dispose();
});
