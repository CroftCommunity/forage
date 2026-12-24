import assert from 'node:assert/strict';

/** Makes `change` and waits until the app has drawn its main column again. "Nothing changed after a redraw"
 *  is only worth saying when there was one: without this, a change that does nothing passes. */
export async function redrawn(page, change, what = 'the change') {
  await page.evaluate(() => document.querySelector('#main > *').setAttribute('data-before-redraw', ''));
  await change();
  await page.waitForFunction(() => document.querySelector('#main > *') && !document.querySelector('[data-before-redraw]'), null, { timeout: 5000 })
    .catch(() => assert.fail(`premise: ${what} draws the page again`));
}
