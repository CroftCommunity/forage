// D7 (owner, 2026-09-21): the View control is a dropdown in the TOP BAR, not a
// second pill under the ring. The ring pill is a gradient — mutuals inside
// follows inside world — and a segmented control says so; a view is a content
// type, one at a time, and a select says that. The ring pill left the nav too (owner,
// 2026-12-23: it stands on the board it changes). This test holds that neither came back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navTree } from '../js/ui/nav.js';

function withStorage(seed = {}, fn) {
  const store = { ...seed };
  const saved = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  try { return fn(store); } finally { if (saved === undefined) delete globalThis.localStorage; else globalThis.localStorage = saved; }
}
const fakeEl = (tag, attrs = {}, ...kids) => {
  const n = { tag, attrs, kids: kids.flat().filter((k) => k != null && k !== false) };
  n.append = (...more) => { n.kids.push(...more.flat().filter((k) => k != null && k !== false)); };
  n.setAttribute = (k, v) => { n.attrs[k] = v; };
  return n;
};
const walk = (n, out = []) => { if (n && n.tag) { out.push(n); (n.kids || []).forEach((k) => walk(k, out)); } return out; };

test('the nav carries places to go and no control, signed in and signed out', () => {
  for (const session of [null, { did: 'did:plc:me' }]) {
    withStorage({}, () => {
      const nodes = walk(navTree({ el: fakeEl, session, feeds: [], tags: [], current: null }));
      assert.ok(!nodes.some((n) => n.attrs['data-ring-pill'] === '1'), 'the ring is on the board');
      assert.ok(!nodes.some((n) => n.attrs['data-view-pill'] === '1' || n.attrs['data-view-select'] === '1'), 'no view control in the nav');
      const labels = nodes.filter((n) => String(n.attrs.class || '') === 'navsec').map((n) => n.kids.join(''));
      assert.ok(!labels.includes('View') && !labels.includes('Your ring'), 'and no section for either');
    });
  }
});

// The Settings row (owner, 2026-09-25, option 1, for guests; plan 2027-01-01 phase 3 for
// everyone): signed out the top bar's one account control is "Sign in", so Settings is a row in
// the drawer. Since 2027-01-01 a signed-in reader has the row too: the owner looked for
// settings in the drawer and did not find them (2026-12-30), and the word he used is Settings.
test('every reader gets a Settings row under the rule', () => {
  withStorage({}, () => {
    const guest = walk(navTree({ el: fakeEl, session: null, feeds: [], tags: [], current: null }));
    const row = guest.find((n) => n.attrs['data-nav-item'] === 'preferences');
    assert.ok(row, 'the guest has a Settings row');
    assert.equal(row.attrs.href, '/me');
    assert.match(row.kids.join(''), /Settings/);
    const rule = guest.findIndex((n) => n.tag === 'hr');
    assert.ok(guest.indexOf(row) > rule, 'it sits with the browse surfaces under the rule');
    const signedIn = walk(navTree({ el: fakeEl, session: { did: 'did:plc:me' }, feeds: [], tags: [], current: null }));
    const mine = signedIn.find((n) => n.attrs['data-nav-item'] === 'preferences');
    assert.ok(mine, 'signed in, the row is there too');
    assert.match(mine.kids.join(''), /Settings/);
    assert.equal(mine.attrs.href, '/me');
  });
});
