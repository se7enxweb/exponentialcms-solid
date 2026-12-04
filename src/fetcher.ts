/**
 * The framework-free half of createExponentialQuery(): a fetcher that aborts the request before when a new one starts,
 * and tells whether an answer is still the latest.
 */

import type { ClientResult, ExponentialClient, RequestOptions, TypedDocument } from '@exponentialcms/client';

/** What the query helpers use of a client: execute() (the answer with its cache tags). */
export type QueryClient = Pick<ExponentialClient, 'execute'>;

export interface ExponentialFetcher<TData, TVariables> {
  /** Sends the query; the request before is aborted. */
  fetch(variables: TVariables | undefined): Promise<ClientResult<TData>>;
  /** Whether the answer of this result belongs to the latest fetch(). */
  isLatest(result: ClientResult<TData>): boolean;
  /** Aborts the request on its way. */
  abort(): void;
}

/**
 * A fetcher with abort and order: each fetch() aborts the one before.
 *
 *   const f = exponentialFetcher(client, 'query ($id: Int) { node(id: $id) { name } }');
 *   const result = await f.fetch({ id: 42 });
 *   if (f.isLatest(result)) show(result.data);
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
