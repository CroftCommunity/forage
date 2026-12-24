// The scope's member computation. Rings are an aperture over the social graph:
// mutuals = follows ∩ followers (paginated), mutuals+1 = mutuals ∪ their
// follows. Hermetic over canned graph pages.
//
// This file was twice its length until 2026-09-03. The other half tested the
// merged ring BOARD — the per-member author-feed fan-out, its cursor, its kind
// tabs, its progressive paint and the RING_CAP edges — and went with that board
// when /r/<rung> was retired and the ring became a display scope. What remains
// is the walk itself, which the scope still needs and which was never the
// board's: who is in a rung, computed once and remembered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLens, computeMutuals } from '../js/substrates/lens.js';

const ME = 'did:plc:me';

// Canned paginated graph: pages['getFollows:did:plc:me'] = [[a,b],[c]] etc.
function graphSession(pages) {
  const calls = [];
  const fetchHandler = async (path) => {
    const u = new URL('http://x' + path);
    const method = u.pathname.split('/').pop().replace('app.bsky.graph.', '');
    const actor = u.searchParams.get('actor');
    const cursor = parseInt(u.searchParams.get('cursor') ?? '0', 10);
    calls.push({ method, actor, cursor });
    const key = `${method}:${actor}`;
    const pageList = pages[key] ?? [[]];
    const page = pageList[cursor] ?? [];
    const body = {
      [method === 'getFollowers' ? 'followers' : 'follows']: page.map((did) => ({ did, handle: did.slice(8) + '.test' })),
      ...(cursor + 1 < pageList.length ? { cursor: String(cursor + 1) } : {}),
    };
    return { ok: true, status: 200, json: async () => body };
  };
  return { session: { did: ME, handle: 'me.test', fetchHandler }, calls };
}

const dids = (n, prefix) => Array.from({ length: n }, (_, i) => `did:plc:${prefix}${i}`);

test('computeMutuals is the pure intersection, order = follows order', () => {
  assert.deepEqual(computeMutuals(['a', 'b', 'c'], ['c', 'a', 'x']), ['a', 'c']);
  assert.deepEqual(computeMutuals([], ['a']), []);
  assert.deepEqual(computeMutuals(['a'], []), []);
});

test('world has no member list; every other rung is computed from the graph', async () => {
  const { session, calls } = graphSession({});
  const lens = createLens({ session });
  assert.deepEqual(await lens.scopeMembersFor('world'), { members: null });
  assert.equal(calls.length, 0, 'no graph fetches');
});

test('the mutuals rung: follows ∩ followers across page boundaries', async () => {
  // the mutual "did:plc:m1" appears on PAGE 2 of followers — pagination must matter
  const { session } = graphSession({
    [`getFollows:${ME}`]: [['did:plc:m0', 'did:plc:m1', 'did:plc:only-follow']],
    [`getFollowers:${ME}`]: [['did:plc:m0', 'did:plc:fan'], ['did:plc:m1']],
  });
  const lens = createLens({ session });
  const r = await lens.scopeMembersFor('mut');
  // ME leads every rung: the ladder is cumulative from 'me' inward-out, so
  // "my mutuals" is my posts AND theirs. That is the containment property
  // (test/rings.test.js) showing up in the substrate.
  assert.deepEqual(r.members, [ME, 'did:plc:m0', 'did:plc:m1']);
  assert.equal(r.overflow, undefined, 'the mutuals rung has no cap');
});

test('empty intersection is an empty ring, not an error', async () => {
  const { session } = graphSession({
    [`getFollows:${ME}`]: [['did:plc:a']],
    [`getFollowers:${ME}`]: [['did:plc:b']],
  });
  const r = await createLens({ session }).scopeMembersFor('mut');
  // No mutuals is not an empty BOARD any more: you are always in your own ring.
  assert.deepEqual(r.members, [ME], 'the innermost rung is still you');
});

