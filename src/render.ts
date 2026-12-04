/**
 * Rich text and images for Solid. Solid's JSX needs its own compiler, so this package ships no components: rich text
 * is safe HTML for innerHTML, an image is a props object to spread on <img>.
 */

import { imageAttributes, type ImageAttributes, type ImageValueLike } from '@exponentialcms/client';
import { parseRichText, toHtml, type RenderOptions, type RichTextDocument } from '@exponentialcms/richtext';

/**
 * The HTML of a rich text (the stored XML or a tree of parseRichText()): every text and attribute escaped, links with a
 * safe scheme only, so it is safe for innerHTML.
 *
 *   <div class="body" innerHTML={richTextHtml(node.body.xml, { resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined) })} />
 *
 * HTML returned by your own renderEmbed or renderCustom is inserted as it is: escape what you put in it.
 */
export function richTextHtml(xmlOrDocument: string | RichTextDocument | null | undefined, options: RenderOptions = {}): string {
  const document = typeof xmlOrDocument === 'object' && xmlOrDocument !== null ? xmlOrDocument : parseRichText(xmlOrDocument);
  return toHtml(document, options);
}

/** The props of an <img>: imageAttributes() plus loading and decoding. */
export type ImageProps = ImageAttributes & { loading: 'lazy' | 'eager'; decoding: 'async' };

/**
 * The props of an <img> of an image alias (width, height, a srcset of other aliases), or null when the alias was not
 * asked for or its address is not safe.
 *
 *   const props = () => imageProps(node.image, 'i1200', { srcSetAliases: ['i480', 'i1200'], sizes: '100vw' });
 *   <Show when={props()}>{(p) => <img {...p()} />}</Show>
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
