// Which screen an address is. It reads the address's PATTERN and answers with one of the declared
// screens, so no board, hashtag, post or handle can reach a counter from here.
//
// The table is js/main.js's route table, in its order, because the router takes the first match:
// '/f/x/settings' must be found before the two-part board address it also fits.
// test/usage-screens.test.js fails when a route is missing here.

/** An address that is on its way to another one, and says nothing until it gets there. */
export const PENDING = Symbol('pending');

/** [route pattern, the screen it is counted as]. null: opened, and not counted. */
export const SCREENS = Object.freeze([
  ['/', 'trending'],
  ['/trending', 'trending'],
  ['/mode', null],
  ['/home', null],
  ['/popular', null],
  ['/all', null],
  ['/f/:slug', 'board'],
  ['/f/:slug/settings', null],
  ['/f/:slug/mod/log', null],
  ['/f/:slug/mod/queue', null],
  ['/f/:slug/p/:id', null],
  ['/f/:slug/p/:id/:slug2', null],
  ['/f/:handle/:rkey', 'board'],
  ['/notifications', null],
  ['/saved', null],
  ['/search', null],
  ['/submit', null],
  ['/create-feed', null],
  ['/settings', null],
  ['/frontiers', null],
  ['/h/:tag', 'hashtag'],
  ['/p', 'thread'],
  ['/share', PENDING],
  ['/reply', 'reply'],
  ['/me', 'me'],
  ['/m/:slug', 'mix'],
  ['/mixes', 'mixes'],
  ['/mixes/:slug', 'mix_editor'],
  ['/feeds', 'feeds'],
  ['/starter-packs', 'starter_packs'],
  ['/sp/:handle/:rkey', 'starter_pack'],
  ['/sp/:handle/:rkey/follow', null],
  ['/sp/:handle/:rkey/unfollow', null],
  ['/hashtags', 'hashtags'],
  ['/hashtags/:section', 'hashtags'],
  ['/u/:handle', 'person'],
  ['/about', 'about'],
  ['/usage', 'usage'],
  ['/signup', null],
  ['/lens', null],
  ['/lens/f/:slug', null],
  ['/lens/h/:tag', null],
  ['/lens/p', null],
].map(Object.freeze));

// as js/router.js compiles them
const compiled = SCREENS.map(([pattern, screen]) => [new RegExp(`^${pattern.replace(/:[^/]+/g, '([^/]+)')}/?$`), screen]);

export function screenOf(path) {
  const bare = path.split(/[?#]/, 1)[0];
  const hit = compiled.find(([rx]) => rx.test(bare));
  return hit ? hit[1] : null;
}
