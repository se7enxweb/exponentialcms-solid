/**
 * Rich text and images for Solid as plain values: rich text as safe HTML for innerHTML, an image as a props object to
 * spread on <img>. The components `RichText` and `ExpImage` (components.ts) render the same without innerHTML.
 */

import { imageAttributes, type ImageAttributes, type ImageValueLike } from '@exponentialcms/client';
import { parseRichText, toHtml, type RenderOptions, type RichTextDocument } from '@exponentialcms/richtext';

/**
 * The HTML of a rich text (the stored XML of an `ezxmltext` field, or a tree of `parseRichText()`) for Solid's
 * `innerHTML`: `toHtml()` of `@exponentialcms/richtext`, every text and attribute escaped, links with a safe scheme
 * only. HTML returned by your own `renderEmbed` or `renderCustom` is inserted as it is. `null` or `undefined` gives
 * `''`.
 *
 * @param xmlOrDocument - The stored XML, a parsed document, or nothing.
 * @param options - The rich text `RenderOptions`: `resolveLink`, `renderEmbed`, `renderCustom`, `headingOffset`.
 * @throws XmlParseError (from `@exponentialcms/richtext`) for XML that does not parse.
 *
 * @example
 * ```ts
 * import { richTextHtml } from '@exponentialcms/solid';
 *
 * const html = richTextHtml(
 *   '<section><paragraph>Read <link node_id="60">about us</link>.</paragraph></section>',
 *   { resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined), headingOffset: 1 },
 * );
 * // '<p>Read <a href="/node/60">about us</a>.</p>'
 * ```
 */
export function richTextHtml(xmlOrDocument: string | RichTextDocument | null | undefined, options: RenderOptions = {}): string {
  const document = typeof xmlOrDocument === 'object' && xmlOrDocument !== null ? xmlOrDocument : parseRichText(xmlOrDocument);
  return toHtml(document, options);
}

/**
 * The props of an `<img>` as {@link imageProps} returns them: the client's `ImageAttributes` (`src`, `alt`, `width`,
 * `height`, `srcset`, `sizes`) plus `loading` and `decoding: 'async'`.
 *
 * @example
 * ```ts
 * import { imageProps, type ImageProps } from '@exponentialcms/solid';
 *
 * const props: ImageProps | null = imageProps({ alt: 'Harbour', variations: [{ alias: 'small', url: '/a.jpg', width: 300, height: 200 }] }, 'small');
 * // { src: '/a.jpg', alt: 'Harbour', width: 300, height: 200, loading: 'lazy', decoding: 'async' }
 * ```
 */
export type ImageProps = ImageAttributes & { loading: 'lazy' | 'eager'; decoding: 'async' };

/**
 * The props of an `<img>` of an image alias (`width`, `height`, a `srcset` of other aliases), or `null` when the alias
 * was not asked for or its address is not safe (`javascript:`, `data:`, another host by `//`). Built on the client's
 * `imageAttributes()`; adds `loading` (default `lazy`) and `decoding: 'async'`.
 *
 * @param image - The `Image` value of the query (`alt`, `variations { alias url width height }`), or nothing.
 * @param alias - The alias for `src`.
 * @param options - `srcSetAliases`, `sizes`, `alt` (fallback), `loading`.
 *
 * @example
 * ```ts
 * import { imageProps } from '@exponentialcms/solid';
 *
 * const props = imageProps(
 *   { alt: 'Harbour', variations: [{ alias: 'i480', url: '/h-480.jpg', width: 480, height: 320 }, { alias: 'i1200', url: '/h-1200.jpg', width: 1200, height: 800 }] },
 *   'i1200',
 *   { srcSetAliases: ['i480', 'i1200'], sizes: '100vw', loading: 'eager' },
 * );
 * // spread on an img in JSX: <img {...props} />
 * ```
 */
export function imageProps(
  image: ImageValueLike | null | undefined,
  alias: string,
  options: { srcSetAliases?: string[]; sizes?: string; alt?: string; loading?: 'lazy' | 'eager' } = {},
): ImageProps | null {
  const { loading, ...rest } = options;
  const attributes = imageAttributes(image, alias, rest);
  return attributes ? { ...attributes, loading: loading ?? 'lazy', decoding: 'async' } : null;
}
