// What /about promises. It is shown in both views, so a sentence that is true only of the sandbox
// has to say so: Forage sends usage counts from the Bluesky view (js/usage/app.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aboutView } from '../js/ui/views.js';

const element = (tag) => ({
  tag, nodeType: 1, kids: [], attrs: {}, style: {}, dataset: {}, classList: { add() {} },
  setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() {}, append(...k) { this.kids.push(...k); },
});
const words = (n) => (typeof n === 'string' ? n : n.kids.map(words).join(''));
const links = (n) => (typeof n === 'string' ? [] : [n.attrs.href, ...n.kids.flatMap(links)].filter(Boolean));

const about = () => {
  globalThis.document = { createElement: element, createTextNode: (t) => String(t) };
  try { return aboutView().main; } finally { delete globalThis.document; }
};

test('it no longer says that Forage has no backend, no login, or sends nothing', () => {
  const said = words(about());
  assert.match(said, /In the Memory sandbox, .* the dashed strip across the top is the dev bar/, 'the Bluesky view has no strip');
  assert.doesNotMatch(said, /nothing is sent anywhere|no backend|There is no login|Forage has no login|runs entirely in your browser/i);
});

test('it says what is sent, by which view, and links to all of it', () => {
  const main = about();
  assert.match(words(main), /sends usage counts/);
  assert.match(words(main), /browser and part of the world/, 'the once-a-day kinds are not left out');
  assert.match(words(main), /What you do in the sandbox stays in this browser/);
  assert.ok(links(main).includes('/usage'));
});

test('it links to the source: what is served is a bundle, and Forage is AGPL-3.0', () => {
  assert.ok(links(about()).includes('https://github.com/CroftCommunity/forage'));
});
