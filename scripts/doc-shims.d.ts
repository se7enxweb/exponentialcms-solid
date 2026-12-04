// The parts of SolidStart, the Solid router and an app's own modules the documentation's code blocks use. Neither is a
// dependency of this package (its SolidStart types are structural), so the doc check declares what the blocks need.
declare module '@solidjs/router' {
  import type { Accessor } from 'solid-js';
  export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T;
  export function query<A extends unknown[], R>(fn: (...args: A) => Promise<R>, name: string): (...args: A) => Promise<R>;
  export function createAsync<T>(fn: () => Promise<T>, options?: { deferStream?: boolean }): Accessor<T | undefined>;
  export function redirect(url: string, init?: number | ResponseInit): Response;
}

declare module '@solidjs/start/server' {
  export interface FetchEvent {
    request: Request;
    response: { headers: Headers; status?: number };
    locals: Record<string, unknown>;
  }
  export interface APIEvent extends FetchEvent {
    params: Record<string, string>;
  }
}

declare module '~/lib/exponential' {
  import type { ExponentialClient } from '@exponentialcms/client';
  export const client: ExponentialClient;
}

// Vite's environment variables (import.meta.env), as SolidStart apps read them
interface ImportMeta {
  readonly env: Record<string, string | undefined>;
}
