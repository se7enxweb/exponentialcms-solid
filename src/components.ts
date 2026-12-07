/**
 * The components `RichText` and `ExpImage` for Solid and SolidStart. They are written without JSX (with
 * `createComponent` and `Dynamic` of `solid-js/web`), so they need no compiler of their own and run in the browser
 * and in server rendering alike. Rich text becomes Solid elements: no HTML string is ever inserted.
 */

import { createComponent, createMemo, type JSX } from 'solid-js';
import { Dynamic } from 'solid-js/web';
import { hrefFromLinks, parseRichText, safeHref, type Block, type EmbedAttributes, type Inline, type LinkAttributes, type RichTextDocument, type RichTextLink } from '@exponentialcms/richtext';
import type { ImageValueLike } from '@exponentialcms/client';
import { imageProps } from './render.js';

/**
 * How `RichText` renders what belongs to your site: link addresses, your router's link component, embedded objects,
 * custom tags, and the heading offset.
 *
 * @example
 * ```ts
 * import type { RichTextComponents } from '@exponentialcms/solid';
 *
 * export const components: RichTextComponents = {
 *   resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined),
 *   embed: (e) => `embedded object ${e.objectId ?? ''}`,
 *   headingOffset: 1,
 * };
 * ```
 */
export interface RichTextComponents {
  /** The address of a link into the site (url_id, node_id, object_id); undefined: `links`, then its href; null: no link. */
  resolveLink?: (attributes: LinkAttributes) => string | null | undefined;
  /**
   * The links of the field as the GraphQL API answers them (`body { xml links { urlId nodeId objectId href anchor } }`,
   * Exponential 6.0.15 and later): a link `resolveLink` does not resolve takes its address from here.
   */
  links?: readonly RichTextLink[] | null | undefined;
  /** A link element of yours (`A` of @solidjs/router); default: <a>. */
  link?: (props: { href: string; target?: string; title?: string; children: JSX.Element }) => JSX.Element;
  /** An embedded object (an image, a video); default: nothing. */
  embed?: (attributes: EmbedAttributes, inline: boolean) => JSX.Element;
  /** A custom tag; default: <div data-custom> or <span data-custom> with its content. */
  custom?: (name: string, attributes: Record<string, string>, children: JSX.Element, inline: boolean) => JSX.Element;
  /** Added to every heading level (the page has its own h1). */
  headingOffset?: number;
}

/**
 * The props of `RichText`: the stored XML (`xml`) or a parsed tree (`document`, which wins), and every option of
 * {@link RichTextComponents}.
 *
 * @example
 * ```ts
 * import { parseRichText } from '@exponentialcms/richtext';
 * import type { RichTextProps } from '@exponentialcms/solid';
 *
 * const props: RichTextProps = { document: parseRichText('<section><paragraph>Hi</paragraph></section>'), headingOffset: 1 };
 * ```
 */
export interface RichTextProps extends RichTextComponents {
  /** The stored XML (the field xml of RichText); `null`, `undefined` or `''` render nothing. */
  xml?: string | null | undefined;
  document?: RichTextDocument;
}

function el(tag: string, attributes: Record<string, unknown>, children?: JSX.Element[]): JSX.Element {
  const props: Record<string, unknown> = { component: tag };
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined) props[name] = value;
  }
  if (children !== undefined) props['children'] = children;
  return createComponent(Dynamic as (p: Record<string, unknown>) => JSX.Element, props);
}

function inline(nodes: Inline[], c: RichTextComponents): JSX.Element[] {
  return nodes.map((node): JSX.Element => {
    switch (node.type) {
      case 'text':
        return node.value;
      case 'strong':
        return el('strong', {}, inline(node.children, c));
      case 'emphasis':
        return el('em', {}, inline(node.children, c));
      case 'break':
        return el('br', {});
      case 'anchor':
        return node.name ? el('a', { id: node.name }) : null;
      case 'link': {
        const children = inline(node.children, c);
        let resolved = c.resolveLink ? c.resolveLink(node.attributes) : undefined;
        if (resolved === undefined) {
          resolved = hrefFromLinks(node.attributes, c.links);
        }
        const raw = resolved === undefined ? (node.attributes.href ?? null) : resolved;
        const href = safeHref(raw && node.attributes.anchor && !raw.includes('#') ? `${raw}#${node.attributes.anchor}` : raw);
        if (href === null) {
          return children;
        }
        const target = node.attributes.target === '_blank' ? '_blank' : undefined;
        const title = node.attributes.title || undefined;
        if (c.link) {
          const props: { href: string; target?: string; title?: string; children: JSX.Element } = { href, children };
          if (target) props.target = target;
          if (title) props.title = title;
          return c.link(props);
        }
        return el('a', { href, target, rel: target ? 'noopener noreferrer' : undefined, title }, children);
      }
      case 'embed':
        return c.embed?.(node.attributes, true) ?? null;
      case 'custom': {
        const children = inline(node.children, c);
        return c.custom ? c.custom(node.name, node.attributes, children, true) : el('span', { 'data-custom': node.name }, children);
      }
    }
  });
}

