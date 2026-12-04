/** createExponentialQuery(): a Solid resource of a query, with the cache tags of its answer as a signal. */

import { createComputed, createResource, createSignal, getOwner, onCleanup, type Accessor, type Resource, type ResourceOptions } from 'solid-js';
import type { RequestOptions, TypedDocument } from '@exponentialcms/client';
import { exponentialFetcher, type QueryClient } from './fetcher.js';

/** The source of a query without variables (Solid does not fetch for a source of undefined). */
const NO_VARIABLES = Object.freeze({ __exponentialNoVariables: true });

export interface ExponentialQueryOptions<TData> {
  /** Options of each request (headers, operationName ...); the signal is the helper's own. */
  requestOptions?: Omit<RequestOptions, 'signal'>;
  /** Options of createResource: initialValue, ssrLoadFrom, deferStream, name. */
  resource?: { initialValue?: TData; ssrLoadFrom?: 'initial' | 'server'; deferStream?: boolean; name?: string };
}

export interface ExponentialQuery<TData> {
  /** The resource: data(), data.loading, data.error, data.state. */
  data: Resource<TData | undefined>;
  /** The purge tags of the latest answer ([] after a failure or while the query is held back). */
  cacheTags: Accessor<string[]>;
  /** Sends the query again with the current variables. */
  refetch(): void;
}

/**
 * A query as a Solid resource. The variables are a value or an accessor; when the accessor changes, the request before
 * is aborted and the new one sent (Solid drops a stale answer itself). An accessor that returns false or null holds
 * the request back; undefined means a query without variables.
 *
 *   const params = useParams();
 *   const page = createExponentialQuery<{ node: { name: string } | null }>(
 *     client,
 *     'query ($alias: String) { node(urlAlias: $alias) { name } }',
 *     () => ({ alias: params.path ?? '' }),
 *   );
 *   // <h1>{page.data()?.node?.name}</h1>
 */
export function createExponentialQuery<TData = unknown, TVariables extends Record<string, unknown> = Record<string, unknown>>(
  client: QueryClient,
  document: TypedDocument<TData, TVariables> | string,
  variables?: TVariables | Accessor<TVariables | false | null | undefined>,
  options: ExponentialQueryOptions<TData> = {},
): ExponentialQuery<TData> {
  const fetcher = exponentialFetcher<TData, TVariables>(client, document, options.requestOptions ?? {});
  const [cacheTags, setCacheTags] = createSignal<string[]>([]);
  const source = (): TVariables | typeof NO_VARIABLES | false | null => {
    const value = typeof variables === 'function' ? variables() : variables;
    return value === undefined ? NO_VARIABLES : value;
  };
  // held back: the request on its way is aborted, and no tags of an earlier answer stay
  createComputed(() => {
    const value = source();
    if (value === false || value === null) {
      fetcher.abort();
      setCacheTags([]);
    }
  });
  let calls = 0;
  type Source = TVariables | typeof NO_VARIABLES;
  const [data, { refetch }] = createResource<TData, Source>(
    source,
    async (vars): Promise<TData> => {
      const id = ++calls;
      try {
        const result = await fetcher.fetch(vars === NO_VARIABLES ? undefined : (vars as TVariables));
        if (fetcher.isLatest(result)) {
          setCacheTags(result.cacheTags);
        }
        return result.data;
      } catch (error) {
        // a failed latest request leaves no tags of an answer it does not show
        if (id === calls) {
          setCacheTags([]);
        }
        throw error;
      }
    },
    (options.resource ?? {}) as ResourceOptions<TData, Source>,
  );
  if (getOwner()) {
    onCleanup(() => fetcher.abort());
  }
  return { data: data as Resource<TData | undefined>, cacheTags, refetch: () => void refetch() };
}
