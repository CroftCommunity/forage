// What Forage counts, held to the tally contract (croft-pwa docs/TALLY-CONTRACT.md) and to the
// owner's decisions of 2026-12-22 (plans/2026-12-22-plan-usage-counts.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIMITS, NAME_RE, expandRegistry, registryProblem } from '../vendor/pds-walker/tally/index.js';
import { REGISTRY } from '../js/usage/registry.js';

const entries = Object.entries(REGISTRY.metrics);
const namesOf = (type) => entries.filter(([, m]) => m.type === type).map(([n]) => n);

test('the names, by kind: this is the list the receiver has to hold', () => {
  assert.deepEqual(namesOf('page'), [
    'page_trending', 'page_board', 'page_mix', 'page_hashtag', 'page_thread', 'page_person', 'page_me', 'page_feeds',
    'page_mixes', 'page_mix_editor', 'page_starter_packs', 'page_starter_pack', 'page_hashtags', 'page_reply',
    'page_about', 'page_usage']);
  assert.deepEqual(namesOf('feature'), [
    'feature_liked', 'feature_reposted', 'feature_saved', 'feature_replied', 'feature_followed',
    'feature_followed_starter_pack', 'feature_chirp_view', 'feature_gram_view', 'feature_opened_shared_link',
    'feature_changed_skin']);
  assert.deepEqual(namesOf('timing'), ['time_load', 'time_fcp', 'time_lcp', 'time_board', 'time_thread']);
  assert.deepEqual(namesOf('move'), [
    'nav_trending__to__board', 'nav_board__to__thread', 'nav_mix__to__thread', 'nav_hashtag__to__thread']);
});

test('it comes to 100 names on the wire, and a receiver will load it', () => {
  const wire = expandRegistry(REGISTRY);
  assert.equal(wire.size, 16 + 10 + 5 * 7 + 4 + 17 + 5 + 4 + 6 + 3);
  assert.equal(wire.size, 100);
  assert.equal(registryProblem(REGISTRY), null);
  for (const name of wire.keys()) { assert.match(name, NAME_RE); assert.ok(name.length <= LIMITS.nameMaxLength, name); }
});

test('the five once-a-day counters come last, for the note that sits under them; no active_day', () => {
  assert.deepEqual(entries.slice(-5).map(([n, m]) => [n, m.type]), [
    ['active_place', 'place'], ['active_browser', 'browser'], ['active_engine', 'engine'],
    ['active_system', 'system'], ['active_device', 'device']]);
  assert.ok(!Object.hasOwn(REGISTRY.metrics, 'active_day'));
});

test('every line reads as a sentence the panel can finish', () => {
  for (const [name, m] of entries) { assert.match(m.disclosure, /^(That|How) /, name); assert.doesNotMatch(m.disclosure, /\.\s*$/, name); }
});

test('it is the list the receiver was given: a new name reaches the receiver before Forage ships it', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('../tally-registry.json', import.meta.url), 'utf8')), REGISTRY,
    'js/usage/registry.js changed. Teach the receiver first (croft-stack tally/deploy/registries/forage.json, converged), '
    + 'then write tally-registry.json from it: the receiver drops a name it does not know and says nothing.');
});
