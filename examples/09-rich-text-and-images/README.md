# 09: Rich text and images

**Shows:** `richTextHtml()`, `imageProps()`, `ImageProps`.

```bash
npm run build && npm run examples -- 09
```

In a component:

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

The package ships functions, not JSX components, because Solid's JSX needs Solid's own compiler.