test('mutuals+1 unions each mutual\'s follows, dedups, and never counts a member twice', async () => {
  const { session } = graphSession({
    [`getFollows:${ME}`]: [['did:plc:m0', 'did:plc:m1']],
    [`getFollowers:${ME}`]: [['did:plc:m0', 'did:plc:m1']],
    'getFollows:did:plc:m0': [['did:plc:m1', 'did:plc:ext0']], // m1 already a mutual → once
    'getFollows:did:plc:m1': [['did:plc:ext0', 'did:plc:ext1']], // ext0 twice → once
  });
  const r = await createLens({ session }).scopeMembersFor('hop');
  assert.deepEqual([...r.members].sort(), [ME, 'did:plc:ext0', 'did:plc:ext1', 'did:plc:m0', 'did:plc:m1'].sort());
  assert.equal(r.overflow, undefined, 'under the cap: no overflow reported');
});


// ---- 3x: the ring is remembered ----
// mutuals+1 costs one getFollows per mutual, so a wide ring is dozens of graph
// calls before a single post is filtered. Recomputing that every time the
// reader moves the pill is the difference between instant and several seconds.
// The graph changes slowly; the cache is per session, in memory, and keyed by
// scope, with the GRAPH cached separately so two scopes share one walk.

test('3x: a scope is computed once and reused', async () => {
  const calls = [];
  const json = (d) => ({ ok: true, status: 200, json: async () => d });
  const fetchHandler = async (path) => {
    calls.push(path);
    if (path.includes('getFollows?actor=did%3Aplc%3Ame')) return json({ follows: [{ did: 'did:plc:a' }, { did: 'did:plc:b' }] });
    if (path.includes('getFollowers')) return json({ followers: [{ did: 'did:plc:a' }] });
    if (path.includes('getFollows')) return json({ follows: [{ did: 'did:plc:c' }] });
    return json({});
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me', fetchHandler } });

  const first = await lens.scopeMembersFor('mut');
  const graphCallsAfterFirst = calls.length;
  assert.deepEqual(first.members, ['did:plc:me', 'did:plc:a']);

  const second = await lens.scopeMembersFor('mut');
  assert.deepEqual(second.members, ['did:plc:me', 'did:plc:a'], 'same answer');
  assert.equal(calls.length, graphCallsAfterFirst, 'and NO new graph calls — the ring is remembered');

  // a different ring is a different question, so it is computed
  const plus = await lens.scopeMembersFor('hop');
  assert.ok(calls.length > graphCallsAfterFirst, 'the hop rung does its own work');
  // THE COUNTEREXAMPLE, in the substrate. This fixture follows a and b, but
  // only a follows back, and a follows c. The OLD mutuals+1 was {a, c} — it
  // dropped b, someone you follow, which is why "one step further out" could
  // show you less. The hop rung is cumulative, so b is in it.
  assert.deepEqual(plus.members.sort(),
    ['did:plc:a', 'did:plc:b', 'did:plc:c', 'did:plc:me'].sort());
  const afterPlus = calls.length;
  await lens.scopeMembersFor('hop');
  assert.equal(calls.length, afterPlus, 'and is then remembered too');
});

test('3x: two callers racing the same cold ring share ONE computation', async () => {
  let graphCalls = 0;
  const json = (d) => ({ ok: true, status: 200, json: async () => d });
  const fetchHandler = async (path) => {
    graphCalls += 1;
    await new Promise((r) => setTimeout(r, 5));
    if (path.includes('getFollowers')) return json({ followers: [{ did: 'did:plc:a' }] });
    return json({ follows: [{ did: 'did:plc:a' }] });
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me', fetchHandler } });
  const [a, b] = await Promise.all([lens.scopeMembersFor('mut'), lens.scopeMembersFor('mut')]);
  assert.deepEqual(a.members, b.members);
  assert.equal(graphCalls, 2, 'follows + followers, once — not twice over');
});

test('3x: a FAILED ring is not cached — the next visit tries again', async () => {
  let attempt = 0;
  const json = (d) => ({ ok: true, status: 200, json: async () => d });
  const fetchHandler = async (path) => {
    attempt += 1;
    if (attempt <= 2) return { ok: false, status: 502, json: async () => ({}) };
    if (path.includes('getFollowers')) return json({ followers: [{ did: 'did:plc:a' }] });
    return json({ follows: [{ did: 'did:plc:a' }] });
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me', fetchHandler } });
  await assert.rejects(() => lens.scopeMembersFor('mut'));
  const ok = await lens.scopeMembersFor('mut');
  assert.deepEqual(ok.members, ['did:plc:me', 'did:plc:a'], 'a transient failure must not be remembered as an empty ring');
});

test('3x: forgetRings clears the memory — a new account is a new graph', async () => {
  let graphCalls = 0;
  const json = (d) => ({ ok: true, status: 200, json: async () => d });
  const fetchHandler = async (path) => {
    graphCalls += 1;
    if (path.includes('getFollowers')) return json({ followers: [{ did: 'did:plc:a' }] });
    return json({ follows: [{ did: 'did:plc:a' }] });
  };
  const lens = createLens({ session: { did: 'did:plc:me', handle: 'me', fetchHandler } });
  await lens.scopeMembersFor('mut');
  const before = graphCalls;
  lens.forgetRings();
  await lens.scopeMembersFor('mut');
  assert.ok(graphCalls > before, 'after forgetting, the graph is read again');
});

// P3 (plan 2026-09-08-plan-beta-pds-walker): the seam. `createLens({ graphSource })` asks
// the source first; a non-null answer IS the graph (cached like the AppView one); null
// falls through to the AppView walk. The equivalence row: a source that supplies
// `followers := mutuals` (all the walker can know) yields the same `mut` as the AppView
// graph with real followers, because mut = follows ∩ followers either way.
test('a graphSource answers the ring and the AppView is not asked', async () => {
  const { session, calls } = graphSession({ [`getFollows:${ME}`]: [['did:plc:x']], [`getFollowers:${ME}`]: [['did:plc:x']] });
  const asked = [];
  const graphSource = async ({ did, needsHop }) => {
    asked.push({ did, needsHop });
    return { me: did, follows: ['did:plc:m0', 'did:plc:only-follow'], followers: ['did:plc:m0'], hopFollows: new Map() };
  };
  const lens = createLens({ session, graphSource });
  const r = await lens.scopeMembersFor('mut');
  assert.deepEqual(r.members, [ME, 'did:plc:m0']);
  assert.deepEqual(asked, [{ did: ME, needsHop: false }]);
  assert.equal(calls.length, 0, 'no AppView graph call');
  assert.deepEqual((await lens.scopeMembersFor('fol')).members, [ME, 'did:plc:m0', 'did:plc:only-follow']);
  assert.equal(asked.length, 1, 'the second rung reused the cached graph');
});

test('a graphSource that answers null falls through to the AppView walk', async () => {
  const { session, calls } = graphSession({ [`getFollows:${ME}`]: [['did:plc:a']], [`getFollowers:${ME}`]: [['did:plc:a']] });
  const lens = createLens({ session, graphSource: async () => null });
  assert.deepEqual((await lens.scopeMembersFor('mut')).members, [ME, 'did:plc:a']);
  assert.ok(calls.length >= 2, 'the AppView was walked');
});

test('EQUIVALENCE: followers := mutuals gives the same mut and hop as the AppView graph with real followers', async () => {
  const pages = {
    [`getFollows:${ME}`]: [['did:plc:m0', 'did:plc:m1', 'did:plc:only-follow']],
    [`getFollowers:${ME}`]: [['did:plc:m0', 'did:plc:fan'], ['did:plc:m1']],
    'getFollows:did:plc:m0': [['did:plc:h0']],
    'getFollows:did:plc:m1': [['did:plc:h1', ME]],
  };
  const appview = createLens({ session: graphSession(pages).session });
  const viaAppView = { mut: (await appview.scopeMembersFor('mut')).members, hop: (await appview.scopeMembersFor('hop')).members };
  const walkerLike = async ({ did, needsHop }) => ({
    me: did,
    follows: ['did:plc:m0', 'did:plc:m1', 'did:plc:only-follow'],
    followers: ['did:plc:m0', 'did:plc:m1'],           // the walker knows who follows BACK, not every follower
    hopFollows: needsHop ? new Map([['did:plc:m0', ['did:plc:h0']], ['did:plc:m1', ['did:plc:h1', ME]]]) : new Map(),
  });
  const walker = createLens({ session: graphSession({}).session, graphSource: walkerLike });
  assert.deepEqual((await walker.scopeMembersFor('mut')).members, viaAppView.mut);
  assert.deepEqual((await walker.scopeMembersFor('hop')).members, viaAppView.hop);
});

test('Follows reads the follow list alone, and Mutuals adds only what is missing', async () => {
  const { session, calls } = graphSession({ [`getFollows:${ME}`]: [['did:plc:a', 'did:plc:b']], [`getFollowers:${ME}`]: [['did:plc:b']] });
  const lens = createLens({ session });
  assert.deepEqual((await lens.scopeMembersFor('fol')).members, [ME, 'did:plc:a', 'did:plc:b']);
  assert.deepEqual(calls.map((c) => c.method), ['getFollows'], 'nobody waits for a list of every follower');
  assert.deepEqual((await lens.scopeMembersFor('mut')).members, [ME, 'did:plc:b']);
  assert.deepEqual(calls.map((c) => c.method), ['getFollows', 'getFollowers']);
});

test('following and unfollowing somebody changes the ring at once', async () => {
  const { session, calls } = graphSession({ [`getFollows:${ME}`]: [['did:plc:a']], [`getFollowers:${ME}`]: [['did:plc:new']] });
  const graph = session.fetchHandler;
  session.fetchHandler = async (path, init) => (path.includes('com.atproto.repo.')
    ? { ok: true, status: 200, json: async () => ({ uri: `at://${ME}/app.bsky.graph.follow/1`, cid: 'c' }) } : graph(path, init));
  const lens = createLens({ session });
  await lens.applyScope('fol');
  const inIt = () => lens.inRing({ id: 'at://x', authorId: 'did:plc:new' });
  assert.equal(inIt(), false);
  const { followUri } = await lens.follow('did:plc:new');
  assert.equal(inIt(), true);
  assert.deepEqual((await lens.scopeMembersFor('mut')).members, [ME, 'did:plc:new'], 'and they follow back');
  await lens.unfollow(followUri, 'did:plc:new');
  assert.equal(inIt(), false);
  assert.equal(calls.filter((c) => c.method === 'getFollows').length, 1, 'the network may not have caught up, so it is not asked');
});

test('following a whole pack changes the ring, and so does leaving it', async () => {
  const { session } = graphSession({ [`getFollows:${ME}`]: [['did:plc:a']] });
  const graph = session.fetchHandler;
  session.fetchHandler = async (path, init) => {
    if (!path.includes('com.atproto.repo.')) return graph(path, init);
    const { writes } = JSON.parse(init.body);
    return { ok: true, status: 200, json: async () => ({ results: writes.map((_, i) => ({ uri: `at://${ME}/app.bsky.graph.follow/${i}` })) }) };
  };
  const lens = createLens({ session });
  await lens.applyScope('fol');
  const inIt = (did) => lens.inRing({ id: 'at://x', authorId: did });
  const made = await lens.followAll(['did:plc:p', 'did:plc:q'], { via: { uri: 'at://did:plc:c/app.bsky.graph.starterpack/1', cid: 'c' } });
  assert.deepEqual([inIt('did:plc:p'), inIt('did:plc:q')], [true, true]);
  await lens.unfollowAll([made.get('did:plc:p')], { dids: ['did:plc:p'] });
  assert.deepEqual([inIt('did:plc:p'), inIt('did:plc:q')], [false, true]);
});

test('leaving somebody the list had takes them out, and only the ones really left', async () => {
  const them = Array.from({ length: 201 }, (_, i) => `did:plc:x${i}`);
  const { session } = graphSession({ [`getFollows:${ME}`]: [them] });
  const graph = session.fetchHandler;
  let calls = 0;
  session.fetchHandler = async (path, init) => {
    if (!path.includes('com.atproto.repo.')) return graph(path, init);
    calls += 1;
    return calls === 1 ? { ok: true, status: 200, json: async () => ({ results: [] }) } : { ok: false, status: 502, json: async () => ({ error: 'UpstreamFailure' }) };
  };
  const lens = createLens({ session });
  await lens.applyScope('fol');
  await assert.rejects(lens.unfollowAll(them.map((_, i) => `at://${ME}/app.bsky.graph.follow/${i}`), { dids: them }), (e) => { assert.ok(e.done > 0 && e.done < 201, `premise: it stopped part way (${e.done})`); return true; });
  assert.equal(lens.inRing({ id: 'at://x', authorId: them[0] }), false, 'the first chunk went');
  assert.equal(lens.inRing({ id: 'at://x', authorId: them[200] }), true, 'the last did not');
});
