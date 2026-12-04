# Rich text and images (deep dive)

**What this is.** `richTextHtml()` and `imageProps()`: rendering `ezxmltext` rich text and `ezimage` images in Solid
safely, and why the package ships functions instead of JSX components. **When to use it.** Article bodies, teasers,
hero images.

Quick example:

```tsx
import { Show } from 'solid-js';
import { imageProps, richTextHtml } from '@exponentialcms/solid';
import type { ImageValueLike } from '@exponentialcms/client';

export function Article(props: { body: string | null; image: ImageValueLike | null }) {
  return (
    <article>
      <Show when={imageProps(props.image, 'i1200', { srcSetAliases: ['i480', 'i1200'], sizes: '100vw' })}>{(p) => <img {...p()} />}</Show>
      <div innerHTML={richTextHtml(props.body, { headingOffset: 1 })} />
    </article>
  );
}
```

## Why functions, not components

Solid's JSX is compiled by Solid's own Babel plugin. A library that ships JSX ties its users to one build setup, and
a precompiled component pins one Solid version. Functions that return a string and a props object work in every Solid
app, on the server and in the browser.

## richTextHtml()

Ask for the stored XML: `body { xml }`. Then:

```ts
import { richTextHtml } from '@exponentialcms/solid';

const html = richTextHtml('<section><header>Breakfast</header><paragraph>Eat <emphasize>well</emphasize>.</paragraph></section>', {
  headingOffset: 1,
  resolveLink: (link) => (link.nodeId ? `/node/${link.nodeId}` : undefined),
  renderEmbed: (embed) => `<figure data-object="${embed.objectId ?? ''}"></figure>`,
});
```

| Input | Output |
|---|---|
| a string | parsed with `parseRichText()`, rendered with `toHtml()` |
| a parsed `RichTextDocument` | rendered (parse once, render many times) |
| `null` or `undefined` | `''` |
| malformed XML | throws `XmlParseError` |

Safety: every text and attribute is escaped; links keep only safe schemes (`http`, `https`, `mailto`, `tel`, paths);
`javascript:` and `data:` links lose their link. What your own `renderEmbed` and `renderCustom` return is inserted as
it is: escape everything you put in it.

Malformed XML throws while rendering, which an `<ErrorBoundary>` catches. To show the rest of the page anyway, parse
yourself:

```ts
import { parseRichText, XmlParseError, type RichTextDocument } from '@exponentialcms/richtext';
import { richTextHtml } from '@exponentialcms/solid';

function safeBody(xml: string | null): string {
  let document: RichTextDocument;
  try {
    document = parseRichText(xml);
  } catch (error) {
    if (error instanceof XmlParseError) return '';
    throw error;
  }
  return richTextHtml(document);
}
```

## imageProps()

Ask for the aliases you use: `image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } }`.

| Result field | From |
|---|---|
| `src` | the named alias, only if its URL is safe |
| `srcset` | the other `srcSetAliases` with a safe URL and a width |
| `sizes` | `options.sizes`, only with a `srcset` |
| `width`, `height` | the alias's size (a current client writes only positive integers) |
| `alt` | the image's alt, else `options.alt`, else `''` |
| `loading` | `options.loading`, default `lazy` |
| `decoding` | `async` |

`null` when the alias was not asked for or its URL is unsafe: render nothing (`<Show when={...}>`) or a placeholder.
Spread the props: `<img {...p()} />`. Solid escapes attribute values.
