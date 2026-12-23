import type { TallyRegistry } from './contract.js';
import type { Arrival } from './kinds.js';
import type { PageName, Tally } from './tally.js';
interface TimingEntry {
    readonly name?: string;
    readonly startTime?: number;
    readonly type?: string;
    readonly loadEventEnd?: number;
}
interface EntryObserver {
    observe(options: {
        type: string;
        buffered?: boolean;
    }): void;
    takeRecords(): readonly TimingEntry[];
    disconnect(): void;
}
/** The part of `window` these functions use. */
export interface PageWindow {
    readonly location: {
        readonly origin: string;
        readonly href: string;
    };
    readonly document: {
        readonly referrer: string;
        readonly visibilityState: string;
        readonly readyState: string;
        addEventListener(type: 'visibilitychange', listener: () => void): void;
    };
    readonly performance: {
        getEntriesByType(type: string): readonly TimingEntry[];
    };
    addEventListener(type: 'pageshow' | 'load', listener: (event: {
        readonly persisted?: boolean;
    }) => void): void;
    setTimeout(run: () => void, ms: number): unknown;
    readonly PerformanceObserver?: new (callback: (list: {
        getEntries(): readonly TimingEntry[];
    }) => void) => EntryObserver;
}
export interface ArrivalOptions {
    /**
     * The address every page of this app starts with. Default: the origin. An app served from
     * a directory of an origin it shares with other sites passes that directory, so a visit
     * from a neighbour is not taken for a move inside the app.
     */
    readonly scope?: string;
    /**
     * Addresses inside the scope that belong to another build of the app, such as the
     * directory PR previews are served from. A visit from under one of them is not a move
     * inside this build: the two keep separate counts (`storageName`).
     */
    readonly except?: readonly string[];
}
/** How this page was reached, for `tally.arrive`. */
export declare function browserArrival(win: PageWindow, options?: ArrivalOptions): Arrival;
/**
 * Count this page view now, and again each time the page is restored from the back/forward
 * cache: a restored page runs no script, so nothing else would count it or the move to it.
 */
export declare function watchPage<R extends TallyRegistry>(tally: Tally<R>, name: PageName<R>, win: PageWindow, options?: ArrivalOptions): void;
/**
 * Record the common timings an app declares: `time_load`, `time_fcp`, `time_lcp`. A name
 * the app's registry does not declare is not recorded (the tally checks), a browser that
 * lacks an entry records nothing for it, and a page that starts in the background records
 * nothing at all: its paint waits for the visitor, not for the app.
 */
export declare function commonTimings(tally: {
    time(name: string, ms: number): void;
}, win: PageWindow): void;
export {};
