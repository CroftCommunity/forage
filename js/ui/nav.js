// The left navigation — the sidebar that replaced the two-half strip.
//
// WHY IT EXISTS, since the strip it replaced was the more elegant idea: the
// strip's right half was a tab AND a menu opener, so switching to that view
// always opened a menu nobody asked for (owner, 2026-08-28: "the act of
// switching also triggers the drop down and I dont' think that's fixable in a
// sane way"). It is not fixable — one control cannot have two jobs when doing
// either requires doing both. Here every row is a link with exactly one job.
//
// WHAT IT LISTS, and why there are no "views": everything here is a BOARD — a
// list of posts — and boards differ only in where the posts come from: a feed
// generator, a hashtag, or your own graph at some reach. That taxonomy came
// from the owner noticing that "Discover" and f/whats-hot are one object in
// CURATED, not two kinds of thing. So the sections group boards by SOURCE,
// which is the only real distinction, rather than by an invented category.
//
// THE GUEST SURFACE (49cf873): a control a reader cannot use is hidden rather
// than greyed, because hiding three of four rungs left a list of one, which
// reads as broken.
//
// The ring is not here: it is on the board it changes, above the board's name (owner,
// 2026-12-23), so on a phone it is read and set without opening the drawer.

import { SCOPES } from '../rings.js';

export function navTree({ el, session, feeds, tags, current, mixes = [] }) {
  const nav = el('nav', { class: 'nav', 'data-nav': '1', 'aria-label': 'Boards' });
  const section = (label) => nav.append(el('div', { class: 'navsec' }, label));
  const item = (id, label, ico, href) => {
    const a = el('a', { class: 'navitem', href, 'data-nav-item': id },
      el('span', { class: 'ico', 'aria-hidden': 'true' }, ico), label);
    if (current === id) a.setAttribute('aria-current', 'page');
    nav.append(a);
    return a;
  };

  // Mixes (plan 2026-09-08, § E): the reader's composed boards, Home first,
  // then in the order made — ABOVE the feeds they are made of. Every mix is a
  // row; hiding one from here is deliberately not offered until someone has
  // more mixes than fit. Signed out there are no subscriptions, so no mixes.
  if (session && (mixes || []).length) {
    section('Mixes');
    for (const m of mixes) item(`mix-${m.slug}`, m.name, '◍', `/m/${m.slug}`);
  }

  section('Feeds');
  // The network has a feed called "Mutuals" and the ring has a stop called Mutuals.
  // A feed that shares a stop's word says whose it is; every other row is its name.
  const named = (f) => (f.maker && SCOPES.some((r) => r.pill.toLowerCase() === f.title.trim().toLowerCase()) ? `${f.title} · ${f.maker}` : f.title);
  for (const f of feeds || []) item(f.slug, named(f), '▦', f.href || `/f/${f.slug}`);
  // v11 (owner, 2026-09-01: "remove Bluesky from the default feed on the left
  // under Discovery … and put Trending in its place"). Trending is not a second
  // copy of the row that used to sit below the rule — it MOVED. It belongs with
  // the feeds by this file's own taxonomy: the directory is a board, its posts
  // come from a source (what the network says is hot), and the rule below
  // separates boards you read from the browse surfaces that find you new ones.
  item('directory', 'Trending', '✧', '/trending');

  if (session && (tags || []).length) {
    section('Hashtags');
    // The '#' is the ROW ICON, so the label is the bare tag. Rendering both
    // gave "# #harvest" — the glyph and the label were each carrying the
    // punctuation, and neither knew about the other.
    for (const t of tags) item(`tag-${t}`, t, '#', `/h/${encodeURIComponent(t)}`);
  }

  nav.append(el('hr', { class: 'navrule' }));
  if (session) item('mixes', 'Your mixes', '◍', '/mixes');
  item('feeds', 'Browse all feeds', '☷', '/feeds');
  // feed-index Phase 3: starter packs are a
  // browse surface like feeds — a curator's list of accounts plus up to three
  // feeds. A door to new boards, so it sits below the rule with the others.
  item('starter-packs', 'Browse starter packs', '✦', '/starter-packs');
  item('hashtags', 'Browse hashtags', '#', '/hashtags');
  // Owner, 2026-09-25: signed out, the bar's one account control is the sign-in door, so
  // a guest's settings — the skin, the card size, the languages, all theirs to change —
  // are this row. Plan 2027-01-01 (phase 3) gives it to a signed-in reader too, and calls it
  // Settings: the owner looked for settings in the drawer and did not find them (2026-12-30).
  // That reverses 2026-09-25's "one door is enough". The id stays, for the journeys.
  item('preferences', 'Settings', '\u2699', '/me');
  // what Forage counts about its use, and the switch that turns sharing off
  item('usage', 'Usage data', '\u03A3', '/usage');

  return nav;
}
