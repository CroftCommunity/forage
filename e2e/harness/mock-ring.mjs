// The ring's population (plan 2026-12-24-plan-ring-on-the-board): the topics board, read by
// somebody who follows a few of the people on it. One of them passed on a stranger's post,
// one quoted another, and the rest of the board is strangers.
import { FEED, RESPONSES as TOPICS, BOARD_PATH } from './mock-topics.mjs';
import { RESPONSES as MIX } from './mock-mix.mjs';
export { BOARD_PATH };

const at = (rkey) => FEED.feed.find((it) => it.post.uri.endsWith(`/${rkey}`));
const FRIENDS = ['second', 'ofplain', 'wide'].map((k) => at(k).post.author);
export const SHARED = at('book').post.uri;
const passedOn = { ...at('book'), reason: { $type: 'app.bsky.feed.defs#reasonRepost', by: FRIENDS[0], indexedAt: '2026-08-30T09:00:00Z' } };
const FOLLOWING = { feed: FEED.feed.map((it) => (it.post.uri === SHARED ? passedOn : it)) };
const author = at('yt').post.author;

export const PROFILE_PATH = '/u/stranger';
export const RESPONSES = {
  [`getPostThread?uri=${encodeURIComponent(SHARED)}`]: { thread: { post: at('book').post, replies: ['yt', 'sq'].map((k) => ({ post: at(k).post, replies: [] })) } }, ...TOPICS,
  'getPreferences': MIX.getPreferences, 'getFeedGenerators': MIX.getFeedGenerators, 'getTimeline': FOLLOWING,
  'searchPosts': { posts: FEED.feed.map((it) => it.post) },
  'getAuthorFeed': { feed: FEED.feed.filter((it) => !it.reason && it.post.author.did === author.did) },
  'getProfile?actor=stranger': { ...author, followersCount: 4210, followsCount: 312, postsCount: 9054 },
  'getFollows': { follows: FRIENDS }, 'getFollowers': { followers: [] } };
