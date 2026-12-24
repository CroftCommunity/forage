// The tally wire contract, version 3, as data and pure functions. The words are
// docs/TALLY-CONTRACT.md; the cases are tests/fixtures/tally/v2/fixtures.json and
// tests/fixtures/tally/v3/fixtures.json. Nothing here touches a clock, storage or the
// network: every date is passed in as a UTC `YYYY-MM-DD`.
/** The numbers of the contract (§ 4, "The numbers, with reasons"). */
export const LIMITS = {
    lookBackDays: 35,
    clockSlackDays: 1,
    namesPerReport: 512,
    countMax: 1000,
    nameMaxLength: 64,
    bodyBytes: 65_536,
};
/** Timing buckets, in order; a value belongs to the first it does not exceed (§ 2). */
export const TIMING_BUCKETS = [
    'le_250', 'le_500', 'le_1000', 'le_2000', 'le_4000', 'le_8000', 'gt_8000',
];
/** The closed set of regions (§ 2). */
export const REGIONS = ['africa', 'americas', 'asia', 'europe', 'pacific', 'other'];
/** The closed set of places: seventeen parts of the world (§ 2). */
export const PLACES = [
    'northern_america', 'central_america', 'caribbean', 'south_america',
    'northern_europe', 'western_europe', 'southern_europe', 'eastern_europe',
    'northern_africa', 'sub_saharan_africa',
    'western_asia', 'central_asia', 'southern_asia', 'eastern_asia', 'south_eastern_asia',
    'oceania', 'other',
];
/** What the browser is, as four closed sets with no version in any of them (§ 2). */
export const BROWSERS = ['chrome', 'safari', 'firefox', 'edge', 'other'];
export const ENGINES = ['chromium', 'webkit', 'gecko', 'other'];
export const SYSTEMS = ['android', 'ios', 'windows', 'macos', 'linux', 'other'];
export const DEVICES = ['phone', 'tablet', 'desktop'];
/**
 * The kinds counted once per UTC day of use, each with the values its name is sent with
 * (§ 2). A client counts them in this order.
 */