function blocks(nodes: Block[], c: RichTextComponents): JSX.Element[] {
  return nodes.map((node): JSX.Element => {
    switch (node.type) {
      case 'paragraph':
        return el('p', { class: node.align && /^(left|right|center|justify)$/.test(node.align) ? `text-${node.align}` : undefined }, inline(node.children, c));
      case 'heading': {
        const level = Math.min(6, Math.max(1, node.level + (c.headingOffset ?? 0)));
        return el(`h${level}`, { id: node.anchor }, inline(node.children, c));
      }
      case 'list':
        return el(node.ordered ? 'ol' : 'ul', {}, node.items.map((item) => el('li', {}, blocks(item, c))));
      case 'table':
        return el('table', {}, [
          node.caption ? el('caption', {}, [node.caption]) : null,
          el(
            'tbody',
            {},
            node.rows.map((row) => el('tr', {}, row.map((cell) => el(cell.header ? 'th' : 'td', { colSpan: cell.colspan, rowSpan: cell.rowspan }, blocks(cell.children, c))))),
          ),
        ]);
      case 'literal':
        return el('pre', {}, [node.value]);
      case 'embed':
        return c.embed?.(node.attributes, false) ?? null;
      case 'custom': {
        const children = blocks(node.children, c);
        return c.custom ? c.custom(node.name, node.attributes, children, false) : el('div', { 'data-custom': node.name }, children);
      }
    }
  });
}

/**
 * Renders a rich text (`ezxmltext`) as Solid elements: no HTML string is ever inserted, so editors' markup cannot
 * inject script. Link addresses pass `safeHref` (`javascript:` and the like become plain text), `target="_blank"`
 * links get `rel="noopener noreferrer"`, embeds and custom tags render through your functions. It follows `xml` and
 * `document`: a new value renders again. Malformed XML throws `XmlParseError` (use an `ErrorBoundary`).
 *
 * Without JSX: `createComponent(RichText, { xml })`. Prefer it to `richTextHtml()` with `innerHTML` wherever your
 * embeds are components.
 *
 * @param props - See {@link RichTextProps}.
 *
 * @example
 * ```tsx
 * import { RichText } from '@exponentialcms/solid';
 *
 * export function Body(props: { xml: string | null }) {
 *   return <RichText xml={props.xml} headingOffset={1} resolveLink={(l) => (l.nodeId ? `/node/${l.nodeId}` : undefined)} />;
 * }
 * ```
 */
export function RichText(props: RichTextProps): JSX.Element {
  return createMemo(() => {
    const document = props.document ?? parseRichText(props.xml);
    return blocks(document.children, {
      resolveLink: props.resolveLink,
      links: props.links,
      link: props.link,
      embed: props.embed,
      custom: props.custom,
      headingOffset: props.headingOffset,
    } as RichTextComponents);
  }) as unknown as JSX.Element;
}

/**
 * The props of `ExpImage`.
 *
 * @example
 * ```ts
 * import type { ExpImageProps } from '@exponentialcms/solid';
 *
 * const props: ExpImageProps = { image: null, alias: 'medium', srcSetAliases: ['small', 'medium', 'large'], sizes: '50vw', loading: 'eager', class: 'hero', alt: 'Photo' };
 * ```
 */
export interface ExpImageProps {
  /** The `Image` value of the query (`alt`, `variations { alias url width height }`), or nothing. */
  image: ImageValueLike | null | undefined;
  /** The alias to show (one of the variations asked for). */
  alias: string;
  /** Aliases for srcset, by width (the variations asked for). */
  srcSetAliases?: string[];
  sizes?: string;
  class?: string;
  loading?: 'lazy' | 'eager';
  /** Alternative text when the image has none (default ''). */
  alt?: string;
}

/**
 * An `<img>` of one image alias, with its width and height, a `srcset` of other aliases by width, `loading="lazy"`
 * (unless you say `eager`) and `decoding="async"`. Renders nothing when the alias was not asked for or its address is
 * not safe (`javascript:`, `data:`, `//other-host`). It follows its props. The attributes are those of
 * {@link imageProps}.
 *
 * @param props - See {@link ExpImageProps}.
 *
 * @example
 * ```tsx
 * import type { ImageValueLike } from '@exponentialcms/client';
 * import { ExpImage } from '@exponentialcms/solid';
 *
 * export function Teaser(props: { image: ImageValueLike | null }) {
 *   return <ExpImage image={props.image} alias="medium" srcSetAliases={['small', 'medium', 'large']} sizes="(min-width: 800px) 50vw, 100vw" />;
 * }
 * ```
 */
export function ExpImage(props: ExpImageProps): JSX.Element {
  return createMemo(() => {
    const options: { srcSetAliases?: string[]; sizes?: string; alt?: string; loading?: 'lazy' | 'eager' } = {};
    if (props.srcSetAliases !== undefined) options.srcSetAliases = props.srcSetAliases;
    if (props.sizes !== undefined) options.sizes = props.sizes;
    if (props.alt !== undefined) options.alt = props.alt;
    if (props.loading !== undefined) options.loading = props.loading;
    const attributes = imageProps(props.image, props.alias, options);
    return attributes ? el('img', { ...attributes, class: props.class }) : null;
  }) as unknown as JSX.Element;
}
