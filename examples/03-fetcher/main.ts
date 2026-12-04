// The framework-free fetcher: each fetch() aborts the one before; isLatest() tells which answer counts.
import assert from 'node:assert/strict';
import { createClient, ExponentialAbortError } from '@exponentialcms/client';
import { exponentialFetcher, type ExponentialFetcher } from '@exponentialcms/solid';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    Search: (request) =>
      new Promise((resolve) => setTimeout(() => resolve({ data: { search: { totalCount: String(request.variables?.['text']).length } }, cacheTags: ['dq'] }), 20)),
  },
});
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch, retry: false });

const search: ExponentialFetcher<{ search: { totalCount: number } }, { text: string }> = exponentialFetcher(
  client,
  'query Search($text: String) { search(text: $text) { totalCount } }',
  { headers: { 'X-Front-End': 'solid-example' } },
);

const first = search.fetch({ text: 'yo' });
const second = search.fetch({ text: 'yoga' }); // aborts the first
await assert.rejects(first, (e) => e instanceof ExponentialAbortError);
const result = await second;
show(result.data.search.totalCount, search.isLatest(result));
assert.equal(search.isLatest(result), true);
assert.equal(result.data.search.totalCount, 4);
// the first request was aborted before it left, so the site saw only the second
assert.equal(site.requests.length, 1);
assert.equal(site.requests[0]?.headers.get('X-Front-End'), 'solid-example');

// abort(): the request on its way is cancelled, and nothing before it is "latest" any more
const third = search.fetch({ text: 'pilates' });
search.abort();
await assert.rejects(third, (e) => e instanceof ExponentialAbortError);
assert.equal(search.isLatest(result), false);
