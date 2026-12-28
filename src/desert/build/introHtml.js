// A build step (used by vite.config.js here and vite.config.ts in the deploy repo):
// writes the intro's words from site.json into index.html. They are then on the page from
// the first paint, before any script has run, and never change under the reader.
import fs from 'node:fs/promises';
import { introText } from '../resume/normalize.js';

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function fillIntro(html, site) {
  const profile = site.profile || {};
  const words = {
    introTitle: profile.headline || profile.title || '',
    introName: profile.name || '',
    introLede: introText(site),
  };
  for (const [id, text] of Object.entries(words)) {
    html = html.replace(new RegExp(`(<(\\w+)[^>]*\\bid="${id}"[^>]*>)[^<]*(</\\2>)`), (_, open, tag, close) => open + escape(text) + close);
  }
  return html;
}

export function introHtml(sitePath) {
  return {
    name: 'arrakis-intro-html',
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        const site = JSON.parse(await fs.readFile(sitePath, 'utf8'));
        return fillIntro(html, site);
      },
    },
  };
}
