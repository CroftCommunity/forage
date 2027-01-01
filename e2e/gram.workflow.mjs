// Gram, one post per screen (plan 2026-12-23-plan-formats-and-types, phase 2): the picture,
// the video or the words are the whole screen, and the post's row lies over the foot of it.
//   1. a device that had chosen Clip opens in Gram
//   2. every control on a frame can be pressed: nothing lies over it, at 320 and at 390
//   3. a frame says everything once: words, a link's name, what is quoted, reachable at 320×568
//   4. a video has no browser controls; a tap or its buttons pause it and turn its sound on
//   5. YouTube's player goes away with its frame
//   6. another type starts at its first frame, and the toolbar agrees
//   7. white words over a white picture can be read, in every skin that restyles a row
//   8. the dots of a carousel are small to look at and a thumb's width to press
//   9. Save is on the rail (plan 2027-01-01, phase 2): one request a press, the menu agrees, a guest is asked to sign in
//  10. full screen (phase 8): the page where the browser allows, Forage's bar gone everywhere, Exit on the reel's bar
//  11. comments open in a sheet over the frame (phase 9); Back closes it where the reader was
import assert from 'node:assert/strict';
import { scenario } from './harness/scenario.mjs';
import { FAKE_SIGNED_IN } from './harness/mock-mix.mjs';
import { RESPONSES, BOARD_PATH, WIDE, YT, PLAIN, PICTURE } from './harness/mock-topics.mjs';
import { inMode, defaultMode, HLS_DOUBLE, CLIP_URIS, autoplay } from './harness/mock-reel.mjs';

const frame = (uri) => `.reel-item[data-post="${uri}"]`;
const quote = RESPONSES.getFeed.feed[0].post;
const at = async (p, uri) => {
  await p.evaluate((s) => { const i = document.querySelector(s); i.parentNode.scrollTop = i.offsetTop; }, frame(uri));
  await p.waitForFunction((s) => document.querySelector(s).dataset.active === '1', frame(uri));
};
async function open(size, scripts, fn, { responses = RESPONSES, signedIn = true } = {}) {
  const s = await scenario('first-visit', { mode: 'bluesky', initScripts: [...(signedIn ? [FAKE_SIGNED_IN] : []), HLS_DOUBLE, ...scripts], responses });
  try {
    await s.page.setViewportSize(size);
    await s.page.goto(s.origin + BOARD_PATH);
    await s.page.waitForSelector('.reel-item', { timeout: 15000 });
    await s.page.waitForTimeout(400); // the sign-in repaints have landed
    await fn(s.page, s);
  } finally { await s.close(); }
}

async function clipIsGram() {
  await open({ width: 390, height: 844 }, [defaultMode('clip')], async (p) => {
    assert.equal(await p.locator('.masthead [data-view-select]').inputValue(), 'gram');
  });
}

async function pressable() {
  for (const size of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
    await open(size, [inMode('gram')], async (p) => {
      for (const uri of [PICTURE, WIDE, PLAIN, quote.uri, YT]) {
        await at(p, uri);
        const covered = await p.evaluate((s) => [...document.querySelectorAll(`${s} .reel-row :is(a.replies, button), ${s} .gram-note, ${s} .gram-btn, .reel-bar select`)]
          .filter((b) => { const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !(r.height >= 44 && r.width >= 44 && r.right <= innerWidth && (hit === b || b.contains(hit))); }).map((b) => `${b.className} ${b.getAttribute('aria-label')}`), frame(uri));
        assert.deepEqual(covered, [], `${size.width}px, ${uri}`);
      }
      await at(p, PICTURE);
      await p.locator(`${frame(PICTURE)} a.replies`).click();
      await p.locator('dialog[data-thread-sheet][open]').waitFor(); // comments open over the frame (phase 9)
    });
  }
}

