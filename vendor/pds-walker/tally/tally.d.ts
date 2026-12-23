import { type AgentInput } from './agent.js';
import { type Report, type TallyRegistry } from './contract.js';
import { type Counts, type LastAttempt, type LocalEvent } from './ledger.js';
import { type Arrival } from './kinds.js';
import type { Transport } from './transport.js';
/** The part of `localStorage` the library uses. */
export interface StoragePort {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}
/** Runs `run` while holding a lock shared by every tab, or answers `'busy'` if another holds it. */
export type LockPort = <T>(name: string, run: () => Promise<T>) => Promise<T | 'busy'>;
export interface Logger {
    debug(line: string, detail?: unknown): void;
    info(line: string, detail?: unknown): void;
    warn(line: string, detail?: unknown): void;
}
/**
 * Names an app may pass to `record`: its declared pages and features. A registry written
 * `as const` gets this checked by the compiler; one loaded as data (types not literal) accepts
 * any string and is checked when it runs.
 */
export type Recordable<R extends TallyRegistry> = NamesOfType<R, 'page' | 'feature'>;
/** Names an app may pass to `arrive`: its declared pages. */
export type PageName<R extends TallyRegistry> = NamesOfType<R, 'page'>;
/** Names an app may pass to `time` and `timer`: its declared timings. */
export type TimingName<R extends TallyRegistry> = NamesOfType<R, 'timing'>;
type NamesOfType<R extends TallyRegistry, T extends string> = {
    [K in keyof R['metrics']]: string extends R['metrics'][K]['type'] ? K : R['metrics'][K]['type'] extends T ? K : never;
}[keyof R['metrics']] & string;
export interface TallyOptions<R extends TallyRegistry> {
    readonly registry: R;
    readonly storage: StoragePort;
    readonly transport: Transport;
    /** Whether the user is sharing right now. Asked at every record and every flush. */
    readonly sharing: () => boolean;
    readonly now?: () => number;
    readonly makeTicket?: () => string;
    readonly lock?: LockPort;
    readonly log?: Logger;
    /** A label for the local event list; never sent. */
    readonly page?: () => string;
    /**
     * Keeps this build's stored counts, remembered page and lock apart from another build of
     * the same app on the same origin (`storagePrefix`). Give `createSharing` the same name.
     * Default: none, the keys every earlier version used.
     */
    readonly storageName?: string;
    /**
     * Per-tab storage (`sessionStorage`) for the previous page, which declared moves need.
     * Without it pages are counted and moves are not.
     */
    readonly session?: StoragePort;
    /** The browser's time zone, for the region and place counters. Default: what `Intl` reports. */
    readonly timeZone?: () => string;
    /**
     * The browser's own description and its touch points, for the browser, engine, system and
     * device counters. Default: `navigator.userAgent` and `navigator.maxTouchPoints`. It is
     * asked only when the app declares one of those four, and neither value is stored or sent:
     * each counter gets one word (`agentOf`).
     */
    readonly agent?: () => AgentInput;
    /** A clock that only moves forward, in milliseconds, for `timer`. Default: `performance.now`. */
    readonly elapsed?: () => number;
}
export interface PeriodView {
    readonly period: string;
    readonly waiting: Counts;
    readonly inFlight: Counts;
    readonly sent: Counts;
    readonly refused: Counts;
    readonly why: Counts;
    readonly local: Counts;
}
/** A report as it would be posted; `ticket` is null until the report is made. */
export type NextReport = Omit<Report, 'ticket'> & {
    readonly ticket: string | null;
};
/** Everything a page may show the user. */
export interface TallyView {
    readonly app: string;
    readonly today: string;
    readonly sharing: boolean;
    readonly storage: 'ok' | 'unavailable';
    readonly periods: readonly PeriodView[];
    readonly next: readonly NextReport[];
    readonly last: LastAttempt | null;
    readonly lastSentAt: number | null;
    readonly lost: number;
    readonly events: readonly LocalEvent[];
    /** The last page of this app shown in this tab, as a page id. Kept on the device; never sent. */
    readonly previousPage: string | null;
}
export type FlushResult = 'done' | 'busy' | 'idle';
export interface Tally<R extends TallyRegistry = TallyRegistry> {
    /** Count one use of a declared page or feature. Never throws into the page. */
    record(name: Recordable<R>): void;
    /**
     * Count one page view, and the move from the page shown before it when the app declares
     * that pair. `arrival` says how the page was reached (`browserArrival`); without it no
     * move is counted.
     */
    arrive(name: PageName<R>, arrival?: Arrival): void;
    /** Count one duration, in milliseconds, of a declared timing. The library picks the bucket. */
    time(name: TimingName<R>, ms: number): void;
    /** Start measuring a declared timing; call the returned function once when it ends. */
    timer(name: TimingName<R>): () => void;
    /** Send what is due, if sharing is on. */
    flush(): Promise<FlushResult>;
    /** The user's own button: as `flush`, without the five-minute wait. */
    flushNow(): Promise<FlushResult>;
    /**
     * Nothing counted so far will be sent. The library also does this by itself whenever it
     * is asked to record, flush or show a view and finds sharing off, so a switch that
     * forgets to call it, or sharing that went off some other way, still withdraws.
     */
    stopSharing(): void;
    /** Remove everything this library stored for the app, except the sharing choice. */
    clear(): void;
    view(): TallyView;
    /**
     * Flush now and on each return to view; never as the page is put away. Resolves with the
     * first flush, so a page can redraw once it has run.
     */
    start(target: VisibilityTarget): Promise<FlushResult>;
}
export interface VisibilityTarget {
    readonly visibilityState: string;
    addEventListener(type: 'visibilitychange', listener: () => void): void;
}
/** One tab sends at a time; without Web Locks the caller's read-back check is the only guard. */
export declare const webLock: LockPort;
/** Sixteen random bytes as 22 base64url characters; never derived from anything about the device. */
export declare function randomTicket(): string;
export declare function createTally<const R extends TallyRegistry>(options: TallyOptions<R>): Tally<R>;
export {};
