// Which screen an address is, by its pattern and never its content.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGISTRY } from '../js/usage/registry.js';
import { PENDING, SCREENS, screenOf } from '../js/usage/screens.js';

test('the table is the route table of js/main.js, in its order', () => {
  const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const declared = [...src.matchAll(/^\s*router\.route\('([^']+)'/gm)].map((m) => m[1]);
  assert.ok(declared.length > 30);
  assert.deepEqual(SCREENS.map(([pattern]) => pattern), declared,
    'a route was added, moved or removed: say in js/usage/screens.js which screen it is, or null for not counted');
});

test('every named screen is a declared page, and every declared page but none other is reachable', () => {
  const named = new Set(SCREENS.map(([, s]) => s).filter((s) => s && s !== PENDING));
  const pages = Object.keys(REGISTRY.metrics).filter((n) => n.startsWith('page_')).map((n) => n.slice(5));
  assert.deepEqual([...named].sort(), pages.sort());
});

test('real addresses', () => {
  const cases = {
    '/': 'trending', '/trending': 'trending', '/f/whats-hot': 'board', '/f/@alice.test/3kabc': 'board',
    '/m/home': 'mix', '/h/gardening': 'hashtag', '/p?uri=at%3A%2F%2Fdid%3Aplc%3Aa%2Fapp.bsky.feed.post%2F1&from=x': 'thread',
    '/reply?uri=x': 'reply', '/u/alice.test': 'person', '/me': 'me', '/feeds': 'feeds', '/mixes': 'mixes',
    '/mixes/home': 'mix_editor', '/starter-packs': 'starter_packs', '/sp/a.test/3k': 'starter_pack',
    '/hashtags': 'hashtags', '/hashtags/trending': 'hashtags', '/about': 'about', '/usage': 'usage', '/usage/': 'usage',
    '/share?url=x': PENDING,
  };
  for (const [path, screen] of Object.entries(cases)) assert.equal(screenOf(path), screen, path);
});

test('not counted: no such page, the switches, the confirmations, and what lives in the sandbox', () => {
  for (const path of ['/nowhere', '/mode', '/frontiers', '/sp/a/b/follow', '/sp/a/b/unfollow', '/f/x/settings', '/f/x/mod/log',
    '/f/x/p/1', '/saved', '/search?q=secret', '/notifications', '/home', '/popular', '/all', '/submit', '/create-feed',
    '/signup', '/settings', '/lens/f/x']) assert.equal(screenOf(path), null, path);
});
