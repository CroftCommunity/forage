import { TIMING_BUCKETS, REGIONS } from './contract.js';
export type TimingBucket = (typeof TIMING_BUCKETS)[number];
export type Region = (typeof REGIONS)[number];
/**
 * The bucket a duration belongs to: the first it does not exceed. Null when the value is not
 * a duration at all (negative, infinite, not a number): a failed measurement is not counted.
 */
export declare function timingBucket(ms: number): TimingBucket | null;
/** The broad region of a browser time zone such as `Europe/Lisbon`; anything unlisted is `other`. */
export declare function regionOf(timeZone: string): Region;
/** How the browser says a page was reached (the navigation entry's `type`). */
export type ArrivalType = 'navigate' | 'reload' | 'back_forward' | 'prerender';
export interface Arrival {
    readonly type: ArrivalType;
    /** Whether a fresh navigation came from one of this app's own pages. */
    readonly fromSameSite: boolean;
}
export interface MoveInput extends Arrival {
    /** The last page of this app shown in this tab, as a page id; null on the first. */
    readonly previous: string | null;
    readonly current: string;
}
/**
 * The move to count for arriving at `current`, or null. Only a fresh navigation from one
 * of this app's own pages counts. A reload is not a move. A back or forward step is not
 * counted because the page it came from cannot be known: the browser's history may hold
 * another site between the remembered page and this one. Arriving at the page already
 * remembered counts nothing either.
 */
export declare function moveFor(input: MoveInput): string | null;