async function saidOnce() {
  await open({ width: 320, height: 568 }, [inMode('gram')], async (p) => {
    const text = (uri) => p.locator(frame(uri)).innerText();
    const times = (all, part) => all.split(part).length - 1;
    assert.equal(times(await text(PLAIN), 'Pneumatic Pie Tube'), 1, 'the words are the screen and not in the row as well');
    assert.equal(times(await text(YT), 'Principal Skeleton'), 1, 'the link says its name');
    assert.equal(times(await text(quote.uri), quote.embed.record.value.text.slice(0, 20)), 1, 'what is quoted is there');
    for (const uri of [PLAIN, quote.uri]) {
      await at(p, uri);
      const words = await p.evaluate((s) => { const w = document.querySelector(`${s} .gram-words`); w.scrollTop = 0;
        const top = w.querySelector('.gram-page > *').getBoundingClientRect().top; w.scrollTop = w.scrollHeight;
        return { top, first: document.querySelector('.reel-bar select').getBoundingClientRect().bottom,
          last: w.querySelector('.gram-page').lastElementChild.getBoundingClientRect().bottom,
          row: document.querySelector(`${s} .reel-row .byline`).getBoundingClientRect().top, wide: w.scrollWidth - w.clientWidth }; }, frame(uri));
      assert.ok(words.top >= words.first && words.last <= words.row && words.wide <= 0, `all of it can be read: ${JSON.stringify(words)}`);
    }
    await p.locator(`${frame(quote.uri)} .gram-page > .posttext`).click({ position: { x: 4, y: 4 } });
    await p.locator(`dialog[data-thread-sheet="${quote.uri}"][open]`).waitFor(); // the words open the same sheet
  });
}

async function videoHolds() {
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p) => {
    await at(p, WIDE);
    const video = p.locator(`${frame(WIDE)} video`);
    await video.waitFor();
    const reads = () => video.evaluate((v) => [v.controls, v.paused, v.muted]);
    const names = () => p.locator(`${frame(WIDE)} .gram-btn`).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')));
    // the fixture has no bytes to play, so it stands paused until something asks
    assert.deepEqual([await reads(), await names()], [[false, true, true], ['Play', 'Turn sound on']]);
    await p.locator(`${frame(WIDE)} [data-video-pause]`).click();
    await p.locator(`${frame(WIDE)} [data-video-sound]`).click();
    await p.waitForTimeout(50);
    assert.deepEqual([await reads(), await names()], [[false, false, false], ['Pause', 'Turn sound off']]);
    await video.click({ position: { x: 100, y: 300 } });
    await p.waitForTimeout(50);
    assert.deepEqual([(await reads())[1], (await names())[0]], [true, 'Play'], 'a tap on the picture pauses');
  });
}

async function youtubeGoes() {
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p, s) => {
    await at(p, YT);
    await p.locator(`${frame(YT)} [data-play]`).click();
    await p.locator(`${frame(YT)} iframe`).waitFor({ state: 'attached' });
    await at(p, PLAIN);
    await p.waitForFunction(() => !document.querySelector('.reel iframe'));
    assert.equal(await p.locator(`${frame(YT)} [data-play]`).count(), 1, 'and can be started again');
    s.consoleErrors(); // the fence refuses YouTube
  });
}

async function typeTurns() {
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p) => {
    await at(p, WIDE);
    await p.locator('.reel [data-type-select]').selectOption('video');
    await p.waitForFunction(() => document.querySelector('.reel').dataset.type === 'video');
    assert.equal(await p.locator('.reel').evaluate((r) => r.scrollTop), 0);
    assert.equal(await p.locator('.reel-item').first().getAttribute('data-post'), RESPONSES.getFeed.feed.find((it) => CLIP_URIS.includes(it.post.uri)).post.uri);
    assert.equal(await p.locator('.sortbar [data-type-select]').inputValue(), 'video');
  });
}

