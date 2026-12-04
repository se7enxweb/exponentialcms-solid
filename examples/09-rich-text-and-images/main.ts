// Safe HTML of a rich text for innerHTML, and the props of an <img> to spread.
import assert from 'node:assert/strict';
import { imageProps, richTextHtml, type ImageProps } from '@exponentialcms/solid';
import { parseRichText } from '@exponentialcms/richtext';
import { show } from '../_mock/site.js';

const xml = '<section><header>Breakfast</header><paragraph>Read <link node_id="60">about us</link> and <link url="javascript:alert(1)">this</link>. <strong>&lt;b&gt;</strong></paragraph></section>';
const html = richTextHtml(xml, { resolveLink: (l) => (l.nodeId ? `/node/${l.nodeId}` : undefined), headingOffset: 1 });
show(html);
assert.match(html, /<h2>Breakfast<\/h2>/);
assert.match(html, /<a href="\/node\/60">about us<\/a>/);
assert.doesNotMatch(html, /javascript:/);
assert.match(html, /&lt;b&gt;/);

// a parsed tree works too, and nothing gives ''
assert.equal(richTextHtml(parseRichText(xml)), richTextHtml(xml));
assert.equal(richTextHtml(null), '');

const image = {
  alt: 'The harbour',
  variations: [
    { alias: 'i480', url: '/h-480.jpg', width: 480, height: 320 },
    { alias: 'i1200', url: '/h-1200.jpg', width: 1200, height: 800 },
  ],
};
const props: ImageProps | null = imageProps(image, 'i1200', { srcSetAliases: ['i480', 'i1200'], sizes: '100vw' });
show(props);
assert.equal(props?.src, '/h-1200.jpg');
assert.equal(props?.srcset, '/h-480.jpg 480w, /h-1200.jpg 1200w');
assert.equal(props?.loading, 'lazy');
assert.equal(props?.decoding, 'async');
assert.equal(imageProps(image, 'i1200', { loading: 'eager' })?.loading, 'eager');
assert.equal(imageProps(image, 'missing'), null);
assert.equal(imageProps({ variations: [{ alias: 'a', url: 'javascript:alert(1)', width: 1, height: 1 }] }, 'a'), null);