export const ONCE_A_DAY = {
    region: REGIONS,
    place: PLACES,
    browser: BROWSERS,
    engine: ENGINES,
    system: SYSTEMS,
    device: DEVICES,
};
/** Every `type` a registry may give a name (§ 3). A receiver refuses a registry with any other. */
export const REGISTRY_TYPES = [
    'page', 'feature', 'timing', 'move', 'region', 'place', 'browser', 'engine', 'system', 'device',
];
/** The values a name of this type is sent with, or null when it is sent as declared. */
function valuesOf(type) {
    if (type === 'timing')
        return TIMING_BUCKETS;
    return Object.hasOwn(ONCE_A_DAY, type) ? ONCE_A_DAY[type] : null;
}
export const NAME_RE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*(__[a-z0-9]+(_[a-z0-9]+)*)*$/;
export const TICKET_RE = /^[A-Za-z0-9_-]{22}$/;
const MS_PER_DAY = 86_400_000;
const pad = (n, width) => `${n}`.padStart(width, '0');
function toIso(ms) {
    const d = new Date(ms);
    return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`;
}
/**
 * Milliseconds of a UTC calendar day, for any year 0000–9999. Not `Date.UTC`, which reads a
 * year from 0 to 99 as 1900 + year: year 50 is a real year, long past the look-back.
 */
function utcMs(year, monthIndex, day) {
    const date = new Date(0);
    date.setUTCFullYear(year, monthIndex, day);
    return date.getTime();
}
/** Milliseconds of a real `YYYY-MM-DD`, or null when the date does not exist. */
function dayMs(day) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    if (m === null)
        return null;
    const ms = utcMs(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    // The date arithmetic rolls an impossible date forward (31 November → 1 December); a real one
    // survives the round trip unchanged.
    return toIso(ms) === day ? ms : null;
}
/** A UTC day moved by a whole number of days. The day must be real. */
export function addDays(day, n) {
    const ms = dayMs(day);
    if (ms === null)
        throw new Error(`not a real UTC day: ${day}`);
    return toIso(ms + n * MS_PER_DAY);
}
/** Monday = 1 … Sunday = 7. */
function isoWeekday(ms) {
    return new Date(ms).getUTCDay() || 7;
}
/** The ISO week a real UTC day falls in, e.g. `2026-W48`. A week belongs to the year of its Thursday. */
export function isoWeekOfDay(day) {
    const ms = dayMs(day);
    if (ms === null)
        throw new Error(`not a real UTC day: ${day}`);
    const thursday = ms + (4 - isoWeekday(ms)) * MS_PER_DAY;
    const year = new Date(thursday).getUTCFullYear();
    const week = Math.floor((thursday - utcMs(year, 0, 1)) / (7 * MS_PER_DAY)) + 1;
    return `${pad(year, 4)}-W${pad(week, 2)}`;
}
function parseWeek(period) {
    const m = /^(\d{4})-W(\d{2})$/.exec(period);
    if (m === null)
        return null;
    // 4 January is always in week 1; step back to that week's Monday, then forward.
    const jan4 = utcMs(Number(m[1]), 0, 4);
    const first = toIso(jan4 - (isoWeekday(jan4) - 1) * MS_PER_DAY + (Number(m[2]) - 1) * 7 * MS_PER_DAY);
    // A week number the year does not have (W00, W53 of a 52-week year, W54) lands in another
    // week, so naming the week of that Monday back is the whole validity check.
    if (isoWeekOfDay(first) !== period)
        return null;
    return { kind: 'week', first, last: addDays(first, 6) };
}
function parseMonth(period) {
    // A month is real exactly when its first day is; that check also fixes the shape.
    const first = `${period}-01`;
    const ms = dayMs(first);
    if (ms === null)
        return null;
    const d = new Date(ms);
    // Day 0 of the next month is the last day of this one.
    return { kind: 'month', first, last: toIso(utcMs(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)) };
}
/** A period string as the days it covers, or null when it is not a real day, ISO week or month (§ 1). */
export function parsePeriod(period) {
    if (dayMs(period) !== null)
        return { kind: 'day', first: period, last: period };
    return parseWeek(period) ?? parseMonth(period);
}
/** The period a real UTC day is counted under at a grain: the day, its ISO week, or its month. */
export function periodOf(day, grain) {
    const week = isoWeekOfDay(day); // also the check that the day is real
    if (grain === 'week')
        return week;
    return grain === 'month' ? day.slice(0, 7) : day;
}
/**
 * Every name an app may put on the wire, with the day it expires (§ 2): a timing becomes its
 * seven buckets and each once-a-day kind its own list of values; everything else is sent as
 * declared.
 */
export function expandRegistry(registry) {
    return new Map(Object.entries(registry.metrics).flatMap(([name, meta]) => {
        const tails = valuesOf(meta.type);
        return tails === null
            ? [[name, meta.expires]]
            : tails.map((tail) => [`${name}__${tail}`, meta.expires]);
    }));
}
/**
 * The first thing about a registry's names that makes a receiver refuse to load it, or null
 * (§ 3): a `type` the contract does not have, a name that is not legal on the wire once its
 * values are added, or more than 512 names on the wire.
 */
export function registryProblem(registry) {
    for (const [metric, meta] of Object.entries(registry.metrics)) {
        if (!REGISTRY_TYPES.includes(meta.type))
            return { problem: 'type', metric };
        const wire = valuesOf(meta.type)?.map((value) => `${metric}__${value}`) ?? [metric];
        if (!wire.every(nameIsLegal))
            return { problem: 'name', metric };
    }
    return expandRegistry(registry).size > LIMITS.namesPerReport ? { problem: 'names' } : null;
}
const refuse = (reason) => ({ ok: false, reason });
const FIELDS = ['app', 'counts', 'period', 'ticket', 'v'];
/** Table step 3: an object with exactly the five fields, each of the right JSON type, `v` 2. */
export function checkEnvelope(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        return refuse('malformed');
    const { v, app, period, ticket, counts } = value;
    const fieldsExact = Object.keys(value).sort().join() === FIELDS.join();
    const typesRight = typeof app === 'string' &&
        typeof period === 'string' &&
        typeof ticket === 'string' &&
        typeof counts === 'object' &&
        counts !== null &&
        !Array.isArray(counts);
    if (!fieldsExact || !typesRight || v !== 2)
        return refuse('malformed');
    return { ok: true, report: { v, app, period, ticket, counts: counts } };
}
const countIsWhole = (n) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= LIMITS.countMax;
function nameIsLegal(name) {
    return name.length <= LIMITS.nameMaxLength && NAME_RE.test(name);
}
/** Table steps 7 to 12, in order: ticket, period, too old, future, names, counts. */
export function checkContents(report, today) {
    if (!TICKET_RE.test(report.ticket))
        return refuse('ticket');
    const period = parsePeriod(report.period);
    if (period === null)
        return refuse('period');
    if (period.last < addDays(today, -LIMITS.lookBackDays))
        return refuse('too_old');
    if (period.first > addDays(today, LIMITS.clockSlackDays))
        return refuse('future');
    const entries = Object.entries(report.counts);
    if (entries.length === 0 || entries.length > LIMITS.namesPerReport)
        return refuse('names');
    if (!entries.every(([name, n]) => nameIsLegal(name) && countIsWhole(n)))
        return refuse('count_or_name');
    return { ok: true, report };
}
/**
 * Everything about a report that can be judged without knowing the app: what a sender checks
 * before it sends, so a report the receiver would refuse for good never leaves.
 */
export function checkShape(value, today) {
    const envelope = checkEnvelope(value);
    return envelope.ok ? checkContents(envelope.report, today) : envelope;
}