async function readable() {
  for (const skin of ['default', 'phpbb', 'bluesky', 'nebula-dark']) {
    await open({ width: 390, height: 844 }, [inMode('gram'), `localStorage.setItem('forage.skin', '${skin}')`], async (p) => {
      await at(p, YT);
      const words = await p.evaluate((s) => {
        const item = document.querySelector(s);
        item.querySelector('.reel-stage').innerHTML = '<div style="height:100%;background:#fff"></div>';
        return [...item.querySelectorAll('.reel-row :is(.who, .posttitle, .gram-note, .actions .n)')].map((n) => {
          const r = n.getBoundingClientRect(); const color = getComputedStyle(n).color; n.style.visibility = 'hidden';
          return { what: n.className, color, x: Math.floor(r.x), y: Math.floor(r.y), w: Math.ceil(r.width), h: Math.ceil(r.height) };
        });
      }, frame(YT));
      assert.ok(words.length >= 6, `${skin}: ${words.length} pieces of text to look at`);
      const png = (await p.screenshot()).toString('base64');
      const worst = await p.evaluate(async ({ png: b, words: ws }) => {
        const img = new Image(); img.src = `data:image/png;base64,${b}`; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const lum = (r, gr, bl) => { const f = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(gr) + 0.0722 * f(bl); };
        return ws.map((w) => { const d = g.getImageData(w.x, w.y, w.w, w.h).data; const ink = lum(...w.color.match(/\d+/g).slice(0, 3).map(Number));
          let least = 99; for (let i = 0; i < d.length; i += 4) { const l = lum(d[i], d[i + 1], d[i + 2]); least = Math.min(least, (Math.max(l, ink) + 0.05) / (Math.min(l, ink) + 0.05)); }
          return { what: w.what, least: Math.round(least * 100) / 100 }; });
      }, { png, words });
      assert.deepEqual(worst.filter((w) => w.least < 4.5), [], `${skin}: white on white`);
    });
  }
}

async function dots() {
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p) => {
    const dot = await p.locator('.dots button').first().evaluate((b) => { const c = getComputedStyle(b); return { press: b.offsetWidth, look: b.offsetWidth - parseFloat(c.paddingLeft) * 2, clip: c.backgroundClip }; });
    assert.deepEqual(dot, { press: 44, look: 10, clip: 'content-box' });
  });
}


const bookmarks = (p) => p.evaluate(() => window.__shimHits.filter((h) => /\/xrpc\/app\.bsky\.bookmark\./.test(h.url)).map((h) => ({ verb: h.url.match(/bookmark\.(\w+)/)[1], body: JSON.parse(h.body || '{}') })));
async function saves() {
  const save = (p) => p.locator(`${frame(PICTURE)} .reel-row [data-save]`);
  const picture = RESPONSES.getFeed.feed.find((it) => it.post.uri === PICTURE).post;
  const wrote = { createBookmark: {}, deleteBookmark: {} };
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p) => {
    await at(p, PICTURE);
    assert.equal(await save(p).getAttribute('aria-pressed'), 'false');
    assert.equal(await save(p).getAttribute('aria-label'), 'Save');
    // two presses in one breath are one save: the second arrives while the first is on its way
    await save(p).evaluate((b) => { b.click(); b.click(); });
    await p.waitForFunction((s) => document.querySelector(s).getAttribute('aria-pressed') === 'true', `${frame(PICTURE)} .reel-row [data-save]`);
    assert.deepEqual(await bookmarks(p), [{ verb: 'createBookmark', body: { uri: PICTURE, cid: picture.cid } }]);
    assert.equal(await save(p).getAttribute('aria-label'), 'Unsave');
    // the menu says the same thing the rail does
    await p.locator(`${frame(PICTURE)} .reel-row button.kebab`).click();
    assert.equal(await p.getByRole('menuitem', { name: 'Unsave', exact: true }).count(), 1);
    await p.keyboard.press('Escape');
    await save(p).click();
    await p.waitForFunction((s) => document.querySelector(s).getAttribute('aria-pressed') === 'false', `${frame(PICTURE)} .reel-row [data-save]`);
    assert.deepEqual((await bookmarks(p)).map((b) => b.verb), ['createBookmark', 'deleteBookmark']);
    assert.equal(await p.locator('.reel-item .reel-row [data-save]').count(), await p.locator('.reel-item').count(), 'every frame has one');
  }, { responses: { ...wrote, ...RESPONSES } });
  // a refusal leaves it as it was, and says why
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p, s) => {
    await at(p, PICTURE);
    await save(p).click();
    await p.locator('#toasts').getByText(/./).first().waitFor();
    assert.equal(await save(p).getAttribute('aria-pressed'), 'false');
    assert.equal(await save(p).getAttribute('aria-busy'), null);
    s.consoleErrors();
  }, { responses: { createBookmark: { __status: 502 }, ...RESPONSES } });
  // a guest is shown the door and nothing is sent
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p) => {
    await at(p, PICTURE);
    await save(p).click();
    await p.locator('dialog[open]').waitFor();
    assert.deepEqual(await bookmarks(p), []);
  }, { signedIn: false, responses: { ...wrote, ...RESPONSES } });
}

