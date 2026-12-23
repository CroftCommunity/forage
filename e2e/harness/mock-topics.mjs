// The formats population (plan 2026-12-23-plan-formats-and-types): the board fixture's
// posts, plus what topics are judged under. The owner's own case leads (R2, 2026-12-22):
// a quote whose original is not in the feed. A second person quotes the same original, a
// reply arrives with the top of its thread, and a post the feed also holds is quoted.
import { FEED as REEL_FEED, RESPONSES as REEL_RESPONSES } from './mock-reel.mjs';
import { BOARD_PATH, img, images } from './mock-board.mjs';
export { BOARD_PATH };

const by = (rkey) => REEL_FEED.feed.find((it) => it.post.uri.endsWith(`/${rkey}`));
const quote = by('quote');
const plain = by('plain');
const say = (rkey, handle, displayName, text, { likes = 0, embed = null, ts = '2026-08-30T08:40:00Z', reply = null } = {}) => ({
  uri: `at://did:plc:${rkey}/app.bsky.feed.post/${rkey}`, cid: `cid-${rkey}`,
  author: { did: `did:plc:${rkey}`, handle, displayName, avatar: plain.post.author.avatar },
  record: { text, createdAt: ts, facets: [], ...(reply ? { reply } : {}) }, indexedAt: ts,
  likeCount: likes, replyCount: 0, repostCount: 0, ...(embed ? { embed } : {}) });

const second = say('second', 'mossandlichen.bsky.social', 'Moss & Lichen',
  'The full briefing is worth the hour. He says it twice.', { likes: 48, embed: quote.post.embed });
const ofPlain = say('ofplain', 'erislovesgardens.bsky.social', 'Eris 🌿🐸',
  'I would like it known that I was ready to invest in the pie tubes.', { likes: 212,
    embed: { $type: 'app.bsky.embed.record#view', record: { $type: 'app.bsky.embed.record#viewRecord', uri: plain.post.uri, cid: plain.post.cid,
      author: plain.post.author, value: plain.post.record, embeds: [], labels: [], likeCount: 7315, replyCount: 270, repostCount: 1225, indexedAt: plain.post.indexedAt } } });
const picture = say('heron', 'thefrostwarning.bsky.social', 'Frost Warning', 'Heron on the ditch at first light. It stood there for twenty minutes and so did I.',
  { likes: 640, embed: images(img('h', { width: 1080, height: 1350 })) });
picture.replyCount = 23;

export const FEED = { feed: [quote, { post: picture }, plain, { post: ofPlain }, by('wide'), by('reply'), { post: second }, by('yt'), by('portrait'), by('four'), by('clip'), by('sq'), by('book'), by('reposted')] };
export const PICTURE = picture.uri;
export const PLAIN = plain.post.uri;
export const WIDE = by('wide').post.uri;
export const YT = by('yt').post.uri;

const thread = (post, ...replies) => ({ thread: { post, replies: replies.map((r) => ({ post: r })) } });
const quoted = quote.post.embed.record;
const answers = {
  [quoted.uri]: thread({ ...quoted, record: quoted.value },
    say('a1', 'quietfen.bsky.social', 'Quiet Fen', '“Fearmongels” is going on a mug.', { likes: 310 }),
    say('a2', 'peatlandrestoration.bsky.social', 'Peatland Restoration Trust', 'For anyone new here: the restoration plan is public, and the board voted for it in March.', { likes: 122 })),
  [picture.uri]: thread(picture,
    say('b1', 'moss.bsky.social', 'moss', 'They always know the second you reach for the camera.', { likes: 88 }),
    say('b2', 'averyveryverylonghandle.bsky.social', 'Bluesky', 'Same one that was at the sluice last week?', { likes: 14 })),
  [plain.post.uri]: thread(plain.post,
    say('c1', 'grickle.bsky.social', 'Grickle', 'Pneumatic. Pie. Tube. Network. Four words, every one of them doing work.', { likes: 540 }),
    say('c2', 'tiredactor.bsky.social', 'tired actor', 'who is the pie tube regulator', { likes: 301 })),
};
// the shim answers with the first key a url contains, so a named thread stands before the catch-all
export const RESPONSES = {
  ...Object.fromEntries(Object.entries(answers).map(([uri, t]) => [`getPostThread?uri=${encodeURIComponent(uri)}`, t])),
  ...REEL_RESPONSES, 'getFeed?': FEED, 'getFeed': FEED };
export const REPLIES_OPEN = `try { sessionStorage.setItem('forage.proto.replies', 'open'); } catch {}`;
export const ofType = (type) => `try { sessionStorage.setItem('forage.type', '${type}'); } catch {}`;
