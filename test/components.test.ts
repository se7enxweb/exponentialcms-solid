import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { createComponent, createSignal, type JSX } from 'solid-js';
import type { ImageValueLike } from '@exponentialcms/client';
import { ExpImage, RichText } from '../src/index.js';

// a DOM for Solid's browser build (the tests run with --conditions=browser)
const { document } = parseHTML('<!doctype html><html><body></body></html>');
Object.assign(globalThis, { document });
const { render } = await import('solid-js/web');

function mount(view: () => JSX.Element): { html: () => string; dispose: () => void } {
  const container = document.createElement('div');
  const dispose = render(view, container as unknown as HTMLElement);
  return { html: () => container.innerHTML, dispose };
}

const xml =
  '<?xml version="1.0"?><section><paragraph>A &lt;script&gt; <strong>b</strong> <link node_id="60">node</link> <link href="javascript:x()">bad</link> <link href="https://e.example/" target="_blank">ext</link></paragraph>' +
  '<section><header>T</header><paragraph><embed object_id="5" /></paragraph><paragraph><custom name="factbox">f</custom></paragraph></section></section>';

test('RichText renders Solid elements: text escaped, unsafe links as text, rel on _blank, embeds and headings', () => {
  const view = mount(() =>
    createComponent(RichText, {
      xml,
      headingOffset: 1,
      resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined),
      embed: (e) => {
        const figure = document.createElement('figure');
        figure.setAttribute('data-id', String(e.objectId));
        return figure as unknown as JSX.Element;
      },
    }),
  );
  assert.equal(
    view.html(),
    '<p>A &lt;script&gt; <strong>b</strong> <a href="/node/60">node</a> bad <a rel="noopener noreferrer" target="_blank" href="https://e.example/">ext</a></p>' +
      '<h2>T</h2><figure data-id="5"></figure><p><span data-custom="factbox">f</span></p>',
  );
  view.dispose();
});

test('RichText follows its xml, renders nothing for null, takes link addresses from links, and a link component', () => {
  const [value, setValue] = createSignal<string | null>(null);
  const view = mount(() =>
    createComponent(RichText, {
      get xml() {
        return value();
      },
      links: [{ urlId: null, nodeId: 7, objectId: null, href: '/about', anchor: null }],
      link: (p) => {
        const a = document.createElement('a');
        a.setAttribute('href', p.href);
        a.setAttribute('data-router', '');
        a.append(...(p.children as unknown as string[]));
        return a as unknown as JSX.Element;
      },
    }),
  );
  assert.equal(view.html(), '');
  setValue('<section><paragraph><link node_id="7">us</link></paragraph></section>');
  assert.equal(view.html(), '<p><a data-router="" href="/about">us</a></p>');
  view.dispose();
});

const image: ImageValueLike = {
  alt: 'Harbour',
  variations: [
    { alias: 'small', url: '/s.jpg', width: 300, height: 200 },
    { alias: 'large', url: '/l.jpg', width: 1200, height: 800 },
    { alias: 'evil', url: 'javascript:alert(1)', width: 900, height: 600 },
  ],
};

test('ExpImage renders an <img> with width, height, srcset, sizes, lazy loading; nothing for an unsafe alias', () => {
  const [alias, setAlias] = createSignal('large');
  const view = mount(() =>
    createComponent(ExpImage, {
      image,
      get alias() {
        return alias();
      },
      srcSetAliases: ['small', 'large', 'evil'],
      sizes: '100vw',
      class: 'hero',
    }),
  );
  const img = view.html();
  assert.match(img, /^<img [^>]*>$/);
  for (const attribute of ['src="/l.jpg"', 'alt="Harbour"', 'width="1200"', 'height="800"', 'srcset="/s.jpg 300w, /l.jpg 1200w"', 'sizes="100vw"', 'loading="lazy"', 'decoding="async"', 'class="hero"']) {
    assert.ok(img.includes(attribute), `${attribute} in ${img}`);
  }
  assert.doesNotMatch(img, /javascript/);
  setAlias('evil');
  assert.equal(view.html(), '');
  view.dispose();
});

test('the components render on the server too (renderToString of the server build)', () => {
  const entry = new URL('../src/index.js', import.meta.url).href;
  const script = `
    import { renderToString } from 'solid-js/web';
    import { createComponent } from 'solid-js';
    import { RichText, ExpImage } from ${JSON.stringify(entry)};
    const html = renderToString(() => [
      createComponent(RichText, { xml: '<section><paragraph>A &lt;b&gt; <link href="javascript:x()">bad</link> <link href="/a">ok</link></paragraph></section>' }),
      createComponent(ExpImage, { image: { alt: 'H', variations: [{ alias: 's', url: '/s.jpg', width: 3, height: 2 }] }, alias: 's' }),
    ]);
    process.stdout.write(html);
  `;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const html = run.stdout.replace(/ data-hk="[^"]*"/g, '').replace(/ +>/g, '>');
  // the server build escapes < and & in text (enough for text content), and drops the unsafe link
  assert.match(html, /^<p>A &lt;b> bad <a href="\/a">ok<\/a><\/p><img /);
  assert.doesNotMatch(html, /javascript/);
  for (const attribute of ['src="/s.jpg"', 'alt="H"', 'width="3"', 'height="2"', 'loading="lazy"', 'decoding="async"']) {
    assert.ok(html.includes(attribute), `${attribute} in ${html}`);
  }
});
