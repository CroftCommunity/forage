import type { Outcome } from './transport.js';
export type Counts = Readonly<Record<string, number>>;
/** One thing that happened, for the user's own eyes. Never sent. */
export interface LocalEvent {
    readonly name: string;
    readonly at: number;
    readonly page: string;
}
export interface CountsLedger {
    readonly v: 1;
    readonly periods: Readonly<Record<string, {
        readonly counted: Counts;
        readonly local: Counts;
    }>>;
    readonly events: readonly LocalEvent[];
}
export interface Flight {
    readonly ticket: string;
    readonly counts: Counts;
}
export interface SendPeriod {
    readonly sent: Counts;
    /** Not added by the receiver, for good. */
    readonly refused: Counts;
    /** How many were refused for which reason. */
    readonly why: Counts;
    readonly flight: Flight | null;
}
export interface LastAttempt {
    readonly at: number;
    readonly period: string;
    readonly outcome: 'sent' | 'refused' | 'waiting';
    readonly reason?: string;
}
export interface SendsLedger {
    readonly v: 1;
    readonly periods: Readonly<Record<string, SendPeriod>>;
    /** When the receiver last confirmed a report, in ms. */
    readonly lastSentAt: number | null;
    /** Counts dropped unsent because their period passed the look-back. */
    readonly lost: number;
    readonly last: LastAttempt | null;
}
export declare const emptyCounts: () => CountsLedger;
export declare const emptySends: () => SendsLedger;
export declare const parseCounts: (text: string | null) => CountsLedger;
export declare const parseSends: (text: string | null) => SendsLedger;
/** Count one event: with sharing on it may be sent; with sharing off it is local for good. */
export declare function record(counts: CountsLedger, input: {
    readonly name: string;
    readonly period: string;
    readonly sharing: boolean;
    readonly event: LocalEvent;
}): CountsLedger;
/** What would go in the next new report for a period. */
export declare const waiting: (counts: CountsLedger, sends: SendsLedger, period: string) => Counts;
/**
 * The report to post for a period: the one already in flight, unchanged (a retry is the same
 * report with the same ticket), or a new one holding what is waiting, within the contract's
 * caps. `flight` is null when there is nothing to send.
 */
export declare function openReport(counts: CountsLedger, sends: SendsLedger, input: {
    readonly period: string;
    readonly ticket: string;
}): {
    readonly sends: SendsLedger;
    readonly flight: Flight | null;
};
/**
 * Apply the answer to a posted report. An answer for a ticket that is not the period's flight
 * (another tab settled it, sharing was turned off, the period was pruned) changes nothing.
 */
export declare function settle(sends: SendsLedger, input: {
    readonly period: string;
    readonly ticket: string;
    readonly outcome: Outcome;
    readonly now: number;
}): SendsLedger;
/**
 * Remove every period whose last day is more than the look-back before `today` (and any
 * stored period name that is not a real period). What was still waiting or in flight there is
 * added to `lost`, so the page can say how many counts were dropped unsent.
 */
export declare function prune(counts: CountsLedger, sends: SendsLedger, today: string): {
    readonly counts: CountsLedger;
    readonly sends: SendsLedger;
};
/**
 * Sharing was turned off: everything waiting or in flight becomes local for good, and every
 * flight is cleared, so nothing counted so far is sent if sharing is turned on again
 * (contract § 5, "Sharing off").
 */
export declare function stopSharing(counts: CountsLedger, sends: SendsLedger): {
    readonly counts: CountsLedger;
    readonly sends: SendsLedger;
};
/** Every period either stored value knows, once each, oldest first (by first day, then by name). */
export declare function knownPeriods(counts: CountsLedger, sends: SendsLedger): string[];
/**
 * The periods to send now, oldest first: any with something waiting or in flight, except that
 * the current period is held until five minutes after the last confirmed send. `force` (the
 * user's own button) skips the five minutes. A last send dated in the future — a device clock
 * that was set back — holds nothing.
 */
export declare function duePeriods(counts: CountsLedger, sends: SendsLedger, input: {
    readonly current: string;
    readonly now: number;
    readonly force: boolean;
}): string[];
