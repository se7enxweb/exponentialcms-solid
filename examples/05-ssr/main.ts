// node-conditions: server
// Server-side rendering: the query runs on the server, and the rendered HTML carries the answer.
import assert from 'node:assert/strict';
import { createClient } from '@exponentialcms/client';
import { Suspense, createComponent, type JSX } from 'solid-js';
import { renderToStringAsync } from 'solid-js/web';
import { createExponentialQuery } from '@exponentialcms/solid';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    Page: (request) => ({ data: { node: { name: `Page ${String(request.variables?.['alias'])}` } }, cacheTags: ['ez-all', 'c58', 'l60'] }),
  },
});
const client = createClient({ url: 'https://cms.example.com', fetch: site.fetch });

let tagsSeen: string[] = [];
function Page(props: { alias: string }): JSX.Element {
  const page = createExponentialQuery<{ node: { name: string } | null }, { alias: string }>(
    client,
    'query Page($alias: String) { node(urlAlias: $alias) { name } }',
    () => ({ alias: props.alias }),
  );
  // a component returns what to render: here, a text accessor (with JSX it would be <h1>{page.data()?.node?.name}</h1>)
  return (() => {
    tagsSeen = page.cacheTags();
    return page.data()?.node?.name ?? '';
  }) as unknown as JSX.Element;
}

// what <Suspense><Page alias="about" /></Suspense> compiles to: Suspense waits for the resource before it renders
const html = await renderToStringAsync(() => createComponent(Suspense, { get children() { return createComponent(Page, { alias: 'about' }); } }));
show(html, tagsSeen);
assert.ok(html.startsWith('Page about'), 'the text was rendered on the server');
assert.match(html, /<script>/, 'and the answer is serialized for hydration');
assert.equal(site.requests.length, 1);
// Solid's server build does not re-run computations: cacheTags() stays [] while rendering on the server.
// Tag the response in a server function with withCacheTagHeaders() instead (example 06).
assert.deepEqual(tagsSeen, []);