// plan 2027-01-01 phase 8: Gram full screen. The owner, 2026-12-30, after a game site went full screen:
// "I'd like a way for it to be full screen… This is what I'd like it to look like." Where the browser
// can (Chrome on Android), the page goes full screen; everywhere, Forage's own bar leaves and the
// frames fill the screen; an Exit stays on the reel's bar, because the View dropdown left with the bar.
const NO_FULLSCREEN = 'delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen;';
async function fullScreen() {
  const full = (p) => p.locator('.reel-bar [data-full-screen]');
  const state = (p) => p.evaluate(() => ({ immersive: document.documentElement.hasAttribute('data-immersive'),
    fs: document.fullscreenElement === document.documentElement, bar: getComputedStyle(document.querySelector('.masthead')).display !== 'none',
    // the reel IS the screen: its top at the top and its foot at the foot (the owner's Pixel, 2027-01-01: in full
    // screen the reel sat 143px down and its foot, the name and Save, ran off the bottom)
    fills: (() => { const r = document.querySelector('.reel').getBoundingClientRect(); return Math.abs(r.top) <= 1 && Math.abs(r.bottom - innerHeight) <= 1; })() }));
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p) => {
    assert.equal(await full(p).getAttribute('aria-label'), 'Full screen');
    await full(p).click();
    await p.waitForFunction(() => document.documentElement.hasAttribute('data-immersive'));
    await p.waitForFunction(() => document.fullscreenElement === document.documentElement);
    assert.deepEqual(await state(p), { immersive: true, fs: true, bar: false, fills: true }, 'full screen, the bar gone, the frames fill it');
    // going full screen resizes the page after the tap, which moves whatever was scrolled into place: the reel
    // must fill the screen wherever the page is
    for (const y of [0, 140, 100000]) {
      await p.evaluate((top) => window.scrollTo(0, top), y);
      assert.equal((await state(p)).fills, true, `the reel fills the screen with the page scrolled to ${y}`);
    }
    assert.equal(await full(p).getAttribute('aria-label'), 'Exit full screen');
    // another type is a new reel: full screen survives it (the element is the page, not the reel)
    await p.locator('.reel [data-type-select]').selectOption('photo');
    await p.waitForFunction(() => document.querySelector('.reel').dataset.type === 'photo');
    assert.deepEqual(await state(p), { immersive: true, fs: true, bar: false, fills: true }, 'a new reel keeps it');
    await full(p).click();
    await p.waitForFunction(() => !document.documentElement.hasAttribute('data-immersive') && !document.fullscreenElement);
    assert.deepEqual(await state(p), { immersive: false, fs: false, bar: true, fills: false }, 'Exit gives the bar back');
    // the browser's own way out (Back, a swipe) ends Forage's too
    await full(p).click();
    await p.waitForFunction(() => document.fullscreenElement);
    await p.evaluate(() => document.exitFullscreen());
    await p.waitForFunction(() => !document.documentElement.hasAttribute('data-immersive'));
  });
  // the iPhone: no Fullscreen API; Forage's bar still leaves, and Exit still works
  await open({ width: 390, height: 844 }, [inMode('gram'), NO_FULLSCREEN], async (p) => {
    await full(p).click();
    await p.waitForFunction(() => document.documentElement.hasAttribute('data-immersive'));
    assert.deepEqual(await state(p), { immersive: true, fs: false, bar: false, fills: true });
    // leaving the board leaves full screen: a thread is not a reel
    await p.evaluate(() => { const a = Object.assign(document.createElement('a'), { href: '/me' }); document.body.append(a); a.click(); });
    await p.waitForFunction(() => location.pathname === '/me' && !document.querySelector('.reel'));
    assert.equal(await p.evaluate(() => document.documentElement.hasAttribute('data-immersive')), false);
  });
}

