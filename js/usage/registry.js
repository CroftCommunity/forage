// What Forage counts, in the tally contract's shape (croft-pwa docs/TALLY-CONTRACT.md). The one
// place a counter is declared; the plan is plans/2026-12-22-plan-usage-counts.md.
//
// A counter is a name and a number. None carries content: not which board, hashtag, thread, post
// or person, and nothing about who is reading.
//
// A NEW NAME goes to the receiver's copy first: croft-stack tally/deploy/registries/forage.json,
// converged before the change that sends it reaches main. Forage has no deploy job, so a merge IS
// the release, and the receiver drops a name it does not know and says nothing. tally-registry.json
// is the list as the receiver was last given it; test/usage-registry.test.js holds the two together.

const UNTIL = '2027-12-31';
const BUCKETS = 'as one of seven broad ranges';
const as = (type) => (disclosure) => ({ type, expires: UNTIL, disclosure });
const page = as('page');
const feature = as('feature');
const timing = as('timing');
const move = as('move');

export const REGISTRY = {
  v: 1,
  app: 'forage',
  origins: ['https://forage.fyi'],
  grain: 'day',
  metrics: {
    page_trending: page('That the Trending page was opened'),
    page_board: page('That a feed was opened as a board (not which one)'),
    page_mix: page('That a mix was opened (not which one)'),
    page_hashtag: page('That a hashtag board was opened (not which hashtag)'),
    page_thread: page('That a thread was opened (not which one)'),
    page_person: page('That a person’s page was opened (not whose)'),
    page_me: page('That your account and preferences page was opened'),
    page_feeds: page('That the list of feeds was opened'),
    page_mixes: page('That the list of your mixes was opened'),
    page_mix_editor: page('That a mix was opened for tuning (not which one)'),
    page_starter_packs: page('That the list of starter packs was opened'),
    page_starter_pack: page('That a starter pack was opened (not which one)'),
    page_hashtags: page('That the list of hashtags was opened'),
    page_reply: page('That the reply page was opened (not to what)'),
    page_about: page('That the About page was opened'),
    page_usage: page('That this Usage data page was opened'),
    feature_liked: feature('That a post or a reply was liked (not which one)'),
    feature_reposted: feature('That something was reposted (not what)'),
    feature_saved: feature('That something was saved (not what)'),
    feature_replied: feature('That a reply was posted (not what it said, or to whom)'),
    feature_followed: feature('That someone was followed (not who)'),
    feature_followed_starter_pack: feature('That everyone in a starter pack was followed at once (not which pack)'),
    feature_chirp_view: feature('That Chirp view was chosen'),
    feature_gram_view: feature('That Gram view was chosen'),
    feature_opened_shared_link: feature('That a link shared to Forage was opened (not which one)'),
    feature_changed_skin: feature('That the skin was changed (not to which one)'),
    time_load: timing(`How long Forage took to finish loading, ${BUCKETS}`),
    time_fcp: timing(`How long until something first appeared, ${BUCKETS}`),
    time_lcp: timing(`How long until the largest part of the first screen appeared, ${BUCKETS}`),
    time_board: timing(`How long until the posts of a feed, mix or hashtag appeared, ${BUCKETS}`),
    time_thread: timing(`How long until a thread appeared, ${BUCKETS}`),
    nav_trending__to__board: move('That a board was opened from the Trending page'),
    nav_board__to__thread: move('That a thread was opened from a board'),
    nav_mix__to__thread: move('That a thread was opened from a mix'),
    nav_hashtag__to__thread: move('That a thread was opened from a hashtag board'),
    // Once a day each, counted by the library. The words are the owner's, the same on every Croft
    // app. They stay last: the page's note about them sits directly under the list.
    active_place: as('place')('That the app was used on a given day, and in which of seventeen parts of the world, taken from this device\'s time zone setting (never from its address)'),
    active_browser: as('browser')('That the app was used on a given day, and in which kind of browser (Chrome, Safari, Firefox, Edge or another), with no version'),
    active_engine: as('engine')('That the app was used on a given day, and on which browser engine (Chromium, WebKit, Gecko or another), with no version'),
    active_system: as('system')('That the app was used on a given day, and on which kind of system (Android, iOS, Windows, macOS, Linux or another), with no version'),
    active_device: as('device')('That the app was used on a given day, and whether on a phone, a tablet or a desktop'),
  },
};
