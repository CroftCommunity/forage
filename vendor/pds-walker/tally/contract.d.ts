/** The numbers of the contract (§ 4, "The numbers, with reasons"). */
export declare const LIMITS: {
    readonly lookBackDays: 35;
    readonly clockSlackDays: 1;
    readonly namesPerReport: 512;
    readonly countMax: 1000;
    readonly nameMaxLength: 64;
    readonly bodyBytes: 65536;
};
/** Timing buckets, in order; a value belongs to the first it does not exceed (§ 2). */
export declare const TIMING_BUCKETS: readonly ["le_250", "le_500", "le_1000", "le_2000", "le_4000", "le_8000", "gt_8000"];
/** The closed set of regions (§ 2). */
export declare const REGIONS: readonly ["africa", "americas", "asia", "europe", "pacific", "other"];
/** The closed set of places: seventeen parts of the world (§ 2). */
export declare const PLACES: readonly ["northern_america", "central_america", "caribbean", "south_america", "northern_europe", "western_europe", "southern_europe", "eastern_europe", "northern_africa", "sub_saharan_africa", "western_asia", "central_asia", "southern_asia", "eastern_asia", "south_eastern_asia", "oceania", "other"];
/** What the browser is, as four closed sets with no version in any of them (§ 2). */
export declare const BROWSERS: readonly ["chrome", "safari", "firefox", "edge", "other"];
export declare const ENGINES: readonly ["chromium", "webkit", "gecko", "other"];
export declare const SYSTEMS: readonly ["android", "ios", "windows", "macos", "linux", "other"];
export declare const DEVICES: readonly ["phone", "tablet", "desktop"];
/**
 * The kinds counted once per UTC day of use, each with the values its name is sent with
 * (§ 2). A client counts them in this order.
 */
export declare const ONCE_A_DAY: {
    readonly region: readonly ["africa", "americas", "asia", "europe", "pacific", "other"];
    readonly place: readonly ["northern_america", "central_america", "caribbean", "south_america", "northern_europe", "western_europe", "southern_europe", "eastern_europe", "northern_africa", "sub_saharan_africa", "western_asia", "central_asia", "southern_asia", "eastern_asia", "south_eastern_asia", "oceania", "other"];
    readonly browser: readonly ["chrome", "safari", "firefox", "edge", "other"];
    readonly engine: readonly ["chromium", "webkit", "gecko", "other"];
    readonly system: readonly ["android", "ios", "windows", "macos", "linux", "other"];
    readonly device: readonly ["phone", "tablet", "desktop"];
};
export type OnceADayType = keyof typeof ONCE_A_DAY;
/** Every `type` a registry may give a name (§ 3). A receiver refuses a registry with any other. */
export declare const REGISTRY_TYPES: readonly ["page", "feature", "timing", "move", "region", "place", "browser", "engine", "system", "device"];
export declare const NAME_RE: RegExp;
export declare const TICKET_RE: RegExp;
export type Grain = 'day' | 'week' | 'month';
/** What an app publishes as `tally-registry.json` (§ 3). */
export interface TallyRegistry {
    readonly v: number;
    readonly app: string;
    readonly origins: readonly string[];
    readonly grain: Grain;
    readonly metrics: Readonly<Record<string, {
        readonly type: string;
        readonly expires: string;
        readonly disclosure?: string;
    }>>;
}
/** The complete, exhaustive shape that may leave a device (§ 1). */
export interface Report {
    readonly v: 2;
    readonly app: string;
    readonly period: string;
    readonly ticket: string;
    readonly counts: Readonly<Record<string, number>>;
}
/** Why a report is refused, as the receiver's reply names it (§ 4). */
export type RefusalReason = 'too_large' | 'rate' | 'malformed' | 'unknown_app' | 'origin' | 'ticket' | 'period' | 'too_old' | 'future' | 'names' | 'count_or_name';
export interface Period {
    readonly kind: Grain;
    /** First and last UTC day the period covers, `YYYY-MM-DD`. */
    readonly first: string;
    readonly last: string;
}
/** A UTC day moved by a whole number of days. The day must be real. */
export declare function addDays(day: string, n: number): string;
/** The ISO week a real UTC day falls in, e.g. `2026-W48`. A week belongs to the year of its Thursday. */
export declare function isoWeekOfDay(day: string): string;
/** A period string as the days it covers, or null when it is not a real day, ISO week or month (§ 1). */
export declare function parsePeriod(period: string): Period | null;
/** The period a real UTC day is counted under at a grain: the day, its ISO week, or its month. */
export declare function periodOf(day: string, grain: Grain): string;
/**
 * Every name an app may put on the wire, with the day it expires (§ 2): a timing becomes its
 * seven buckets and each once-a-day kind its own list of values; everything else is sent as
 * declared.
 */
export declare function expandRegistry(registry: TallyRegistry): ReadonlyMap<string, string>;
/** What is wrong with a registry: a `type`, one name, or how many names there are. */
export interface RegistryProblem {
    readonly problem: 'type' | 'name' | 'names';
    /** The declared name at fault; absent when the problem is the number of names. */
    readonly metric?: string;
}
/**
 * The first thing about a registry's names that makes a receiver refuse to load it, or null
 * (§ 3): a `type` the contract does not have, a name that is not legal on the wire once its
 * values are added, or more than 512 names on the wire.
 */
export declare function registryProblem(registry: TallyRegistry): RegistryProblem | null;
export type ShapeResult = {
    readonly ok: true;
    readonly report: Report;
} | {
    readonly ok: false;
    readonly reason: RefusalReason;
};
/** Table step 3: an object with exactly the five fields, each of the right JSON type, `v` 2. */
export declare function checkEnvelope(value: unknown): ShapeResult;
/** Table steps 7 to 12, in order: ticket, period, too old, future, names, counts. */
export declare function checkContents(report: Report, today: string): ShapeResult;
/**
 * Everything about a report that can be judged without knowing the app: what a sender checks
 * before it sends, so a report the receiver would refuse for good never leaves.
 */
export declare function checkShape(value: unknown, today: string): ShapeResult;