// plan 2027-01-01 phase 9: comments in a sheet over the frame. The owner, 2026-12-30, on a picture app:
// "if I open up the comments it opens a scroll box that I can close… the better". The address stays, Back
// closes the sheet on the same frame, and a second Back leaves the board.
async function commentSheet() {
  const sheet = (p) => p.locator('dialog[data-thread-sheet][open]');
  const active = (p) => p.evaluate(() => document.querySelector('.reel-item[data-active="1"]')?.dataset.post);
  const RESP = { ...RESPONSES, getQuotes: { posts: [] } };
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p, s) => {
    await p.goto(s.origin + '/me'); await p.goto(s.origin + BOARD_PATH); // somewhere to go Back to
    await p.waitForSelector('.reel-item');
    await at(p, PICTURE);
    const url = p.url();
    await p.locator(`${frame(PICTURE)} a.replies`).click();
    await sheet(p).waitFor();
    assert.equal(p.url(), url, 'the address stays');
    await sheet(p).locator('.comment', { hasText: 'They always know the second you reach for the camera' }).waitFor();
    await p.goBack();
    await p.waitForFunction(() => !document.querySelector('dialog[data-thread-sheet]'));
    assert.equal(await active(p), PICTURE, 'Back closes it on the same frame');
    assert.equal(p.url(), url);
    // the close button is Back too
    await p.locator(`${frame(PICTURE)} a.replies`).click();
    await sheet(p).locator('[data-sheet-close]').click();
    await p.waitForFunction(() => !document.querySelector('dialog[data-thread-sheet]'));
    assert.equal(await active(p), PICTURE);
    await p.goBack();
    await p.waitForURL((u) => u.pathname === '/me', { timeout: 5000 });
  }, { responses: RESP });
}

// plan 2027-01-01 phase 10 (O2, the owner's recording S2 0:23-0:36): Back from a thread opened from a frame
// (a quote's line, which is a page of its own) lands on that frame, not on the reel's first.
async function backToTheFrame() {
  await open({ width: 390, height: 844 }, [inMode('gram')], async (p) => {
    await at(p, PICTURE);
    await p.evaluate(() => { const a = Object.assign(document.createElement('a'), { href: '/me' }); document.body.append(a); a.click(); });
    await p.waitForURL((u) => u.pathname === '/me');
    await p.goBack();
    await p.waitForSelector('.reel-item');
    await p.waitForFunction((s) => document.querySelector(s)?.dataset.active === '1', frame(PICTURE), { timeout: 5000 })
      .catch(async () => assert.fail(`Back lands on ${await p.evaluate(() => document.querySelector('.reel-item[data-active="1"]')?.dataset.post)}`));
  });
}

// plan 2027-01-01 phase 10 (O3, the owner's recording S2 0:15-0:21): a words frame's text scrolls under its row;
// the row stands on the frame's own dark, so the words that pass under it are not drawn behind the byline.
async function wordsUnderTheRow() {
  // the owner's case: words and the quote card under them, more than a small screen holds (a frame shows 300 characters)
  const long = { ...quote, uri: 'at://did:plc:long/app.bsky.feed.post/long', cid: 'cid-long' };
  long.record = { ...quote.record, text: 'Words enough to scroll under the row, with what they quote below them. '.repeat(4).slice(0, 290), facets: [] };
  const feed = { feed: [{ post: long }] };
  await open({ width: 320, height: 568 }, [inMode('gram')], async (p) => {
    await p.waitForSelector(frame(long.uri));
    // some words under the row, then the row's own contents out of the way: what is left where the byline stands
    const box = await p.evaluate((s) => {
      const item = document.querySelector(s); const row = item.querySelector('.reel-row'); const w = item.querySelector('.gram-words');
      if (w.scrollHeight - w.clientHeight < 200) return { short: w.scrollHeight - w.clientHeight };
      w.scrollTop = (w.scrollHeight - w.clientHeight) / 2;
      const r = row.querySelector('.byline').getBoundingClientRect();
      for (const c of row.children) c.style.visibility = 'hidden';
      return { x: Math.floor(r.x), y: Math.floor(r.y), w: Math.ceil(r.width), h: Math.ceil(r.height), bg: getComputedStyle(row).backgroundImage };
    }, frame(long.uri));
    assert.equal(box.short, undefined, `the words must be long enough to pass under the row (${box.short}px to scroll)`);
    assert.match(box.bg, /gradient/, 'the row stands on a fade');
    const png = (await p.screenshot()).toString('base64');
    const brightest = await p.evaluate(async ({ png: b, box: r }) => {
      const img = new Image(); img.src = `data:image/png;base64,${b}`; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(r.x, r.y, r.w, r.h).data; let most = 0;
      for (let i = 0; i < d.length; i += 4) most = Math.max(most, (d[i] + d[i + 1] + d[i + 2]) / 3);
      return Math.round(most);
    }, { png, box });
    // rows stood on a translucent black (0.58 to 0.85), through which white words still read at about 106 of 255;
    // on the frame's own opaque dark they do not show at all (about 24)
    assert.ok(brightest < 60, `no words show where the byline stands (brightest ${brightest} of 255)`);
  }, { responses: { ...RESPONSES, 'getFeed?': feed, getFeed: feed } });
}

