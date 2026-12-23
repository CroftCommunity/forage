// When a render is a new screen. render() in js/main.js runs on every store change, so most
// renders are not (plans/2026-12-22-plan-usage-counts.md, "One hook counts screens").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createArrivals } from '../js/usage/arrivals.js';

const FIRST = { type: 'navigate', fromSameSite: false };
const LINK = { type: 'navigate', fromSameSite: true };
const BACK = { type: 'back_forward', fromSameSite: false };

const start = () => {
  const seen = []; const times = []; const shares = [];
  const arrivals = createArrivals({ first: () => FIRST, shared: () => shares.push(seen.length),
    arrive: (screen, arrival, at) => { seen.push([screen, arrival]); times.push(at); } });
  const at = (entry, path, kind = 'link', settled = true) => arrivals.rendered({ entry, path, kind, settled });
  return { seen, at, arrivals, times, shares };
};

test('each screen began when its first render did: the first with the load, a held one when it was held', () => {
  const { times, arrivals } = start();
  const go = (entry, path, at, settled = true) => arrivals.rendered({ entry, path, kind: 'link', at, settled });
  go('a1', '/', 50, false); go('a1', '/h/x', 900); go('a2', '/share?url=x', 1000); go('a2', '/p?uri=1', 1500);
  go('a3', '/h/x', 2000); arrivals.restored(3000);
  assert.deepEqual(times, [0, 1000, 2000, 3000]);
});

test('a link shared to Forage is counted once, when it has opened a screen', () => {
  const looked = start();
  looked.at('a1', '/share?url=x', 'rerender'); looked.at('a1', '/share?url=x', 'rerender'); assert.deepEqual(looked.shares, []);
  looked.at('a1', '/p?uri=1', 'rerender'); looked.at('a1', '/p?uri=1', 'rerender'); looked.at('a2', '/h/x');
  assert.deepEqual(looked.shares, [1]);
  const direct = start(); // the view replaced the address inside the render
  direct.arrivals.rendered({ entry: 'a1', asked: '/share?url=x', path: '/u/a.test', kind: 'rerender', at: 0, settled: true });
  assert.deepEqual(direct.shares, [1]);
  const left = start(); left.at('a1', '/share?url=x', 'rerender'); left.at('a2', '/h/x'); assert.deepEqual(left.shares, []);
  const nowhere = start(); nowhere.at('a1', '/share?url=x', 'rerender'); nowhere.at('a1', '/nowhere', 'rerender'); assert.deepEqual(nowhere.shares, []);
});

test('the first screen counts as the browser says it was reached; a link counts as a move from Forage', () => {
  const { seen, at } = start();
  at('a1', '/h/x', 'rerender'); at('a2', '/p?uri=1');
  assert.deepEqual(seen, [['hashtag', FIRST], ['thread', LINK]]);
});

test('a redraw, the same link pressed again, and an address tidied in place count nothing', () => {
  const { seen, at } = start();
  at('a1', '/h/x', 'rerender'); at('a1', '/h/x', 'rerender'); at('a1', '/h/x', 'same'); at('a1', '/f/y', 'rerender');
  assert.equal(seen.length, 1);
});

test('Back counts the screen it returns to, and as no move', () => {
  const { seen, at } = start();
  at('a1', '/h/x', 'rerender'); at('a2', '/p?uri=1'); at('a1', '/h/x', 'pop'); at('a2', '/p?uri=1', 'pop');
  assert.deepEqual(seen.slice(2), [['hashtag', BACK], ['thread', BACK]]);
});

test('an entry with no id is ignored until it has one', () => {
  const { seen, at } = start();
  at('a1', '/h/x', 'rerender'); at(null, '/h/x', 'pop'); at('a2', '/f/y', 'rerender');
  assert.deepEqual(seen, [['hashtag', FIRST], ['board', LINK]]);
});

test('/ is held until the session check ends, then counts what is there, as the first screen', () => {
  const guest = start();
  guest.at('a1', '/', 'rerender', false); guest.at('a1', '/', 'rerender', false);
  assert.deepEqual(guest.seen, []);
  guest.at('a1', '/', 'rerender', true); guest.at('a1', '/', 'rerender', true);
  assert.deepEqual(guest.seen, [['trending', FIRST]]);
  const reader = start();
  reader.at('a1', '/', 'rerender', false); reader.at('a1', '/f/following', 'rerender', false);
  assert.deepEqual(reader.seen, [['board', FIRST]], 'a returning reader never looks like a trending view');
});

test('/ with something after it is held too, and coming Back to an address once held is a return', () => {
  const { seen, at } = start();
  at('a1', '/?utm=x', 'rerender', false); assert.deepEqual(seen, []);
  at('a1', '/', 'rerender', true); at('a2', '/h/x'); at('a1', '/', 'pop');
  assert.deepEqual(seen, [['trending', FIRST], ['hashtag', LINK], ['trending', BACK]]);
});

test('a shared link counts the screen it opens, as it was reached, and /share itself never', () => {
  const { seen, at } = start();
  at('a1', '/share?url=x', 'rerender'); at('a1', '/share?url=x', 'rerender'); at('a1', '/p?uri=1', 'rerender');
  assert.deepEqual(seen, [['thread', FIRST]]);
  const inside = start();
  inside.at('a1', '/h/x', 'rerender'); inside.at('a2', '/share?url=x', 'link'); inside.at('a2', '/p?uri=1', 'rerender');
  assert.deepEqual(inside.seen[1], ['thread', LINK]);
  const left = start();
  left.at('a1', '/share?url=x', 'pop'); left.at('a2', '/h/x', 'link');
  assert.deepEqual(left.seen, [['hashtag', LINK]], 'how the abandoned entry was reached is not carried to the next one');
});

test('a screen that is not counted is still reported, once, so the page before it is forgotten', () => {
  const { seen, at } = start();
  at('a1', '/h/x', 'rerender'); at('a2', '/mode'); at('a2', '/mode', 'rerender'); at('a3', '/p?uri=1');
  assert.deepEqual(seen.map(([s]) => s), ['hashtag', null, 'thread']);
});

test('a page restored whole by the browser counts the screen it shows, as a return', () => {
  const { seen, at, arrivals } = start();
  arrivals.restored();
  assert.deepEqual(seen, [], 'nothing was showing yet');
  at('a1', '/h/x', 'rerender'); arrivals.restored();
  assert.deepEqual(seen[1], ['hashtag', BACK]);
});
