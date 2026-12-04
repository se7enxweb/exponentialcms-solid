/**
 * The framework-free half of createExponentialQuery(): a fetcher that aborts the request before when a new one starts,
 * and tells whether an answer is still the latest.
 */

import type { ClientResult, ExponentialClient, RequestOptions, TypedDocument } from '@exponentialcms/client';

/**
 * What the query helpers use of a client: `execute()`, which returns the answer with its cache tags. Any
 * `ExponentialClient` fits, and so does a test double with an `execute` method.
 *
 * @example
 * ```ts
 * import { createClient } from '@exponentialcms/client';
 * import type { QueryClient } from '@exponentialcms/solid';
 *
 * const real: QueryClient = createClient({ url: 'https://www.example.com', siteaccess: 'site' });
 * const fake: QueryClient = {
 *   execute: async () => ({ data: null, errors: undefined, extensions: undefined, cacheTags: [], schemaHash: undefined, requestId: undefined, cacheState: undefined, rateLimit: { limit: undefined, remaining: undefined, resetSeconds: undefined }, status: 200 }) as never,
 * };
 * ```
 */
export type QueryClient = Pick<ExponentialClient, 'execute'>;

/**
 * The framework-free fetcher of {@link exponentialFetcher}: `fetch()` sends the query and aborts the request
 * before, `isLatest()` tells whether a result belongs to the latest `fetch()`, `abort()` cancels the request on its way.
 *
 * @example
 * ```ts
 * import { exponentialFetcher, type ExponentialFetcher } from '@exponentialcms/solid';
 *
 * const fetcher: ExponentialFetcher<{ node: { name: string } | null }, { id: number }> =
 *   exponentialFetcher(client, 'query ($id: Int) { node(id: $id) { name } }');
 * const result = await fetcher.fetch({ id: 2 });
 * if (fetcher.isLatest(result)) console.log(result.data.node?.name, result.cacheTags);
 * ```
 */
export interface ExponentialFetcher<TData, TVariables> {
  /** Sends the query; the request before is aborted. */
  fetch(variables: TVariables | undefined): Promise<ClientResult<TData>>;
  /** Whether the answer of this result belongs to the latest fetch(). */
  isLatest(result: ClientResult<TData>): boolean;
  /** Aborts the request on its way. */
  abort(): void;
}

/**
 * A fetcher with abort and order, without Solid: each `fetch()` aborts the one before (its promise then rejects
 * with the client's `ExponentialAbortError`), and `isLatest(result)` is true only for the answer of the latest
 * `fetch()`. `abort()` cancels the request on its way and makes any answer still arriving stale. It is the logic of
 * {@link createExponentialQuery}, for a `query()` of `@solidjs/router` or a resource of your own.
 *
 * @param client - Anything with `execute()` (an `ExponentialClient`).
 * @param document - The query text, typed or not.
 * @param requestOptions - Options of every request (headers, operationName, method ...); the signal is the fetcher's own.
 *
 * @example
 * ```ts
 * import { exponentialFetcher } from '@exponentialcms/solid';
 *
 * const search = exponentialFetcher<{ search: { totalCount: number } }, { text: string }>(
 *   client,
 *   'query ($text: String) { search(text: $text) { totalCount } }',
 *   { headers: { 'X-Front-End': 'solid' } },
 * );
 * const first = search.fetch({ text: 'yo' }).catch(() => undefined); // aborted by the next call
 * const second = await search.fetch({ text: 'yoga' });
 * await first;
 * console.log(search.isLatest(second), second.data.search.totalCount);
 * ```
 */
export function exponentialFetcher<TData = unknown, TVariables extends Record<string, unknown> = Record<string, unknown>>(
  client: QueryClient,
  document: TypedDocument<TData, TVariables> | string,
  requestOptions: Omit<RequestOptions, 'signal'> = {},
): ExponentialFetcher<TData, TVariables> {
  let controller: AbortController | null = null;
  let sequence = 0;
  const order = new WeakMap<object, number>();
  return {
    async fetch(variables) {
      controller?.abort();
      const own = new AbortController();
      controller = own;
      const id = ++sequence;
      try {
        const result = await client.execute<TData, TVariables>(document, variables, { ...requestOptions, signal: own.signal });
        order.set(result, id);
        return result;
      } finally {
        if (controller === own) {
          controller = null;
        }
      }
    },
    isLatest(result) {
      return order.get(result) === sequence;
    },
    abort() {
      sequence++;
      controller?.abort();
      controller = null;
    },
  };
}