// After the owner's Pixel, 2027-01-01: "The audio in full screen gram mode for video keeps muting itself as I scroll
// and going full screen sent me back a scroll." Sound turned on stays on for the next video; entering and leaving
// full screen stay on the frame the reader is on, however far down the reel.
async function soundCarries() {
  await open({ width: 390, height: 844 }, [inMode('gram'), autoplay(true)], async (p) => {
    const [first, second] = CLIP_URIS;
    const video = (uri) => p.locator(`${frame(uri)} video`);
    await at(p, first);
    await video(first).waitFor({ state: 'attached' });
    assert.equal(await video(first).evaluate((v) => v.muted), true, 'a video starts muted until the reader asks for sound');
    await p.locator(`${frame(first)} [data-video-sound]`).click();
    assert.equal(await video(first).evaluate((v) => v.muted), false);
    await at(p, second);
    await video(second).waitFor({ state: 'attached' });
    assert.equal(await video(second).evaluate((v) => v.muted), false, 'the next video keeps the sound on');
    await at(p, first);
    assert.equal(await video(first).evaluate((v) => v.muted), false, 'and so does coming back to the first');
    await p.locator(`${frame(first)} [data-video-sound]`).click();
    await at(p, second);
    assert.equal(await video(second).evaluate((v) => v.muted), true, 'turned off, it stays off');
  });
}
async function fullScreenKeepsTheFrame() {
  // without the browser's own full screen (headless cannot resize a window in it), so the page can grow as a phone's does
  await open({ width: 390, height: 844 }, [inMode('gram'), NO_FULLSCREEN], async (p) => {
    const uris = await p.locator('.reel-item').evaluateAll((is) => is.map((i) => i.dataset.post));
    const far = uris[Math.min(uris.length - 1, 11)]; // deep enough that a taller frame moves the offset past half a frame
    await at(p, far);
    const activeNow = () => p.evaluate(() => document.querySelector('.reel-item[data-active="1"]')?.dataset.post);
    await p.locator('.reel-bar [data-full-screen]').click();
    await p.waitForFunction(() => document.documentElement.hasAttribute('data-immersive'));
    // on a phone the browser's own bars leave too, so the page grows after the tap, and Chrome on the owner's Pixel
    // re-snapped to the frame before. Headless re-snaps correctly, so the test does what the Pixel did: the page
    // grows and the reel lands one frame back. Forage must bring it back to the frame the reader was on.
    await p.setViewportSize({ width: 390, height: 915 });
    await p.evaluate((u) => { const i = document.querySelector(`.reel-item[data-post="${u}"]`); i.parentNode.scrollTop = i.previousElementSibling.offsetTop;
      window.dispatchEvent(new Event('resize')); }, far);
    await p.waitForTimeout(600);
    assert.equal(await activeNow(), far, `full screen stays on the frame (frame ${uris.indexOf(far) + 1} of ${uris.length})`);
    await p.locator('.reel-bar [data-full-screen]').click();
    await p.waitForFunction(() => !document.documentElement.hasAttribute('data-immersive'));
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(600);
    assert.equal(await activeNow(), far, 'and so does leaving it');
  });
}

const CLAIMS = { soundCarries, fullScreenKeepsTheFrame, wordsUnderTheRow, backToTheFrame, commentSheet, fullScreen, saves, clipIsGram, pressable, saidOnce, videoHolds, youtubeGoes, typeTurns, readable, dots };
export async function run() {
  const only = process.env.CLAIM ? { [process.env.CLAIM]: CLAIMS[process.env.CLAIM] } : CLAIMS;
  for (const claim of Object.values(only)) await claim();
}
