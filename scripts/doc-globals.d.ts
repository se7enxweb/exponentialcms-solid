// Ambient names the documentation's code blocks may use without setting them up first (scripts/check-doc-blocks.mjs
// type-checks every block with these files). Each stands for something your own application has.
import type { ExponentialClient } from '@exponentialcms/client';
import type { ImageValueLike } from '@exponentialcms/client';

declare global {
  /** The client of your site (src/lib/exponential.ts). */
  const client: ExponentialClient;
  /** The Web Request a route received. */
  const request: Request;
  /** Your CDN's purge API (Cloudflare, Fastly, Netlify, Akamai ...), as your application wraps it. */
  const cdn: { purgeTags(tags: string[]): Promise<void> };
  /** The page query of the examples. */
  const PAGE: string;
  /** A query document of your application. */
  const DOCUMENT: string;
  /** The shape of a page the README's quick start reads. */
  interface PageData {
    name: string;
    body: { xml: string | null };
    image: ImageValueLike | null;
  }
}

// SolidStart adds the response and locals to Solid's RequestEvent (getRequestEvent() on the server). This is a module
// augmentation, so it lives in this module file (in a script file it would replace solid-js/web).
declare module 'solid-js/web' {
  interface RequestEvent {
    response: { headers: Headers; status?: number };
    locals: Record<string, unknown>;
  }
}

export {};
